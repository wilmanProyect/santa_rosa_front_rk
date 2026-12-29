import { useState } from 'react'
import { Link } from 'react-router'
import { ChartCard, ColumnChart, DateRange, formatMonth, formatMonthAxis, StatTiles, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, todayIso } from '@/shared/lib/format'
import { Alert, SelectField, Spinner } from '@/shared/ui'
import { InventoryHeader } from '../components/InventoryHeader'
import { useInventoryCosts } from '../hooks/useInventory'
import { formatQuantity } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import { CATEGORIES, CATEGORY_LABELS, type InventoryCategory, type InventoryCosts } from '../types/inventory.types'
import './inventory.css'

/** Por defecto, el año en curso hasta hoy. */
const startOfYear = () => `${todayIso().slice(0, 4)}-01-01`

export function InventoryCostsPage() {
  const [category, setCategory] = useState<InventoryCategory | ''>('')
  const [from, setFrom] = useState(startOfYear)
  const [to, setTo] = useState(todayIso)
  const invalid = !from || !to ? 'Indique el período completo' : validateDateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useInventoryCosts(
    { from, to, category: category || undefined },
    !invalid,
  )

  return (
    <div className="inventory indicators">
      <InventoryHeader
        current="costos"
        description="Cuánto se compró, cuánto costó lo consumido y cuánto se perdió en el período, en Bs. Cada salida vale lo que costó su compra; las compras en dólares entran con el tipo de cambio de su fecha."
      />
      <div className="toolbar">
        <SelectField
          label="Rubro"
          className="visually-hidden-label"
          value={category}
          onChange={(e) => setCategory(e.target.value as InventoryCategory | '')}
        >
          <option value="">Todos los rubros</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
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
          <CostsView data={data} />
        </div>
      )}
    </div>
  )
}

/** La API trae solo los meses con datos: se completan los vacíos para no falsear la evolución. */
function monthPoints(byMonth: InventoryCosts['byMonth'], pick: (m: InventoryCosts['byMonth'][number]) => number) {
  if (byMonth.length === 0) return []
  const values = new Map(byMonth.map((m) => [m.month, pick(m)]))
  const last = byMonth[byMonth.length - 1].month
  const points = []
  let [year, month] = byMonth[0].month.split('-').map(Number)
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    if (key > last) return points
    const value = values.get(key) ?? 0
    points.push({ key, label: formatMonthAxis(key), fullLabel: formatMonth(key), value, valueText: formatBs(value) })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
}

function CostsView({ data }: { data: InventoryCosts }) {
  const { totals } = data
  const empty =
    !totals.purchases && !totals.consumption && !totals.losses && !totals.adjustmentsIn && !totals.produced
  if (empty) return <div className="empty">No hay compras ni movimientos en este período.</div>
  return (
    <div className="stack">
      <StatTiles
        tiles={[
          { label: 'Compras', value: formatBs(totals.purchases), detail: 'Lo que entró en el período' },
          { label: 'Consumido', value: formatBs(totals.consumption), detail: 'Costo de lo usado' },
          {
            label: 'Bajas y pérdidas',
            value: formatBs(totals.losses),
            detail: totals.adjustmentsIn ? `Ajustes a favor: ${formatBs(totals.adjustmentsIn)}` : 'Ajustes, roturas, vencidos',
          },
          ...(totals.produced
            ? [
                {
                  label: 'Elaborado',
                  value: formatBs(totals.produced),
                  detail: `Insumos usados: ${formatBs(totals.usedInProduction ?? 0)} (no suman al consumo)`,
                },
              ]
            : []),
        ]}
      />
      <div className="ind-grid">
        <ChartCard title="Consumo por mes">
          <ColumnChart label="Costo consumido por mes" points={monthPoints(data.byMonth, (m) => m.consumption)} />
        </ChartCard>
        <ChartCard title="Compras por mes">
          <ColumnChart label="Compras por mes" points={monthPoints(data.byMonth, (m) => m.purchases)} />
        </ChartCard>
      </div>
      {!data.category && (
        <ChartCard title="Por rubro" flush>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th aria-label="Rubro" />
                  <th className="num">Compras</th>
                  <th className="num">Consumido</th>
                  <th className="num">Bajas y pérdidas</th>
                </tr>
              </thead>
              <tbody>
                {data.byCategory.map((c) => (
                  <tr key={c.category}>
                    <td>{CATEGORY_LABELS[c.category]}</td>
                    <td className="num nowrap">{formatBs(c.purchases)}</td>
                    <td className="num nowrap">{formatBs(c.consumption)}</td>
                    <td className="num nowrap">{formatBs(c.losses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}
      <ChartCard title="Por artículo" description="Ordenado por costo de lo consumido y perdido." flush>
        <div className="table-wrap table-wrap--flush">
          <table className="table">
            <thead>
              <tr>
                <th>Artículo</th>
                <th className="num">Comprado</th>
                <th className="num">Consumido</th>
                <th className="num">Bajas</th>
                <th className="num">Costo consumido</th>
                <th className="num">Costo de bajas</th>
              </tr>
            </thead>
            <tbody>
              {data.byItem.map((i) => (
                <tr key={i.itemId}>
                  <td>
                    <Link to={INVENTORY_ROUTES.detail(i.itemId)} className="table__primary">
                      {i.name}
                    </Link>
                    <div className="muted small">{CATEGORY_LABELS[i.category]}</div>
                  </td>
                  <td className="num nowrap">
                    {i.purchasedQuantity ? formatQuantity(i.purchasedQuantity, i.unit) : '—'}
                    {i.purchases > 0 && <div className="muted small">{formatBs(i.purchases)}</div>}
                    {i.producedQuantity > 0 && (
                      <div className="muted small">Elaborado: {formatQuantity(i.producedQuantity, i.unit)}</div>
                    )}
                  </td>
                  <td className="num nowrap">
                    {i.consumedQuantity ? formatQuantity(i.consumedQuantity, i.unit) : '—'}
                    {i.usedInProductionQuantity > 0 && (
                      <div className="muted small">A elaboración: {formatQuantity(i.usedInProductionQuantity, i.unit)}</div>
                    )}
                  </td>
                  <td className="num nowrap">{i.lostQuantity ? formatQuantity(i.lostQuantity, i.unit) : '—'}</td>
                  <td className="num nowrap">{formatBs(i.consumption)}</td>
                  <td className="num nowrap">{formatBs(i.losses)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
      {data.byLocation.length > 0 && (
        <div className="ind-grid">
          <PlaceTable title="Consumo por ubicación" rows={data.byLocation} />
          <PlaceTable title="Consumo por lote de manejo" rows={data.byGroup} />
        </div>
      )}
    </div>
  )
}

function PlaceTable({ title, rows }: { title: string; rows: { id: string | null; name: string; consumption: number }[] }) {
  return (
    <ChartCard title={title} flush>
      <div className="table-wrap table-wrap--flush">
        <table className="table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.id ?? 'none'}>
                <td className={r.id ? undefined : 'muted'}>{r.name}</td>
                <td className="num nowrap">{formatBs(r.consumption)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  )
}
