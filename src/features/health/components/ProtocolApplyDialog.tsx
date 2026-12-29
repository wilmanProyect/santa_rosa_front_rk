import { useState, type FormEvent } from 'react'
import { useAuth } from '@/features/auth'
import type { Species } from '@/features/animals'
import { ApiError, getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextField, useToast } from '@/shared/ui'
import { useProducts } from '../hooks/useHealth'
import { useApplyProtocol } from '../hooks/useNewbornProtocol'
import { DOSE_UNIT_LABELS, HEALTH_EVENT_LABELS, type DoseUnit } from '../types/health.types'
import type {
  ApplyItemInput,
  ApplyStepResponse,
  ProtocolItem,
  ProtocolStep,
} from '../types/newborn-protocol.types'

export interface ProtocolApplyAnimal {
  id: string
  label: string
  species: Species
  /** Productos del paso ya aplicados u omitidos en esta cría (se saltan). */
  resolvedItemIds?: string[]
}

interface ItemDraft {
  itemId: string
  mode: 'APPLY' | 'SKIP'
  productId: string
  dose: string
  doseUnit: DoseUnit | ''
  reason: string
}

const doseText = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

/** Registrar un paso del protocolo para una o varias crías: aplicar cada producto u omitirlo con motivo. */
export function ProtocolApplyDialog({
  step,
  animals,
  onClose,
  onDone,
}: {
  /** null: cerrado. */
  step: ProtocolStep | null
  animals: ProtocolApplyAnimal[]
  onClose(): void
  /** Después de guardar (p. ej. para limpiar la selección). */
  onDone?(): void
}) {
  return (
    <Dialog
      open={step !== null}
      onClose={onClose}
      title={step ? `Registrar «${step.name}»` : 'Registrar paso'}
      description={
        animals.length === 1
          ? `Cría ${animals[0].label}.`
          : `${animals.length} crías: ${animals
              .slice(0, 6)
              .map((a) => a.label)
              .join(', ')}${animals.length > 6 ? '…' : ''}`
      }
      size="lg"
      bare
    >
      {step && <ApplyForm step={step} animals={animals} onClose={onClose} onDone={onDone} />}
    </Dialog>
  )
}

