import { useState } from 'react'
import { GENETIC_CATEGORY_LABELS, SPECIES_LABELS, type Species } from '@/features/animals'
import {
  ChartCard,
  ColumnChart,
  DateRange,
  formatMonth,
  formatMonthAxis,
  StatTiles,
  validateDateRange,
} from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs } from '@/shared/lib/format'
import { Alert, PageHeader, SelectField, Spinner } from '@/shared/ui'
import { useSalesReport } from '../hooks/useSales'
import { SALE_CHANNEL_LABELS, type SalesGroup, type SalesReport } from '../types/sales.types'
import './sales.css'

export function SalesReportPage() {
  const [species, setSpecies] = useState<Species | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const invalid = validateDateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useSalesReport(
    { species: species || undefined, from: from || undefined, to: to || undefined },
    !invalid,
  )

  return (
    // `indicators`: colores y tablas de los gráficos compartidos con ese tablero.
    <div className="sales indicators">
      <PageHeader
        eyebrow="Comercialización"
        title="Reporte de ventas"
        description="Ventas vigentes por fecha de venta, todo en Bs: las ventas en dólares entran con el tipo de cambio de su fecha. Los ingresos ya tienen restado el descuento; el precio promedio es por animal."
      />
      <div className="toolbar">
        <SelectField
          label="Especie"
          className="visually-hidden-label"
          value={species}
          onChange={(e) => setSpecies(e.target.value as Species | '')}
        >
          <option value="">Todas las especies</option>
          {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
            <option key={s} value={s}>
              {SPECIES_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <DateRange from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && (
        <div aria-busy={isFetching}>
          <ReportView data={data} />
        </div>
      )}
    </div>
  )
}

/** La API trae solo los meses con ventas: se completan los vacíos para no falsear la evolución. */
function monthPoints(byMonth: SalesReport['byMonth']) {
  if (byMonth.length === 0) return []
  const amounts = new Map(byMonth.map((m) => [m.month, m.amount]))
  const last = byMonth[byMonth.length - 1].month
  const points = []
  let [year, month] = byMonth[0].month.split('-').map(Number)
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    if (key > last) return points
    const value = amounts.get(key) ?? 0
    points.push({ key, label: formatMonthAxis(key), fullLabel: formatMonth(key), value, valueText: formatBs(value) })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
}

function ReportView({ data }: { data: SalesReport }) {
  const { totals } = data
  if (totals.sales === 0) return <div className="empty">No hay ventas en este período.</div>
  return (
    <div className="stack">
      <StatTiles
        tiles={[
          { label: 'Ingresos', value: formatBs(totals.amount), detail: `${totals.sales} venta(s)` },
          { label: 'Animales vendidos', value: String(totals.animals) },
          { label: 'Precio promedio', value: formatBs(totals.averagePrice), detail: 'por animal' },
          { label: 'Cobrado', value: formatBs(totals.collected) },
          { label: 'Por cobrar', value: formatBs(totals.outstanding) },
        ]}
      />
      <ChartCard title="Ingresos por mes">
        <ColumnChart label="Ingresos por mes" points={monthPoints(data.byMonth)} />
      </ChartCard>
      <div className="ind-grid">
        <GroupTable
          title="Por canal"
          rows={data.byChannel.map((r) => ({ ...r, key: r.channel, label: SALE_CHANNEL_LABELS[r.channel] }))}
        />
        {data.byEvent.length > 0 && (
          <GroupTable
            title="Por feria o remate"
            rows={data.byEvent.map((r) => ({
              ...r,
              key: `${r.channel}:${r.eventName}`,
              label: `${r.eventName} (${SALE_CHANNEL_LABELS[r.channel].toLowerCase()})`,
            }))}
          />
        )}
        <GroupTable
          title="Por especie"
          description="Una venta con las dos especies cuenta en ambas."
          rows={data.bySpecies.map((r) => ({ ...r, key: r.species, label: SPECIES_LABELS[r.species] }))}
        />
        <GroupTable
          title="Por categoría genética"
          rows={data.byGeneticCategory.map((r) => ({
            ...r,
            key: r.geneticCategory ?? 'none',
            label: r.geneticCategory ? GENETIC_CATEGORY_LABELS[r.geneticCategory] : 'Sin categoría',
          }))}
        />
      </div>
      <GroupTable
        title="Por cliente"
        rows={data.byCustomer.map((r) => ({ ...r, key: r.customer.id, label: r.customer.name }))}
      />
    </div>
  )
}

function GroupTable({
  title,
  description,
  rows,
}: {
  title: string
  description?: string
  rows: (SalesGroup & { key: string; label: string })[]
}) {
  return (
    <ChartCard title={title} description={description} flush>
      <div className="table-wrap table-wrap--flush">
        <table className="table">
          <thead>
            <tr>
              <th aria-label={title} />
              <th className="num">Ventas</th>
              <th className="num">Animales</th>
              <th className="num">Ingresos</th>
              <th className="num">Promedio</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.label}</td>
                <td className="num">{r.sales}</td>
                <td className="num">{r.animals}</td>
                <td className="num nowrap">{formatBs(r.amount)}</td>
                <td className="num nowrap">{formatBs(r.averagePrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  )
}
