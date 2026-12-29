import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/features/auth'
import { HEALTH_EVENT_LABELS } from '@/features/health'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Button, Spinner, TextField, useToast } from '@/shared/ui'
import { useAnimalCosts, useSetPurchaseCost } from '../hooks/useInventory'
import { formatFactor } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import type { AnimalCosts } from '../types/inventory.types'
import '../pages/inventory.css'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`
/** Detalle del alimento que se muestra antes de «Ver todo». */
const FEED_PREVIEW = 15

/**
 * Pestaña «Costos» de la ficha: lo que lleva gastado el animal en compra, sanidad y alimento
 * (su parte de cada consumo por corral, según los días que estuvo y su edad).
 */
export function AnimalCostsPanel({ animal }: { animal: { id: string; isExternal: boolean } }) {
  const { data, isPending, isError, error } = useAnimalCosts(animal.id, !animal.isExternal)
  if (isPending) return <Spinner />
  if (isError) return <Alert tone="error">{getErrorMessage(error)}</Alert>
  return (
    <div className="stack">
      <Summary costs={data} />
      <FeedCard costs={data} />
      <HealthCard costs={data} />
    </div>
  )
}

function Summary({ costs }: { costs: AnimalCosts }) {
  const tiles = [
    { label: 'Costo total', value: formatBs(costs.total), detail: costs.days ? `En ${costs.days} días en la cabaña` : undefined, strong: true },
    ...(costs.purchase.applies
      ? [{ label: 'Compra', value: costs.purchase.cost === null ? 'Sin cargar' : formatBs(costs.purchase.cost), detail: undefined }]
      : []),
    { label: 'Sanidad', value: formatBs(costs.health.cost), detail: `${costs.health.lines.length} registro(s) con costo` },
    {
      label: 'Alimento',
      value: formatBs(costs.feed.cost),
      detail: costs.feed.costPerDay !== null ? `${formatBs(costs.feed.costPerDay)} por día en corral` : 'Sin consumos repartidos',
    },
    ...(costs.costPerDay !== null ? [{ label: 'Costo por día', value: formatBs(costs.costPerDay), detail: 'Total ÷ días en la cabaña' }] : []),
  ]
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Costo del animal</h2>
          <p>
            Compra + sanidad + alimento
            {costs.since ? `, desde el ${formatDate(costs.since)}` : ''}
            {costs.animal.status === 'ALIVE' ? ' hasta hoy' : ` hasta su salida (${formatDate(costs.until)})`}. El alimento
            sale del <Link to={INVENTORY_ROUTES.pens}>consumo por corral</Link>.
          </p>
        </div>
      </header>
      <div className="card__body stack">
        <ul className="cost-tiles">
          {tiles.map((t) => (
            <li key={t.label} className={t.strong ? 'cost-tile cost-tile--total' : 'cost-tile'}>
              <span className="cost-tile__label">{t.label}</span>
              <strong className="cost-tile__value">{t.value}</strong>
              {t.detail && <span className="cost-tile__detail">{t.detail}</span>}
            </li>
          ))}
        </ul>
        {costs.sale && (
          <p className="m-0">
            Vendido el {formatDate(costs.sale.soldOn)} en {formatBs(costs.sale.price)}:{' '}
            <strong style={{ color: costs.sale.margin >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
              {costs.sale.margin >= 0 ? 'ganancia' : 'pérdida'} de {formatBs(Math.abs(costs.sale.margin))}
            </strong>{' '}
            sobre lo gastado.
          </p>
        )}
        {costs.purchase.applies && <PurchaseCost animalId={costs.animal.id} cost={costs.purchase.cost} />}
      </div>
    </section>
  )
}

function PurchaseCost({ animalId, cost }: { animalId: string; cost: number | null }) {
  const { can } = useAuth()
  const toast = useToast()
  const save = useSetPurchaseCost(animalId)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(cost === null ? '' : String(cost).replace('.', ','))
  const [error, setError] = useState<string | null>(null)
  if (!can(PERMISSIONS.ANIMALS_SET_PRICE)) return null

  if (!editing) {
    return (
      <div>
        <Button variant="secondary" size="sm" icon="edit" onClick={() => setEditing(true)}>
          {cost === null ? 'Cargar costo de compra' : 'Corregir costo de compra'}
        </Button>
      </div>
    )
  }
  function submit() {
    const text = value.trim().replace(/\./g, '').replace(',', '.')
    const n = text === '' ? null : Number(text)
    if (n !== null && (!Number.isFinite(n) || n < 0 || Math.round(n * 100) !== n * 100)) {
      return setError('Un monto en Bs, con hasta 2 decimales.')
    }
    setError(null)
    save.mutate(n, {
      onSuccess: () => {
        toast.show(n === null ? 'Costo de compra quitado' : 'Costo de compra guardado')
        setEditing(false)
      },
    })
  }
  return (
    <div className="stack stack--sm" style={{ maxWidth: 360 }}>
      {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
      <TextField
        label="Costo de compra (Bs)"
        inputMode="decimal"
        hint="Lo que se pagó por el animal (con flete, si corresponde). Vacío lo quita."
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="row">
        <Button size="sm" loading={save.isPending} onClick={submit}>
          Guardar
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

function FeedCard({ costs }: { costs: AnimalCosts }) {
  const [all, setAll] = useState(false)
  const { feed } = costs
  const lines = all ? feed.lines : feed.lines.slice(0, FEED_PREVIEW)
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Alimento</h2>
          <p>
            Su parte de cada consumo por corral: días que estuvo × lo que come por su edad (un adulto, 1 por día).
          </p>
        </div>
      </header>
      {feed.lines.length === 0 ? (
        <div className="card__body">
          <p className="muted m-0">Todavía no tiene consumos por corral repartidos.</p>
        </div>
      ) : (
        <div className="card__body stack">
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="num">Días en corral</th>
                  <th className="num">Costo</th>
                </tr>
              </thead>
              <tbody>
                {feed.byMonth.map((m) => (
                  <tr key={m.month}>
                    <td>{monthLabel(m.month)}</td>
                    <td className="num">{m.days}</td>
                    <td className="num nowrap">{formatBs(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="inv-total">
                  <td>Total</td>
                  <td className="num">{feed.days}</td>
                  <td className="num nowrap">{formatBs(feed.cost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <details>
            <summary className="muted small">Ver el detalle por consumo ({feed.lines.length})</summary>
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Consumo</th>
                    <th className="num">Días</th>
                    <th className="num">Come</th>
                    <th className="num">Parte</th>
                    <th className="num">Costo</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <strong>{formatDate(l.date)}</strong> · {l.location.name}
                        {l.periodFrom !== l.date && (
                          <div className="muted small">
                            Cubre del {formatDate(l.periodFrom)} · total {formatBs(l.totalCost)}
                          </div>
                        )}
                      </td>
                      <td className="num">{l.days}</td>
                      <td className="num nowrap">{l.days > 0 ? formatFactor(Math.round((l.points / l.days) * 1000) / 1000) : '—'}</td>
                      <td className="num">{(l.share * 100).toLocaleString('es-BO', { maximumFractionDigits: 1 })} %</td>
                      <td className="num nowrap">{formatBs(l.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!all && feed.lines.length > FEED_PREVIEW && (
              <Button variant="ghost" size="sm" onClick={() => setAll(true)}>
                Ver los {feed.lines.length}
              </Button>
            )}
          </details>
        </div>
      )}
    </section>
  )
}

function HealthCard({ costs }: { costs: AnimalCosts }) {
  const { health } = costs
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Sanidad</h2>
          <p>
            Costo de sus registros sanitarios (lo aplicado del inventario o el costo cargado a mano).
            {health.withoutCost > 0 && ` ${health.withoutCost} registro(s) no tienen costo y no suman.`}
          </p>
        </div>
      </header>
      <div className="card__body">
        {health.lines.length === 0 ? (
          <p className="muted m-0">Ningún registro sanitario con costo.</p>
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Evento</th>
                  <th className="num">Costo</th>
                </tr>
              </thead>
              <tbody>
                {health.lines.map((h) => (
                  <tr key={h.id}>
                    <td className="nowrap">{formatDate(h.date)}</td>
                    <td>
                      {HEALTH_EVENT_LABELS[h.type as keyof typeof HEALTH_EVENT_LABELS] ?? h.type}
                      {h.product && <span className="muted small"> · {h.product}</span>}
                    </td>
                    <td className="num nowrap">{h.cost !== null && formatBs(h.cost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="inv-total">
                  <td colSpan={2}>Total</td>
                  <td className="num nowrap">{formatBs(health.cost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