function ApplyForm({
  step,
  animals,
  onClose,
  onDone,
}: {
  step: ProtocolStep
  animals: ProtocolApplyAnimal[]
  onClose(): void
  onDone?(): void
}) {
  const toast = useToast()
  const { can } = useAuth()
  const seeCosts = can(PERMISSIONS.INVENTORY_READ_COSTS)
  const products = useProducts({ isActive: true })
  const apply = useApplyProtocol()
  // Lo ya registrado en todas las crías elegidas no se vuelve a ofrecer.
  const items = step.items.filter(
    (i) => i.isActive && !animals.every((a) => a.resolvedItemIds?.includes(i.id)),
  )
  const hidden = step.items.filter((i) => i.isActive).length - items.length
  const [date, setDate] = useState(todayIso())
  const [appliedBy, setAppliedBy] = useState('')
  const [notes, setNotes] = useState('')
  const [deductStock, setDeductStock] = useState(true)
  const [drafts, setDrafts] = useState<ItemDraft[]>(() =>
    items.map((i) => ({
      itemId: i.id,
      mode: 'APPLY',
      productId: i.product?.id ?? '',
      dose: doseText(i.doseQuantity),
      doseUnit: i.doseUnit ?? '',
      reason: '',
    })),
  )
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ApplyStepResponse | null>(null)

  const species = new Set(animals.map((a) => a.species))
  const productOptions = (products.data ?? []).filter(
    (p) => (!species.has('SHEEP') || p.forSheep) && (!species.has('GOAT') || p.forGoats),
  )
  const patch = (index: number, changes: Partial<ItemDraft>) =>
    setDrafts((list) => list.map((d, i) => (i === index ? { ...d, ...changes } : d)))

  function changeProduct(index: number, productId: string) {
    const product = products.data?.find((p) => p.id === productId)
    const item = items[index]
    // Al volver al producto del protocolo, vuelve su dosis; con otro, la unidad del producto.
    if (productId && productId === item.product?.id) {
      patch(index, { productId, dose: doseText(item.doseQuantity), doseUnit: item.doseUnit ?? '' })
    } else {
      patch(index, { productId, doseUnit: product?.doseUnit ?? drafts[index].doseUnit })
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!date) return setError('Indique la fecha.')
    if (date > todayIso()) return setError('La fecha no puede ser futura.')
    const body: ApplyItemInput[] = []
    for (const [index, d] of drafts.entries()) {
      const item = items[index]
      if (d.mode === 'SKIP') {
        if (d.reason.trim().length < 3) return setError(`${item.productName}: indique por qué no se aplica.`)
        body.push({ itemId: d.itemId, skip: true, reason: d.reason.trim() })
        continue
      }
      const input: ApplyItemInput = { itemId: d.itemId }
      if (d.productId && d.productId !== item.product?.id) input.productId = d.productId
      if (d.dose.trim()) {
        const dose = Number(d.dose.replace(',', '.'))
        if (!Number.isFinite(dose) || dose <= 0) return setError(`${item.productName}: la dosis debe ser mayor a 0.`)
        if (!d.doseUnit) return setError(`${item.productName}: elija la unidad de la dosis.`)
        if (input.productId || dose !== item.doseQuantity || d.doseUnit !== item.doseUnit) {
          input.doseQuantity = dose
          input.doseUnit = d.doseUnit
        }
      } else if (input.productId === undefined && item.doseQuantity !== null) {
        return setError(`${item.productName}: indique la dosis.`)
      }
      body.push(input)
    }
    setError(null)
    apply.mutate(
      {
        stepId: step.id,
        appliedAt: date,
        animalIds: animals.map((a) => a.id),
        items: body,
        appliedBy: appliedBy.trim() || undefined,
        notes: notes.trim() || undefined,
        deductStock,
      },
      {
        onSuccess: (data) => {
          onDone?.()
          if (data.notDeducted.length > 0 || data.alreadyDone > 0) setResult(data)
          else {
            toast.show(summary(data))
            onClose()
          }
        },
      },
    )
  }

  if (result) {
    return (
      <>
        <div className="dialog__body stack">
          <Alert tone="info">{summary(result)}</Alert>
          {result.alreadyDone > 0 && (
            <p className="m-0">
              {result.alreadyDone} producto(s) ya estaban registrados en alguna cría y no se repitieron.
            </p>
          )}
          {result.stock.length > 0 && (
            <p className="m-0">
              Salió del inventario:{' '}
              {result.stock.map((s) => `${s.productName} ${doseText(s.quantity)}`).join(' · ')}
              {seeCosts && ` (${formatBs(result.cost)})`}
            </p>
          )}
          {result.notDeducted.length > 0 && (
            <Alert tone="warning">
              No se descontó del inventario:
              <ul className="m-0">
                {result.notDeducted.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Alert>
          )}
        </div>
        <footer className="dialog__footer">
          <Button onClick={onClose}>Cerrar</Button>
        </footer>
      </>
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || apply.error) && (
          <Alert tone="error">
            {error ?? getErrorMessage(apply.error)}
            {!error && <ApplyErrors error={apply.error} animals={animals} />}
          </Alert>
        )}
        <div className="grid-2">
          <TextField
            label="Fecha"
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <TextField
            label="Aplicado por"
            maxLength={120}
            placeholder="Nombre de quien aplicó"
            value={appliedBy}
            onChange={(e) => setAppliedBy(e.target.value)}
          />
        </div>

        {hidden > 0 && (
          <p className="m-0 muted small">
            {hidden} producto(s) del paso ya están registrados (aplicados u omitidos) y no se muestran.
          </p>
        )}
        <div className="protocol-apply">
          {items.map((item, index) => (
            <ItemRow
              key={item.id}
              item={item}
              draft={drafts[index]}
              products={productOptions}
              onMode={(mode) => patch(index, { mode })}
              onProduct={(id) => changeProduct(index, id)}
              onChange={(changes) => patch(index, changes)}
            />
          ))}
        </div>

        <TextField
          label="Observaciones"
          maxLength={300}
          placeholder="Se agregan a cada registro sanitario"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <label className="checkbox">
          <input type="checkbox" checked={deductStock} onChange={(e) => setDeductStock(e.target.checked)} />
          <span>Descontar las dosis del inventario (si el producto está cargado como medicamento)</span>
        </label>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onClose} disabled={apply.isPending}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" loading={apply.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  )
}

