import { todayIso } from '@/shared/lib/format'

interface DateRangeProps {
  from: string
  to: string
  onFromChange(value: string): void
  onToChange(value: string): void
}

/** Desde / Hasta (`YYYY-MM-DD`). Vacíos: la API usa su período por defecto. */
export function DateRange({ from, to, onFromChange, onToChange }: DateRangeProps) {
  return (
    <div className="toolbar__range">
      <label>
        <span>Desde</span>
        <input
          className="input"
          type="date"
          value={from}
          max={to || todayIso()}
          onChange={(e) => onFromChange(e.target.value)}
        />
      </label>
      <label>
        <span>Hasta</span>
        <input className="input" type="date" value={to} min={from || undefined} onChange={(e) => onToChange(e.target.value)} />
      </label>
    </div>
  )
}

/** La API responde 400 si `from` es posterior a `to`: se avisa antes de consultar. */
export function validateDateRange(from: string, to: string): string | null {
  return from && to && from > to ? 'La fecha inicial no puede ser posterior a la final.' : null
}
