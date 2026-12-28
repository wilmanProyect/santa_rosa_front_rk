import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { locationsApi, locationsKeys } from '@/features/locations'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, Icon, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useCreatePenConsumption, useInventoryItems, usePenHeadcount } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, useInventoryAccess } from '../lib/inventory'
import {
  CATEGORY_LABELS,
  PEN_CONSUMPTION_MAX_LINES,
  UNIT_SHORT,
  isConsumable,
  type InventoryCategory,
  type InventoryItem,
} from '../types/inventory.types'

/** Datos para empezar el formulario (p. ej. «Repetir» un registro anterior). */
export interface PenConsumptionDraft {
  locationId?: string
  lines?: { itemId: string; quantity: number }[]
}

interface Line {
  key: number
  itemId: string
  quantity: string
}

const CONSUMABLE_CATEGORIES: InventoryCategory[] = ['FEED', 'MEDICINE', 'VET_SUPPLY']
const MAX_ANIMALS = 100_000

let nextKey = 1
const newLine = (itemId = '', quantity = ''): Line => ({ key: nextKey++, itemId, quantity })

/** Consumo de varios productos en un corral: cada uno sale del stock y el registro guarda los animales. */
export function PenConsumptionFormDialog({
  open,
  draft,
  onClose,
  onSaved,
}: {
  open: boolean
  draft?: PenConsumptionDraft | null
  onClose(): void
  /** Recibe el id del registro creado. */
  onSaved?(id: string): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Consumo por corral"
      description="Varios productos dados a un corral en una fecha. Cada uno sale del stock (primero lo que vence antes) y su costo se reparte entre los animales."
      size="lg"
      bare
    >
      {open && <PenConsumptionForm draft={draft ?? null} onDone={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}

function PenConsumptionForm({
  draft,
  onDone,
  onSaved,
}: {
  draft: PenConsumptionDraft | null
  onDone(): void
  onSaved?(id: string): void
}) {
  const toast = useToast()
  const { seeCosts } = useInventoryAccess()
  const create = useCreatePenConsumption()
  const [locationId, setLocationId] = useState(draft?.locationId ?? '')
  const [date, setDate] = useState(todayIso())
  const [animals, setAnimals] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>(() =>
    draft?.lines?.length ? draft.lines.map((l) => newLine(l.itemId, String(l.quantity).replace('.', ','))) : [newLine()],
  )
  const [error, setError] = useState<string | null>(null)

  const locations = useQuery({
    queryKey: locationsKeys.list({ isActive: true }),
    queryFn: () => locationsApi.list({ isActive: true }),
  })
  const headcount = usePenHeadcount(locationId, date)
  const counted = headcount.data?.animals ?? null

  // Lo que se consume: alimentos, medicamentos e insumos veterinarios consumibles.
  const feed = useInventoryItems({ category: 'FEED', status: 'ACTIVE', limit: 100 })
  const medicine = useInventoryItems({ category: 'MEDICINE', status: 'ACTIVE', limit: 100 })
  const supplies = useInventoryItems({ category: 'VET_SUPPLY', supplyType: 'CONSUMABLE', status: 'ACTIVE', limit: 100 })
  const itemsPending = feed.isPending || medicine.isPending || supplies.isPending
  const items = useMemo(() => {
    const all = [...(feed.data?.items ?? []), ...(medicine.data?.items ?? []), ...(supplies.data?.items ?? [])]
    return new Map(all.filter((i) => isConsumable(i)).map((i) => [i.id, i]))
  }, [feed.data, medicine.data, supplies.data])

  const typedAnimals = animals.trim() === '' ? null : Number(animals)
  const animalCount = typedAnimals ?? counted
  const validAnimals = animalCount !== null && Number.isInteger(animalCount) && animalCount >= 1

  /** Cantidad válida de una línea, o null. */
  const quantityOf = (line: Line, item: InventoryItem | undefined) => {
    if (!item) return null
    const q = parseQuantity(line.quantity, item.unit)
    return typeof q === 'number' ? q : null
  }

  const estimate = lines.reduce(
    (acc, line) => {
      const item = items.get(line.itemId)
      const q = quantityOf(line, item)
      if (!item || q === null || item.averageCost == null) return { ...acc, complete: false }
      return { ...acc, total: acc.total + q * item.averageCost }
    },
    { total: 0, complete: true },
  )

  const update = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!locationId) return setError('Elija el corral.')
    if (!date) return setError('Indique la fecha.')
    if (date > todayIso()) return setError('La fecha no puede ser futura.')
    if (typedAnimals !== null && (!Number.isInteger(typedAnimals) || typedAnimals < 1 || typedAnimals > MAX_ANIMALS)) {
      return setError('Animales: un número entero mayor a 0.')
    }
    if (!validAnimals) {
      return setError('El corral no tiene animales registrados en esa fecha: indique cuántos animales comieron.')
    }
    const body: { itemId: string; quantity: number }[] = []
    for (const [i, line] of lines.entries()) {
      const item = items.get(line.itemId)
      if (!item) return setError(`Producto ${i + 1}: elija el producto.`)
      const q = parseQuantity(line.quantity, item.unit)
      if (typeof q === 'string') return setError(`${item.name}: ${q}.`)
      if (q > item.stock) return setError(`${item.name}: hay ${formatQuantity(item.stock, item.unit)} en stock.`)
      if (body.some((b) => b.itemId === item.id)) {
        return setError(`${item.name} está repetido: junte sus cantidades en una sola línea.`)
      }
      body.push({ itemId: item.id, quantity: q })
    }
    setError(null)
    create.mutate(
      {
        locationId,
        date,
        ...(typedAnimals !== null && { animalCount: typedAnimals }),
        ...(notes.trim() && { notes: notes.trim() }),
        lines: body,
      },
      {
        onSuccess: (saved) => {
          toast.show(`Consumo registrado: ${saved.products} producto(s) en ${saved.location.name}`)
          onDone()
          onSaved?.(saved.id)
        },
      },
    )
  }

  const chosen = new Set(lines.map((l) => l.itemId))
  const groups = CONSUMABLE_CATEGORIES.map((c) => ({
    category: c,
    items: [...items.values()].filter((i) => i.category === c).sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((g) => g.items.length > 0)

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}
        <div className="grid-2">
          <SelectField label="Corral" required value={locationId} onChange={(e) => setLocationId(e.target.value)}>
            <option value="">Elija el corral</option>
            {locations.data?.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.occupancy.animals} animales hoy)
              </option>
            ))}
          </SelectField>
          <TextField
            label="Fecha"
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <TextField
          label="Animales que comieron"
          inputMode="numeric"
          placeholder={counted !== null ? String(counted) : 'Elija el corral'}
          hint={
            !locationId
              ? 'Se cuentan solos al elegir el corral; corríjalos si no coinciden.'
              : headcount.isPending
                ? 'Contando…'
                : counted !== null
                  ? `El sistema cuenta ${counted} animal(es) en el corral el ${formatDate(date)}.${typedAnimals !== null ? ' Se usará el número escrito.' : ' Escriba otro número si no coincide.'}`
                  : 'No se pudo contar: escriba cuántos animales comieron.'
          }
          value={animals}
          onChange={(e) => setAnimals(e.target.value.replace(/\D/g, ''))}
        />

        <div className="pen-lines">
          <div className="pen-lines__head">
            <strong>Productos</strong>
            <span className="muted small">Alimentos, medicamentos e insumos consumibles con stock.</span>
          </div>
          {itemsPending && <p className="muted small">Cargando productos…</p>}
          {lines.map((line, index) => {
            const item = items.get(line.itemId)
            const q = quantityOf(line, item)
            return (
              <div key={line.key} className="pen-line">
                <SelectField
                  label={`Producto ${index + 1}`}
                  className="pen-line__item"
                  value={line.itemId}
                  onChange={(e) => update(line.key, { itemId: e.target.value })}
                >
                  <option value="">Elija el producto</option>
                  {groups.map((g) => (
                    <optgroup key={g.category} label={CATEGORY_LABELS[g.category]}>
                      {g.items.map((i) => (
                        <option
                          key={i.id}
                          value={i.id}
                          disabled={i.stock <= 0 || (chosen.has(i.id) && i.id !== line.itemId)}
                        >
                          {i.name} — {formatQuantity(i.stock, i.unit)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </SelectField>
                <TextField
                  label={`Cantidad${item ? ` (${UNIT_SHORT[item.unit]})` : ''}`}
                  className="pen-line__qty"
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(e) => update(line.key, { quantity: e.target.value })}
                  hint={
                    item && q !== null
                      ? [
                          validAnimals && `${formatQuantity(q / animalCount!, item.unit)} por animal`,
                          seeCosts && item.averageCost != null && `≈ ${formatBs(q * item.averageCost)}`,
                        ]
                          .filter(Boolean)
                          .join(' · ') || undefined
                      : item
                        ? `Stock: ${formatQuantity(item.stock, item.unit)}`
                        : undefined
                  }
                />
                <button
                  type="button"
                  className="icon-btn icon-btn--danger pen-line__remove"
                  aria-label={`Quitar el producto ${index + 1}`}
                  title="Quitar"
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
                >
                  <Icon name="trash" />
                </button>
              </div>
            )
          })}
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            disabled={lines.length >= PEN_CONSUMPTION_MAX_LINES}
            onClick={() => setLines((ls) => [...ls, newLine()])}
          >
            Agregar producto
          </Button>
        </div>

        {seeCosts && estimate.total > 0 && (
          <div className="pen-estimate">
            <span>
              Costo estimado {estimate.complete ? '' : '(parcial) '}
              <strong>{formatBs(estimate.total)}</strong>
            </span>
            {validAnimals && (
              <span>
                Por animal <strong>{formatBs(estimate.total / animalCount!)}</strong>
              </span>
            )}
            <span className="muted small">Al costo promedio; se registra al costo de cada compra.</span>
          </div>
        )}

        <TextAreaField
          label="Observaciones"
          maxLength={500}
          rows={2}
          placeholder="Ración de la mañana, cambio de dieta…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={create.isPending}>
          Registrar consumo
        </Button>
      </footer>
    </form>
  )
}