function ItemRow({
  item,
  draft,
  products,
  onMode,
  onProduct,
  onChange,
}: {
  item: ProtocolItem
  draft: ItemDraft
  products: { id: string; name: string }[]
  onMode(mode: ItemDraft['mode']): void
  onProduct(id: string): void
  onChange(changes: Partial<ItemDraft>): void
}) {
  const changed = draft.mode === 'APPLY' && !!draft.productId && draft.productId !== item.product?.id
  return (
    <fieldset className="protocol-apply__item">
      <legend>
        <strong>{item.productName}</strong>{' '}
        <span className="muted small">
          {HEALTH_EVENT_LABELS[item.type]}
          {item.doseQuantity !== null && item.doseUnit && ` · ${doseText(item.doseQuantity)} ${DOSE_UNIT_LABELS[item.doseUnit]}`}
        </span>
      </legend>
      <div className="protocol-apply__mode" role="radiogroup" aria-label={`Qué se hace con ${item.productName}`}>
        <label className="checkbox">
          <input type="radio" checked={draft.mode === 'APPLY'} onChange={() => onMode('APPLY')} />
          <span>Aplicar</span>
        </label>
        <label className="checkbox">
          <input type="radio" checked={draft.mode === 'SKIP'} onChange={() => onMode('SKIP')} />
          <span>No se aplica</span>
        </label>
      </div>
      {draft.mode === 'APPLY' ? (
        <div className="protocol-apply__fields">
          <SelectField
            label="Producto"
            value={draft.productId}
            onChange={(e) => onProduct(e.target.value)}
            hint={
              changed
                ? 'Cambiado: el registro queda con este producto.'
                : item.product
                  ? item.stockItem
                    ? `Se descuenta de «${item.stockItem.name}».`
                    : 'No está en el inventario: no se descuenta.'
                  : 'Sin producto del catálogo: se registra sin descontar.'
            }
          >
            <option value="">{item.product ? item.product.name : `${item.productName} (sin producto del catálogo)`}</option>
            {products
              .filter((p) => p.id !== item.product?.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </SelectField>
          <TextField
            label="Dosis"
            inputMode="decimal"
            value={draft.dose}
            onChange={(e) => onChange({ dose: e.target.value })}
            placeholder={item.doseQuantity === null ? 'Sin dosis' : undefined}
          />
          <SelectField
            label="Unidad"
            value={draft.doseUnit}
            onChange={(e) => onChange({ doseUnit: e.target.value as DoseUnit | '' })}
          >
            <option value="">—</option>
            {(Object.keys(DOSE_UNIT_LABELS) as DoseUnit[]).map((u) => (
              <option key={u} value={u}>
                {DOSE_UNIT_LABELS[u]}
              </option>
            ))}
          </SelectField>
        </div>
      ) : (
        <TextField
          label="Motivo"
          required
          maxLength={300}
          placeholder="Sin stock, animal débil, indicación del veterinario…"
          value={draft.reason}
          onChange={(e) => onChange({ reason: e.target.value })}
        />
      )}
    </fieldset>
  )
}

/** Errores por cría que devuelve el backend (no se guardó nada). */
function ApplyErrors({ error, animals }: { error: unknown; animals: ProtocolApplyAnimal[] }) {
  const list =
    error instanceof ApiError ? (error.body.errors as { animalId: string; message: string }[] | undefined) : undefined
  if (!list?.length) return null
  const label = (id: string) => animals.find((a) => a.id === id)?.label ?? id
  return (
    <ul className="m-0">
      {list.map((e, i) => (
        <li key={i}>
          {label(e.animalId)}: {e.message}
        </li>
      ))}
    </ul>
  )
}

function summary(r: ApplyStepResponse): string {
  const parts = [
    r.applied > 0 ? `${r.applied} aplicación(es) registradas` : null,
    r.skipped > 0 ? `${r.skipped} omitida(s)` : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' y ') : 'No había nada nuevo para registrar'
}
