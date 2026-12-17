import { useState } from 'react'
import type { Species } from '@/features/animals'
import { HEALTH_EVENT_LABELS } from '@/features/health'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Spinner } from '@/shared/ui'
import { useHealthCostIndicators } from '../hooks/useIndicators'
import { formatMonth, formatMonthAxis } from '../lib/indicators-format'
import type { HealthCostIndicators } from '../types/indicators.types'
import { BarList, ChartCard, ColumnChart, StatTiles } from './charts'
import { DateRange, validateDateRange } from './DateRange'

/** Costos del registro sanitario (Bs). */
export function HealthCostsTab({ species }: { species?: Species }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const invalid = validateDateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useHealthCostIndicators(
    { species, from: from || undefined, to: to || undefined },
    !invalid,
  )

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <DateRange from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && <HealthCostsView data={data} withSpecies={!!species} busy={isFetching} />}
    </div>
  )
}

function HealthCostsView({ data, withSpecies, busy }: { data: HealthCostIndicators; withSpecies: boolean; busy: boolean }) {
  return (
    <div className="stack" aria-busy={busy}>
      <p className="ind-period">
        Período: del {formatDate(data.from)} al {formatDate(data.to)}.
        {withSpecies && ' Con una especie elegida no se incluyen los eventos generales (limpieza de corral).'}
      </p>
      {data.recordsWithoutCost > 0 && (
        <Alert tone="warning">
          {data.recordsWithoutCost} {data.recordsWithoutCost === 1 ? 'registro' : 'registros'} sin costo cargado: el total
          puede ser mayor.
        </Alert>
      )}
      <StatTiles
        tiles={[
          { label: 'Costo total', value: formatBs(data.totalCost), detail: `${data.records} registros sanitarios` },
          {
            label: 'Costo por animal',
            value: data.costPerAnimal === null ? '—' : formatBs(data.costPerAnimal),
            detail: 'sin eventos generales, sobre los animales del período',
          },
          {
            label: 'Eventos generales',
            value: formatBs(data.generalEventsCost),
            detail: 'eventos sin animal (limpieza de corral)',
          },
        ]}
      />

      <div className="ind-grid">
        <ChartCard title="Por tipo">
          <BarList
            label="Costo por tipo de registro"
            empty="Sin costos en el período."
            rows={data.byType.map((r) => ({
              key: r.type,
              label: HEALTH_EVENT_LABELS[r.type] ?? r.type,
              value: r.cost,
              valueText: formatBs(r.cost),
            }))}
          />
        </ChartCard>
        <ChartCard title="Por mes" description="Solo los meses con registros.">
          <ColumnChart
            label="Costo por mes"
            empty="Sin costos en el período."
            points={data.byMonth.map((m) => ({
              key: m.month,
              label: formatMonthAxis(m.month),
              fullLabel: formatMonth(m.month),
              value: m.cost,
              valueText: formatBs(m.cost),
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard title="Productos más costosos" description="Los 10 de mayor costo en el período." flush>
        <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Registros</th>
                <th className="num">Costo</th>
              </tr>
            </thead>
            <tbody>
              {data.topProducts.length === 0 && (
                <tr>
                  <td colSpan={3} className="table__empty">
                    <div className="empty">Sin productos con costo en el período.</div>
                  </td>
                </tr>
              )}
              {data.topProducts.map((p) => (
                <tr key={p.productId}>
                  <td>{p.name}</td>
                  <td className="num">{p.records}</td>
                  <td className="num">
                    <strong>{formatBs(p.cost)}</strong>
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
