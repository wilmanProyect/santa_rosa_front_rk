import { useRef, useState, type FormEvent } from 'react'
import { formatMoney, formatRate, MissingRateAlert, useExchangeRateOn } from '@/features/sales'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatBytes, formatDate, nullable, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { inventoryApi } from '../api/inventory.api'
import { useResponsibles, useSaveBatch } from '../hooks/useInventory'
import {
  formatPurchase,
  formatQuantity,
  formatUnitCost,
  parseAmount,
  parseQuantity,
  toStockQuantity,
} from '../lib/inventory'
import {
  CONDITION_LABELS,
  CONDITIONS,
  KG_PURCHASE_UNITS,
  PACKAGES,
  PROOF_MAX_BYTES,
  PROOF_TYPES,
  PURCHASE_UNIT_LABELS,
  PURCHASE_UNIT_NAMES,
  UNIT_SHORT,
  UNIT_SINGULAR,
  type AssetCondition,
  type InventoryBatch,
  type InventoryCurrency,
  type InventoryItem,
  isConsumable,
  isDurable,
  type InventoryProof,
  type PurchaseUnit,
} from '../types/inventory.types'

interface BatchFormDialogProps {
  open: boolean
  item: InventoryItem
  /** Compra a corregir; sin ella, se registra una nueva. */
  batch?: InventoryBatch | null
  onClose(): void
}

/** Registrar o corregir una compra: entra stock con su costo. */
export function BatchFormDialog({ open, item, batch, onClose }: BatchFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        isDurable(item) ? (batch ? 'Corregir ingreso' : 'Registrar ingreso') : batch ? 'Corregir compra' : 'Registrar compra'
      }
      description={
        <>
          <strong>{item.name}</strong> · stock actual {formatQuantity(item.stock, item.unit)}
        </>
      }
      size="md"
      bare
    >
      <BatchForm key={batch?.id ?? 'new'} item={item} batch={batch ?? null} onDone={onClose} />
    </Dialog>
  )
}

const decimalText = (value: number | null | undefined) => (value == null ? '' : String(value).replace('.', ','))

