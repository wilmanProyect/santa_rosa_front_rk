import { todayIso } from '@/shared/lib/format'
import { SelectField, TextField } from '@/shared/ui'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '../types/sales.types'

export interface PaymentMeta {
  method: PaymentMethod
  paidOn: string
  reference: string
}

export const emptyPaymentMeta = (): PaymentMeta => ({ method: 'CASH', paidOn: todayIso(), reference: '' })

/** Forma, fecha y referencia de un pago (Nueva venta y Registrar pago). */
export function PaymentFields({ value, onChange }: { value: PaymentMeta; onChange(value: PaymentMeta): void }) {
  return (
    <>
      <SelectField
        label="Forma de pago"
        value={value.method}
        onChange={(e) => onChange({ ...value, method: e.target.value as PaymentMethod })}
      >
        {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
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
      {value.method !== 'CASH' && (
        <TextField
          label="Referencia"
          placeholder="N.º de transferencia o cheque"
          maxLength={100}
          value={value.reference}
          onChange={(e) => onChange({ ...value, reference: e.target.value })}
        />
      )}
    </>
  )
}
