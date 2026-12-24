import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { animalGroupsApi, animalGroupsKeys, locationsApi, locationsKeys } from '@/features/locations'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, optional, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useCreateMovement } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, useInventoryAccess } from '../lib/inventory'
import {
  CONSUMABLE,
  MOVEMENT_LABELS,
  UNIT_SHORT,
  type InventoryBatch,
  type InventoryItemDetail,
  type InventoryMovementType,
} from '../types/inventory.types'

/** `consumption`: registrar un consumo. `adjust`: ajuste o baja. */
export type MovementMode = 'consumption' | 'adjust'

const HINTS: Record<InventoryMovementType, string> = {
  CONSUMPTION: 'Lo que se usó para alimentar o aplicar.',
  ADJUSTMENT_IN: 'El conteo encontró más de lo registrado. Toma el costo del lote elegido.',
  ADJUSTMENT_OUT: 'El conteo encontró menos de lo registrado.',
  LOSS: 'Pérdida, rotura, robo, desgaste o desecho.',
  EXPIRED: 'Un lote ya vencido que se desecha.',
}

const isExpiredOn = (expiresOn: string | null, date: string) => expiresOn !== null && date > expiresOn

interface MovementFormDialogProps {
  open: boolean
  mode: MovementMode
  item: InventoryItemDetail
  onClose(): void
}

export function MovementFormDialog({ open, mode, item, onClose }: MovementFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === 'consumption' ? 'Registrar consumo' : 'Ajuste o baja'}
      description={
        <>
          <strong>{item.name}</strong> · stock actual {formatQuantity(item.stock, item.unit)}
        </>
      }
      size="md"
      bare
    >
      <MovementForm key={`${mode}-${item.id}`} mode={mode} item={item} onDone={onClose} />
    </Dialog>
  )
}

