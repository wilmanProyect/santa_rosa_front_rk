import { useState } from 'react'
import { ANIMAL_STATUS_LABELS, ENTRY_ORIGIN_LABELS, type AnimalStatus, type EntryOrigin, type Species } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Spinner } from '@/shared/ui'
import { useInventoryFlow } from '../hooks/useIndicators'
import { formatMonth, formatMonthAxis, monthsInRange } from '../lib/indicators-format'
import { MAX_INVENTORY_MONTHS, type InventoryMonth } from '../types/indicators.types'
import { BarList, ChartCard, LineChart, StatTiles } from './charts'

type ExitStatus = Exclude<AnimalStatus, 'ALIVE'>

function validateRange(from: string, to: string): string | null {
  if (from && to) {
    if (from > to) return 'El mes inicial no puede ser posterior al final.'
    if (monthsInRange(from, to) > MAX_INVENTORY_MONTHS) return `El período no puede superar ${MAX_INVENTORY_MONTHS} meses.`
  }
  return null
}

/** Existencias, entradas y salidas de cada mes. */
export function InventoryTab({ species }: { species?: Species }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const invalid = validateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useInventoryFlow(
    { species, from: from || undefined, to: to || undefined },
    !invalid,
  )

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div className="toolbar__range">
          <label>
            <span>Desde</span>
            <input className="input" type="month" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            <span>Hasta</span>
            <input className="input" type="month" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && (
        <InventoryView months={data.months} excluded={data.excludedWithoutExitDate} busy={isFetching} />
      )}
    </div>
  )
}

function InventoryView({ months, excluded, busy }: { months: InventoryMonth[]; excluded: number; busy: boolean }) {
  if (months.length === 0) return <div className="empty">Sin meses en el período.</div>
  const first = months[0]
  const last = months[months.length - 1]

  const entriesByOrigin = new Map<EntryOrigin, number>()
  const exitsByStatus = new Map<ExitStatus, number>()
  for (const m of months) {
    for (const [origin, n] of Object.entries(m.entries.byOrigin) as [EntryOrigin, number][]) {
      entriesByOrigin.set(origin, (entriesByOrigin.get(origin) ?? 0) + n)
    }
    for (const [status, n] of Object.entries(m.exits.byStatus) as [ExitStatus, number][]) {
      exitsByStatus.set(status, (exitsByStatus.get(status) ?? 0) + n)
    }
  }
  const totalEntries = months.reduce((s, m) => s + m.entries.total, 0)
  const totalExits = months.reduce((s, m) => s + m.exits.total, 0)

  return (
    <div className="stack" aria-busy={busy}>
      <p className="ind-period">
        Período: {formatMonth(first.month)} a {formatMonth(last.month)}.
      </p>
      {excluded > 0 && (
        <Alert tone="info">
          {excluded} {excluded === 1 ? 'salida antigua sin fecha no se cuenta' : 'salidas antiguas sin fecha no se cuentan'}{' '}
          en ningún mes.
        </Alert>
      )}
      <StatTiles
        tiles={[
          { label: 'Existencias al inicio', value: String(first.opening), detail: `1.º de ${formatMonth(first.month)}` },
          { label: 'Entradas', value: String(totalEntries) },
          { label: 'Salidas', value: String(totalExits) },
          { label: 'Existencias al cierre', value: String(last.closing), detail: `fin de ${formatMonth(last.month)}` },
        ]}
      />

      <ChartCard title="Existencias al cierre de cada mes">
        <LineChart
          label="Existencias al cierre de cada mes"
          points={months.map((m) => ({
            key: m.month,
            label: formatMonthAxis(m.month),
            fullLabel: formatMonth(m.month),
            value: m.closing,
          }))}
        />
      </ChartCard>

      <div className="ind-grid">
        <ChartCard title="Entradas por origen" description="Total del período.">
          <BarList
            label="Entradas por origen"
            empty="Sin entradas en el período."
            rows={[...entriesByOrigin].map(([origin, n]) => ({ key: origin, label: ENTRY_ORIGIN_LABELS[origin], value: n }))}
          />
        </ChartCard>
        <ChartCard title="Salidas por motivo" description="Total del período.">
          <BarList
            label="Salidas por motivo"
            empty="Sin salidas en el período."
            rows={[...exitsByStatus].map(([status, n]) => ({ key: status, label: ANIMAL_STATUS_LABELS[status], value: n }))}
          />
        </ChartCard>
      </div>

      <ChartCard title="Detalle por mes" flush>
        <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Mes</th>
                <th className="num">Al inicio</th>
                <th className="num">Entradas</th>
                <th className="num">Salidas</th>
                <th className="num">Al cierre</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <td>{formatMonth(m.month)}</td>
                  <td className="num">{m.opening}</td>
                  <td className="num" title={detail(m.entries.byOrigin, ENTRY_ORIGIN_LABELS)}>
                    {m.entries.total}
                  </td>
                  <td className="num" title={detail(m.exits.byStatus, ANIMAL_STATUS_LABELS)}>
                    {m.exits.total}
                  </td>
                  <td className="num">
                    <strong>{m.closing}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}

/** "Compra: 2 · Nacido en la cabaña: 10" para el tooltip de cada celda. */
function detail<K extends string>(counts: Partial<Record<K, number>>, labels: Record<K, string>): string | undefined {
  const parts = (Object.entries(counts) as [K, number][]).filter(([, n]) => n > 0).map(([k, n]) => `${labels[k]}: ${n}`)
  return parts.length ? parts.join(' · ') : undefined
}
