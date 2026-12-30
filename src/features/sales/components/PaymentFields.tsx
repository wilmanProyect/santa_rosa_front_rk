import { useRef, useState } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBytes, todayIso } from '@/shared/lib/format'
import { PaymentGoodsFields } from '@/features/inventory/components/PaymentGoodsFields'
import { Button, SelectField, TextField } from '@/shared/ui'
import { salesApi } from '../api/sales.api'
import { formatMoney } from '../lib/sale-money'
import { proofRequired, usesReference, type PaymentMeta } from '../lib/payment-meta'
import {
  PAYMENT_METHOD_LABELS,
  PROOF_MAX_BYTES,
  type Currency,
  type PaymentMethod,
  type PaymentProof,
} from '../types/sales.types'

/**
 * Forma, fecha, referencia y comprobante de un pago (Nueva venta, Registrar pago, Devolver dinero).
 * En especie, los productos o bienes que entrega el cliente (entran al inventario).
 */
export function PaymentFields({
  value,
  onChange,
  currency,
  allowInKind = true,
}: {
  value: PaymentMeta
  onChange(value: PaymentMeta): void
  /** Moneda del pago: la del valor de los bienes. */
  currency: Currency
  /** La devolución de dinero no puede ser en especie. */
  allowInKind?: boolean
}) {
  const methods = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).filter((m) => allowInKind || m !== 'IN_KIND')
  return (
    <>
      <SelectField
        label="Forma de pago"
        value={value.method}
        onChange={(e) => onChange({ ...value, method: e.target.value as PaymentMethod })}
      >
        {methods.map((m) => (
          <option key={m} value={m}>
            {PAYMENT_METHOD_LABELS[m]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Fecha del pago"
        type="date"
        required
        max={todayIso()}
        value={value.paidOn}
        onChange={(e) => onChange({ ...value, paidOn: e.target.value })}
      />
      {value.method === 'IN_KIND' && (
        <PaymentGoodsFields
          value={value.goods}
          onChange={(goods) => onChange({ ...value, goods })}
          formatValue={(amount) => formatMoney(amount, currency)}
        />
      )}
      {usesReference(value.method) && (
        <>
          <TextField
            label="Referencia"
            placeholder="N.º de transferencia o cheque"
            maxLength={100}
            value={value.reference}
            onChange={(e) => onChange({ ...value, reference: e.target.value })}
          />
          <ProofField
            required={proofRequired(value.method)}
            value={value.proof}
            onChange={(proof) => onChange({ ...value, proof })}
          />
        </>
      )}
    </>
  )
}

const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

/**
 * Comprobante del pago: se sube al elegirlo y queda listo para el pago. Un comprobante que no se
 * usa lo borra la API al día siguiente.
 */
function ProofField({
  required,
  value,
  onChange,
}: {
  required: boolean
  value: PaymentProof | null
  onChange(value: PaymentProof | null): void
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
      onChange(await salesApi.uploadProof(file))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="field span-2">
      <label>
        Comprobante
        {required && (
          <span className="field__required" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      <div className="row">
        {value && (
          <span className="small">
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
        <small className="field__hint">
          Foto o PDF del QR o de la transferencia (JPG, PNG, WEBP o PDF; hasta 10 MB).
          {required ? ' Obligatorio.' : ''}
        </small>
      )}
    </div>
  )
}
