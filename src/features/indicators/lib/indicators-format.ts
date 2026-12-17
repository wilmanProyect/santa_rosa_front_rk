/** Número con hasta `decimals` decimales; "—" si no hay dato (nunca 0). */
export function formatNumber(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined) return '—'
  return value.toLocaleString('es-BO', { maximumFractionDigits: decimals })
}

/** Los porcentajes ya vienen en % con un decimal: 16.7 → "16,7 %". */
export function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${formatNumber(value)} %`
}

/** Número con unidad ("3,9 kg", "178 g/día"); "—" sin dato. */
export function formatWithUnit(value: number | null | undefined, unit: string, decimals = 1): string {
  return value === null || value === undefined ? '—' : `${formatNumber(value, decimals)} ${unit}`
}

const monthFormat = new Intl.DateTimeFormat('es-BO', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const monthShortFormat = new Intl.DateTimeFormat('es-BO', { month: 'short', timeZone: 'UTC' })

function monthDate(month: string) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1))
}

/** "2026-01" → "ene 2026". */
export function formatMonth(month: string): string {
  return monthFormat.format(monthDate(month)).replace('.', '')
}

/** "2026-01" → "ene" (eje de los gráficos; enero lleva el año: "ene 26"). */
export function formatMonthAxis(month: string): string {
  const short = monthShortFormat.format(monthDate(month)).replace('.', '')
  return month.endsWith('-01') ? `${short} ${month.slice(2, 4)}` : short
}

/** Mes `YYYY-MM` de una fecha `YYYY-MM-DD`. */
export function toMonth(iso: string): string {
  return iso.slice(0, 7)
}

/** Meses entre dos `YYYY-MM`, ambos incluidos. */
export function monthsInRange(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm) + 1
}