function MovementForm({ mode, item, onDone }: { mode: MovementMode; item: InventoryItemDetail; onDone(): void }) {
  const toast = useToast()
  const create = useCreateMovement()
  const { seeCosts } = useInventoryAccess()
  const types: InventoryMovementType[] =
    mode === 'consumption'
      ? ['CONSUMPTION']
      : CONSUMABLE.has(item.category)
        ? ['ADJUSTMENT_OUT', 'LOSS', 'EXPIRED', 'ADJUSTMENT_IN']
        : ['LOSS', 'ADJUSTMENT_OUT', 'ADJUSTMENT_IN']
  const [type, setType] = useState<InventoryMovementType>(types[0])
  const [date, setDate] = useState(todayIso())
  const [quantity, setQuantity] = useState('')
  const [batchId, setBatchId] = useState('')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [locationId, setLocationId] = useState('')
  const [groupId, setGroupId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const isConsumption = type === 'CONSUMPTION'
  const batchRequired = type === 'ADJUSTMENT_IN' || type === 'EXPIRED'
  const locations = useQuery({
    queryKey: locationsKeys.list({ isActive: true }),
    queryFn: () => locationsApi.list({ isActive: true }),
    enabled: isConsumption,
  })
  const groups = useQuery({
    queryKey: animalGroupsKeys.list({ status: 'OPEN' }),
    queryFn: () => animalGroupsApi.list({ status: 'OPEN' }),
    enabled: isConsumption,
  })

  /** Lotes que admite el tipo elegido, a la fecha elegida. */
  function usable(b: InventoryBatch): boolean {
    if (b.receivedOn > date) return false
    if (type === 'ADJUSTMENT_IN') return true
    if (b.remaining <= 0) return false
    if (type === 'EXPIRED') return isExpiredOn(b.expiresOn, date)
    if (type === 'CONSUMPTION') return !isExpiredOn(b.expiresOn, date)
    return true
  }
  const batches = item.batchList.filter(usable)
  const selected = batches.find((b) => b.id === batchId)
  const available = selected ? selected.remaining : batches.reduce((sum, b) => sum + b.remaining, 0)
  const qty = parseQuantity(quantity, item.unit)

  function changeType(next: InventoryMovementType) {
    setType(next)
    setBatchId('')
  }

  function validate(): string | null {
    if (!date) return 'Indique la fecha'
    if (date > todayIso()) return 'La fecha no puede ser futura'
    if (typeof qty === 'string') return `Cantidad: ${qty}`
    if (batchRequired && !selected) return type === 'EXPIRED' ? 'Elija el lote vencido' : 'Elija el lote del ajuste'
    if (type !== 'ADJUSTMENT_IN' && qty > available + 1e-9) {
      return `No alcanza: hay ${formatQuantity(available, item.unit)} disponibles${selected ? ' en ese lote' : ''}`
    }
    if (!isConsumption && !reason.trim()) return 'Indique el motivo'
    return null
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const problem = validate()
    setError(problem)
    if (problem) return
    create.mutate(
      {
        itemId: item.id,
        body: {
          type,
          quantity: qty as number,
          date,
          batchId: batchId || undefined,
          reason: optional(reason),
          notes: optional(notes),
          locationId: isConsumption ? locationId || undefined : undefined,
          groupId: isConsumption ? groupId || undefined : undefined,
        },
      },
      {
        onSuccess: () => {
          toast.show(`${MOVEMENT_LABELS[type]} registrado`)
          onDone()
        },
      },
    )
  }

  const expiredLeft = isConsumption && item.batchList.some((b) => b.remaining > 0 && isExpiredOn(b.expiresOn, date))

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}
        {mode === 'adjust' && (
          <SelectField
            label="Tipo"
            hint={HINTS[type]}
            value={type}
            onChange={(e) => changeType(e.target.value as InventoryMovementType)}
          >
            {types.map((t) => (
              <option key={t} value={t}>
                {MOVEMENT_LABELS[t]}
              </option>
            ))}
          </SelectField>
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
            label={`Cantidad (${UNIT_SHORT[item.unit]})`}
            required
            inputMode="decimal"
            autoFocus
            hint={type === 'ADJUSTMENT_IN' ? undefined : `Disponible: ${formatQuantity(available, item.unit)}`}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
        <SelectField
          label="Lote"
          required={batchRequired}
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          hint={
            batchRequired
              ? undefined
              : 'Automático: se usa primero lo que vence antes y, si no alcanza un lote, se reparte entre varios.'
          }
        >
          <option value="">{batchRequired ? 'Elija un lote' : 'Automático (primero lo que vence antes)'}</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {[
                b.batchNumber ? `Lote ${b.batchNumber}` : `Compra del ${formatDate(b.receivedOn)}`,
                b.expiresOn && `vence ${formatDate(b.expiresOn)}`,
                `saldo ${formatQuantity(b.remaining, item.unit)}`,
                seeCosts && b.unitCost !== undefined && `${formatBs(b.unitCost)}/${UNIT_SHORT[item.unit]}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </option>
          ))}
        </SelectField>
        {batchRequired && batches.length === 0 && (
          <Alert tone="info">
            {type === 'EXPIRED' ? 'No hay lotes vencidos con saldo a esa fecha.' : 'No hay compras a esa fecha.'}
          </Alert>
        )}
        {expiredLeft && (
          <Alert tone="warning">
            Hay lotes vencidos con saldo: no se usan en consumos. Regístrelos como vencidos en «Ajuste o baja».
          </Alert>
        )}
        {isConsumption && (
          <div className="grid-2">
            <SelectField
              label="Ubicación"
              hint="Opcional: dónde se usó."
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
            >
              <option value="">Sin ubicación</option>
              {locations.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Lote de manejo"
              hint="Opcional: para qué grupo de animales."
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
            >
              <option value="">Sin lote de manejo</option>
              {groups.data?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        {!isConsumption && (
          <TextField
            label="Motivo"
            required
            maxLength={300}
            placeholder={type === 'LOSS' ? 'Ej. Se rompió' : type === 'EXPIRED' ? 'Ej. Vencido, se desechó' : 'Ej. Conteo del mes'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
        <TextAreaField label="Notas" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={create.isPending}>
          Registrar
        </Button>
      </footer>
    </form>
  )
}
