import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Button, Dialog, Icon, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useProducts } from '../hooks/useHealth'
import { useSaveProtocolStep } from '../hooks/useNewbornProtocol'
import { DOSE_UNIT_LABELS, HEALTH_EVENT_LABELS, type DoseUnit } from '../types/health.types'
import {
  MAX_PROTOCOL_AGE_DAYS,
  MAX_PROTOCOL_ITEMS,
  PROTOCOL_ITEM_TYPES,
  type ProtocolItemInput,
  type ProtocolItemType,
  type ProtocolStep,
} from '../types/newborn-protocol.types'

interface ItemDraft {
  key: number
  id?: string
  productId: string
  productName: string
  type: ProtocolItemType
  dose: string
  doseUnit: DoseUnit | ''
}

let nextKey = 1
const emptyItem = (): ItemDraft => ({
  key: nextKey++,
  productId: '',
  productName: '',
  type: 'VITAMINS',
  dose: '',
  doseUnit: 'ML',
})

/** Crear o editar un paso del protocolo de recién nacidos: a qué edad y qué productos lleva. */
export function ProtocolStepDialog({
  open,
  step,
  onClose,
}: {
  open: boolean
  step: ProtocolStep | null
  onClose(): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={step ? `Editar «${step.name}»` : 'Nuevo paso del protocolo'}
      description="A qué edad se aplica y con qué productos y dosis. Ligue cada producto al catálogo veterinario para que se descuente del inventario."
      size="lg"
      bare
    >
      {open && <StepForm step={step} onDone={onClose} />}
    </Dialog>
  )
}

function StepForm({ step, onDone }: { step: ProtocolStep | null; onDone(): void }) {
  const toast = useToast()
  const products = useProducts({ isActive: true })
  const save = useSaveProtocolStep()
  const [name, setName] = useState(step?.name ?? '')
  const [stage, setStage] = useState(step?.stage ?? 'Manejo')
  const [ageDays, setAgeDays] = useState(step ? String(step.ageDays) : '')
  const [notes, setNotes] = useState(step?.notes ?? '')
  const [items, setItems] = useState<ItemDraft[]>(() =>
    step
      ? step.items
          .filter((i) => i.isActive)
          .map((i) => ({
            key: nextKey++,
            id: i.id,
            productId: i.product?.id ?? '',
            productName: i.productName,
            type: i.type,
            dose: i.doseQuantity === null ? '' : String(i.doseQuantity).replace('.', ','),
            doseUnit: i.doseUnit ?? '',
          }))
      : [emptyItem()],
  )
  const [error, setError] = useState<string | null>(null)

  const patch = (key: number, changes: Partial<ItemDraft>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...changes } : i)))

  function pickProduct(key: number, productId: string) {
    const product = products.data?.find((p) => p.id === productId)
    patch(key, product ? { productId, productName: product.name, doseUnit: product.doseUnit ?? 'ML' } : { productId: '' })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Indique el nombre del paso (p. ej. «15 días de nacido»).')
    const age = Number(ageDays)
    if (!Number.isInteger(age) || age < 0 || age > MAX_PROTOCOL_AGE_DAYS)
      return setError(`La edad va en días enteros, de 0 a ${MAX_PROTOCOL_AGE_DAYS}.`)
    if (items.length === 0) return setError('Agregue al menos un producto.')
    const body: ProtocolItemInput[] = []
    for (const i of items) {
      const label = i.productName.trim() || 'Un producto'
      if (!i.productId && !i.productName.trim()) return setError('Cada producto lleva un nombre o uno del catálogo.')
      let doseQuantity: number | null = null
      if (i.dose.trim()) {
        doseQuantity = Number(i.dose.replace(',', '.'))
        if (!Number.isFinite(doseQuantity) || doseQuantity <= 0) return setError(`${label}: la dosis debe ser mayor a 0.`)
        if (!i.doseUnit) return setError(`${label}: elija la unidad de la dosis.`)
      }
      body.push({
        id: i.id,
        productId: i.productId || null,
        productName: i.productId ? undefined : i.productName.trim(),
        type: i.type,
        doseQuantity,
        doseUnit: doseQuantity === null ? null : (i.doseUnit as DoseUnit),
      })
    }
    setError(null)
    save.mutate(
      {
        id: step?.id,
        body: { name: name.trim(), stage: stage.trim() || null, ageDays: age, notes: notes.trim() || null, items: body },
      },
      {
        onSuccess: (saved) => {
          toast.show(step ? `Paso «${saved.name}» guardado` : `Paso «${saved.name}» agregado`)
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || save.error) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <div className="protocol-step__grid">
          <TextField
            label="Nombre"
            required
            maxLength={80}
            placeholder="15 días de nacido"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Edad (días)"
            required
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_PROTOCOL_AGE_DAYS}
            value={ageDays}
            onChange={(e) => setAgeDays(e.target.value)}
            hint="1 = a las 24 horas de nacer."
          />
          <TextField
            label="Etapa"
            maxLength={40}
            placeholder="Manejo, Destete…"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          />
        </div>

        <div className="protocol-items">
          <div className="protocol-items__head">
            <strong>Productos</strong>
            {step && step.items.some((i) => !i.isActive) && (
              <span className="muted small">Los productos ya aplicados que se quiten quedan en la historia de cada cría.</span>
            )}
          </div>
          {items.map((i) => (
            <div key={i.key} className="protocol-items__row">
              <SelectField
                label="Del catálogo"
                value={i.productId}
                onChange={(e) => pickProduct(i.key, e.target.value)}
              >
                <option value="">Sin ligar (solo nombre)</option>
                {(products.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Nombre"
                maxLength={120}
                disabled={!!i.productId}
                value={i.productName}
                onChange={(e) => patch(i.key, { productName: e.target.value })}
              />
              <SelectField
                label="Tipo"
                value={i.type}
                onChange={(e) => patch(i.key, { type: e.target.value as ProtocolItemType })}
              >
                {PROTOCOL_ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {HEALTH_EVENT_LABELS[t]}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Dosis"
                inputMode="decimal"
                placeholder="Sin dosis"
                value={i.dose}
                onChange={(e) => patch(i.key, { dose: e.target.value })}
              />
              <SelectField
                label="Unidad"
                value={i.doseUnit}
                onChange={(e) => patch(i.key, { doseUnit: e.target.value as DoseUnit | '' })}
              >
                <option value="">—</option>
                {(Object.keys(DOSE_UNIT_LABELS) as DoseUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {DOSE_UNIT_LABELS[u]}
                  </option>
                ))}
              </SelectField>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Quitar ${i.productName || 'producto'}`}
                title="Quitar"
                disabled={items.length === 1}
                onClick={() => setItems((list) => list.filter((x) => x.key !== i.key))}
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
          <div>
            <Button
              variant="secondary"
              icon="plus"
              disabled={items.length >= MAX_PROTOCOL_ITEMS}
              onClick={() => setItems((list) => [...list, emptyItem()])}
            >
              Agregar producto
            </Button>
          </div>
        </div>

        <TextAreaField
          label="Observaciones"
          maxLength={500}
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {step ? 'Guardar paso' : 'Agregar paso'}
        </Button>
      </footer>
    </form>
  )
}