function BatchForm({ item, batch, onDone }: { item: InventoryItem; batch: InventoryBatch | null; onDone(): void }) {
  const toast = useToast()
  const save = useSaveBatch()
  const hasExpiry = isConsumable(item)
  /** Herramientas y equipos: cada ingreso lleva estado y responsable. */
  const durable = isDurable(item)
  const expiryRequired = item.category === 'MEDICINE'
  /** Un artículo en kg (todos los alimentos) se compra en otras medidas y se convierte a kg. */
  const convertible = item.unit === 'KG'
  const [receivedOn, setReceivedOn] = useState(batch?.receivedOn ?? todayIso())
  const [quantity, setQuantity] = useState(decimalText(batch?.purchaseQuantity))
  const [purchaseUnit, setPurchaseUnit] = useState<PurchaseUnit>(batch?.purchaseUnit ?? item.unit)
  const [kgPerUnit, setKgPerUnit] = useState(decimalText(batch?.kgPerUnit))
  const [totalPrice, setTotalPrice] = useState(decimalText(batch?.totalPrice))
  const [currency, setCurrency] = useState<InventoryCurrency>(batch?.currency ?? 'BOB')
  const [batchNumber, setBatchNumber] = useState(batch?.batchNumber ?? '')
  const [expiresOn, setExpiresOn] = useState(batch?.expiresOn ?? '')
  const [supplier, setSupplier] = useState(batch?.supplier ?? '')
  const [documentNumber, setDocumentNumber] = useState(batch?.documentNumber ?? '')
  const [notes, setNotes] = useState(batch?.notes ?? '')
  const [condition, setCondition] = useState<AssetCondition>(batch?.condition ?? 'NEW')
  const [responsible, setResponsible] = useState(batch?.responsible ?? '')
  const responsibles = useResponsibles(durable)
  /** Comprobante: el que ya tenía la compra, uno recién subido (con id) o ninguno. */
  const [proof, setProof] = useState<(InventoryProof & { id?: string }) | null>(batch?.proof ?? null)
  const [error, setError] = useState<string | null>(null)

  // Al corregir sin cambiar fecha ni moneda, la API conserva el tipo de cambio que se usó.
  const keepsRate = !!batch && batch.currency === 'USD' && batch.receivedOn === receivedOn
  const rateQuery = useExchangeRateOn(receivedOn, currency === 'USD' && !keepsRate)
  const rate = currency !== 'USD' ? null : keepsRate ? (batch.exchangeRate ?? null) : (rateQuery.data?.rate ?? null)
  const missingRate = currency === 'USD' && !keepsRate && rateQuery.isSuccess && rateQuery.data === null

  const byPackage = convertible && PACKAGES.has(purchaseUnit)
  // Bolsas y fardos se cuentan enteros; quintales, toneladas, etc. admiten decimales.
  const qty = parseQuantity(quantity, byPackage || purchaseUnit === item.unit ? (purchaseUnit as typeof item.unit) : 'KG')
  const perUnit = byPackage ? parseQuantity(kgPerUnit, 'KG') : null
  const stock =
    typeof qty === 'number' && (perUnit === null || typeof perUnit === 'number')
      ? toStockQuantity(item.unit, purchaseUnit, qty, perUnit)
      : null
  const total = parseAmount(totalPrice)
  const totalBs = typeof total === 'number' ? (currency === 'USD' ? (rate ? Math.round(total * rate * 100) / 100 : null) : total) : null
  const unitCostBs = typeof stock === 'number' && stock > 0 && totalBs !== null ? totalBs / stock : null
  const converted = purchaseUnit !== item.unit && typeof stock === 'number'

  function validate(): string | null {
    if (!receivedOn) return durable ? 'Indique la fecha de ingreso' : 'Indique la fecha de compra'
    if (receivedOn > todayIso()) return 'La fecha de compra no puede ser futura'
    if (typeof qty === 'string') return `Cantidad: ${qty}`
    if (typeof perUnit === 'string') return `Kg por ${PURCHASE_UNIT_NAMES[purchaseUnit][0]}: ${perUnit}`
    if (typeof stock === 'string') return stock
    if (typeof total === 'string') return `Monto total: ${total}`
    if (expiryRequired && !expiresOn) return 'Indique el vencimiento del medicamento'
    if (expiresOn && expiresOn <= receivedOn) return 'El vencimiento debe ser posterior a la fecha de compra'
    if (batch && typeof stock === 'number' && stock < batch.quantity - batch.remaining) {
      return `Ya salieron ${formatQuantity(batch.quantity - batch.remaining, item.unit)} de esta compra: la cantidad no puede ser menor`
    }
    if (missingRate) return `Falta el tipo de cambio del ${formatDate(receivedOn)}`
    return null
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const problem = validate()
    setError(problem)
    if (problem) return
    // Comprobante: uno nuevo se envía por su id; quitarlo, como null; sin cambios, no se envía.
    const proofId = proof?.id ? proof.id : !proof && batch?.proof ? null : undefined
    save.mutate(
      {
        itemId: item.id,
        batchId: batch?.id,
        body: {
          receivedOn,
          purchaseQuantity: qty as number,
          purchaseUnit,
          kgPerUnit: byPackage ? (perUnit as number) : null,
          totalPrice: total as number,
          currency,
          batchNumber: nullable(batchNumber),
          expiresOn: hasExpiry ? expiresOn || null : null,
          supplier: nullable(supplier),
          documentNumber: nullable(documentNumber),
          notes: nullable(notes),
          ...(durable && { condition, responsible: nullable(responsible) }),
          ...(proofId !== undefined && { proofId }),
        },
      },
      {
        onSuccess: () => {
          const noun = durable ? 'Ingreso' : 'Compra'
          toast.show(batch ? `${noun} corregido` : `${noun} registrado`)
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        {batch && batch.movements > 0 && (
          <Alert tone="info">
            Esta compra ya tiene {batch.movements} movimiento(s). Si corrige el monto, también cambia el costo de
            lo que ya salió de ella.
          </Alert>
        )}
        <div className="grid-2">
          <TextField
            label={durable ? 'Fecha de ingreso' : 'Fecha de compra'}
            type="date"
            required
            max={todayIso()}
            hint={durable ? 'Cuándo entró a la cabaña (compra, donación o la que ya se tenía).' : undefined}
            value={receivedOn}
            onChange={(e) => setReceivedOn(e.target.value)}
          />
          {durable && (
            <SelectField
              label="Estado"
              required
              value={condition}
              onChange={(e) => setCondition(e.target.value as AssetCondition)}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        <div className="grid-2">
          <TextField
            label={convertible ? 'Cantidad comprada' : `Cantidad (${UNIT_SHORT[item.unit]})`}
            required
            inputMode="decimal"
            autoFocus
            value={quantity}
            hint={converted ? `Entran ${formatQuantity(stock, item.unit)} al stock.` : undefined}
            onChange={(e) => setQuantity(e.target.value)}
          />
          {convertible && (
            <SelectField
              label="Medida de compra"
              value={purchaseUnit}
              onChange={(e) => setPurchaseUnit(e.target.value as PurchaseUnit)}
            >
              {KG_PURCHASE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {PURCHASE_UNIT_LABELS[u]}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        {byPackage && (
          <div className="grid-2">
            <TextField
              label={`Kg por ${PURCHASE_UNIT_NAMES[purchaseUnit][0]}`}
              required
              inputMode="decimal"
              value={kgPerUnit}
              hint={`Lo que pesa cada ${PURCHASE_UNIT_NAMES[purchaseUnit][0]}, según la etiqueta o la nota.`}
              onChange={(e) => setKgPerUnit(e.target.value)}
            />
          </div>
        )}
        <div className="grid-2">
          <TextField
            label={durable ? 'Costo total' : 'Monto total pagado'}
            required
            inputMode="decimal"
            value={totalPrice}
            hint={
              typeof qty === 'number' && typeof stock === 'number'
                ? `Por ${formatPurchase(qty, purchaseUnit, byPackage ? (perUnit as number) : null)}.${
                    durable ? ' Si no se compró, su valor estimado (o 0).' : ''
                  }`
                : undefined
            }
            onChange={(e) => setTotalPrice(e.target.value)}
          />
          <SelectField label="Moneda" value={currency} onChange={(e) => setCurrency(e.target.value as InventoryCurrency)}>
            <option value="BOB">Bolivianos (Bs)</option>
            <option value="USD">Dólares (USD)</option>
          </SelectField>
        </div>
        {missingRate && (
          <MissingRateAlert date={receivedOn}>Sin él no se puede registrar una compra en dólares.</MissingRateAlert>
        )}
        {typeof total === 'number' && unitCostBs !== null && (
          <p className="inv-total">
            Costo: <strong>{formatUnitCost(unitCostBs)} por {UNIT_SINGULAR[item.unit]}</strong>
            {currency === 'USD' && rate && totalBs !== null && (
              <span className="muted">
                {' '}
                · {formatMoney(total, 'USD')} ≈ {formatBs(totalBs)} (a {formatRate(rate)}
                {keepsRate ? ', el de la compra' : ''})
              </span>
            )}
          </p>
        )}
        <ProofField value={proof} onChange={setProof} />
        <div className="grid-2">
          <TextField
            label={hasExpiry ? 'N.º de lote' : 'N.º de serie'}
            maxLength={60}
            hint={durable ? 'Si cada unidad tiene su número, regístrelas por separado (cantidad 1).' : undefined}
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
          />
          {durable && (
            <>
              <TextField
                label="Responsable"
                maxLength={120}
                list="inv-responsibles"
                placeholder="Quién la tiene a cargo"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
              />
              <datalist id="inv-responsibles">
                {responsibles.data?.map((r) => <option key={r} value={r} />)}
              </datalist>
            </>
          )}
          {hasExpiry && (
            <TextField
              label="Vencimiento"
              type="date"
              required={expiryRequired}
              min={receivedOn || undefined}
              hint={expiryRequired ? undefined : 'Opcional en alimentos.'}
              value={expiresOn}
              onChange={(e) => setExpiresOn(e.target.value)}
            />
          )}
        </div>
        <div className="grid-2">
          <TextField label="Proveedor" maxLength={150} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <TextField
            label="N.º de factura o nota"
            maxLength={60}
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
          />
        </div>
        <TextAreaField label="Notas" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending} disabled={missingRate}>
          {batch ? 'Guardar cambios' : durable ? 'Registrar ingreso' : 'Registrar compra'}
        </Button>
      </footer>
    </form>
  )
}

/**
 * Comprobante o recibo de la compra (opcional): se sube al elegirlo y queda listo para guardar. Uno
 * que no se usa lo borra la API al día siguiente.
 */
function ProofField({
  value,
  onChange,
}: {
  value: (InventoryProof & { id?: string }) | null
  onChange(value: (InventoryProof & { id?: string }) | null): void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function pick(file: File | undefined) {
    if (!file) return
    if (file.size > PROOF_MAX_BYTES) {
      setError('El comprobante no puede pasar de 10 MB.')
      return
    }
    setError(null)
    setUploading(true)
    try {
      onChange(await inventoryApi.uploadProof(file))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="field">
      <label>Comprobante o recibo</label>
      <div className="row">
        {value && (
          <span className="small inv-proof-name">
            <strong>{value.fileName}</strong> <span className="muted">({formatBytes(value.sizeBytes)})</span>
          </span>
        )}
        <Button
          size="sm"
          variant="secondary"
          icon="upload"
          loading={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {value ? 'Cambiar' : 'Adjuntar comprobante'}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)} disabled={uploading}>
            Quitar
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={PROOF_TYPES.join(',')}
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {error ? (
        <small className="field__hint field__hint--error">{error}</small>
      ) : (
        <small className="field__hint">Opcional. Foto o PDF de la factura, nota o recibo (hasta 10 MB).</small>
      )}
    </div>
  )
}
