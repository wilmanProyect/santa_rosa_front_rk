import { COMMISSION_TYPE_LABELS, type CommissionType } from '../types/sales.types'
import type { CommissionDraft } from '../lib/commission'

/** Tipo y valor de una comisión, en una línea. */
export function CommissionInput({
  value,
  onChange,
  label,
  placeholder = 'La del vendedor',
}: {
  value: CommissionDraft
  onChange(value: CommissionDraft): void
  /** Para lectores de pantalla. */
  label: string
  placeholder?: string
}) {
  return (
    <span className="commission-input">
      <select
        className="input"
        aria-label={`${label}: tipo`}
        value={value.type}
        onChange={(e) => onChange({ ...value, type: e.target.value as CommissionType })}
      >
        {(Object.keys(COMMISSION_TYPE_LABELS) as CommissionType[]).map((t) => (
          <option key={t} value={t}>
            {t === 'PERCENT' ? '%' : 'Bs'}
          </option>
        ))}
      </select>
      <input
        className="input"
        inputMode="decimal"
        aria-label={label}
        placeholder={placeholder}
        value={value.value}
        onChange={(e) => onChange({ ...value, value: e.target.value })}
      />
    </span>
  )
}
