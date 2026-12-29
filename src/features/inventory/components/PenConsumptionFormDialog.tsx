import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { AnimalSummary } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { locationsApi, locationsKeys } from '@/features/locations'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, formatDate, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, Icon, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useConsumableItems } from '../hooks/useConsumableItems'
import { useCreatePenConsumption, usePenHeadcount } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, useInventoryAccess } from '../lib/inventory'
import { PenAnimalsList, PenReconcile } from './PenReconcile'
import {
  CATEGORY_LABELS,
  PEN_CONSUMPTION_MAX_LINES,
  UNIT_SHORT,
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
      description="Varios productos dados a un corral en una fecha. Cada uno sale del stock (primero lo que vence antes) y su costo se reparte entre los animales según los días que estuvieron y su edad."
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
  const { can } = useAuth()
  const canMove = can(PERMISSIONS.ANIMALS_MOVE)
  const { seeCosts } = useInventoryAccess()
  const create = useCreatePenConsumption()
  const [locationId, setLocationId] = useState(draft?.locationId ?? '')
  const [date, setDate] = useState(todayIso())
  const [animals, setAnimals] = useState('')
  // Cuadre del corral: animales que faltan (entran) o que ya no están (salen).
  const [added, setAdded] = useState<AnimalSummary[]>([])
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [destination, setDestination] = useState('')
  const resetReconcile = () => {
    setAdded([])
    setRemoved(new Set())
  }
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
  const { items, groups, pending: itemsPending } = useConsumableItems()

  const typedAnimals = animals.trim() === '' ? null : Number(animals)
  const animalCount = typedAnimals ?? counted
  const validAnimals = animalCount !== null && Number.isInteger(animalCount) && animalCount >= 1
  /** Comieron − cuenta el sistema: si no es 0, hay que cuadrar el corral. */
  const diff = typedAnimals !== null && counted !== null && validAnimals ? typedAnimals - counted : 0
  const locationName = locations.data?.find((l) => l.id === locationId)?.name ?? 'el corral'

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
      return setError('El corral no tiene animales registrados en esa fecha: indique cuántos animales comieron y elíjalos.')
    }
    if (diff !== 0 && !canMove) {
      return setError('Para registrar otra cantidad de animales hay que moverlos, y no tiene permiso para hacerlo.')
    }
    if (diff > 0 && added.length !== diff) {
      return setError(`Elija ${diff === 1 ? 'el animal que falta' : `los ${diff} animales que faltan`} (lleva ${added.length}).`)
    }
    if (diff < 0 && removed.size !== -diff) {
      return setError(`Marque ${diff === -1 ? 'el animal que ya no está' : `los ${-diff} animales que ya no están`} (lleva ${removed.size}).`)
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
        ...(diff > 0 && { addAnimalIds: added.map((a) => a.id) }),
        ...(diff < 0 && { removeAnimalIds: [...removed], removedToLocationId: destination || null }),
        ...(notes.trim() && { notes: notes.trim() }),
        lines: body,
      },
      {
        onSuccess: (saved) => {
          const moved = [
            saved.moved.added > 0 && `${saved.moved.added} animal(es) entraron al corral`,
            saved.moved.removed > 0 && `${saved.moved.removed} salieron`,
          ].filter(Boolean)
          toast.show(
            `Consumo registrado: ${saved.products} producto(s) en ${saved.location.name}${moved.length ? ` · ${moved.join(', ')}` : ''}`,
          )
          for (const warning of saved.moved.warnings) toast.show(warning)
          onDone()
          onSaved?.(saved.id)
        },
      },
    )
  }

  const chosen = new Set(lines.map((l) => l.itemId))

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}
        <div className="grid-2">
          <SelectField
            label="Corral"
            required
            value={locationId}
            onChange={(e) => {
              setLocationId(e.target.value)
              resetReconcile()
            }}
          >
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
            onChange={(e) => {
              setDate(e.target.value)
              resetReconcile()
            }}
          />
        </div>
        <TextField
          label="Animales que comieron"
          inputMode="numeric"
          placeholder={counted !== null ? String(counted) : 'Elija el corral'}
          hint={
            !locationId
              ? 'Se cuentan solos al elegir el corral; si no coinciden, escriba cuántos comieron.'
              : headcount.isPending
                ? 'Contando…'
                : counted !== null
                  ? `El sistema cuenta ${counted} animal(es) en el corral el ${formatDate(date)}.${typedAnimals === null ? ' Si no coincide, escriba cuántos comieron y elija cuáles.' : ''}`
                  : 'No se pudo contar: escriba cuántos animales comieron.'
          }
          value={animals}
          onChange={(e) => setAnimals(e.target.value.replace(/\D/g, ''))}
        />
        {headcount.data && <PenAnimalsList present={headcount.data.present} />}
        {headcount.data && (
          <PenReconcile
            locationId={locationId}
            locationName={locationName}
            date={date}
            present={headcount.data.present}
            diff={diff}
            canMove={canMove}
            added={added}
            onAdd={(a) => setAdded((xs) => [...xs, a])}
            onUnadd={(id) => setAdded((xs) => xs.filter((x) => x.id !== id))}
            removed={removed}
            onToggleRemoved={(id) =>
              setRemoved((s) => {
                const next = new Set(s)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })
            }
            destination={destination}
            onDestination={setDestination}
            locations={locations.data ?? []}
          />
        )}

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
                          validAnimals && `${formatQuantity(q / animalCount!, item.unit)} por animal (promedio)`,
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
                Promedio por animal <strong>{formatBs(estimate.total / animalCount!)}</strong>
              </span>
            )}
            <span className="muted small">
              Al costo promedio; se registra al costo de cada compra. Cada animal paga según los días en el corral y
              su edad (una cría come menos que un adulto).
            </span>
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
