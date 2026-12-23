import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { formatBs, formatDate } from '@/shared/lib/format'
import { formatMoney } from '../lib/sale-money'
import { Icon } from '@/shared/ui'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES } from '../routes'
import type { Sale } from '../types/sales.types'
import { channelText, SaleStatusBadges } from './SaleBadges'

/** Tabla de ventas (listado y ficha del cliente). Sin permiso de precios, sin columnas de montos. */
export function SalesTable({
  sales,
  empty,
  hideCustomer = false,
  busy,
}: {
  sales: Sale[]
  empty: ReactNode
  hideCustomer?: boolean
  busy?: boolean
}) {
  const navigate = useNavigate()
  const { seePrices } = useSalesAccess()
  const columns = 5 + (hideCustomer ? 0 : 1) + (seePrices ? 2 : 0)

  return (
    <div className="table-wrap" aria-busy={busy}>
      <table className="table">
        <thead>
          <tr>
            <th>N.º</th>
            <th>Fecha</th>
            {!hideCustomer && <th>Cliente</th>}
            <th>Canal</th>
            <th className="num">Animales</th>
            {seePrices && <th className="num">Total</th>}
            {seePrices && <th className="num">Saldo</th>}
            <th>Cobro</th>
          </tr>
        </thead>
        <tbody>
          {sales.length === 0 && (
            <tr>
              <td colSpan={columns} className="table__empty">
                <div className="empty">
                  <Icon name="cart" size={28} />
                  {empty}
                </div>
              </td>
            </tr>
          )}
          {sales.map((s) => (
            <tr
              key={s.id}
              className={`is-clickable${s.status === 'CANCELLED' ? ' sale-row--cancelled' : ''}`}
              onClick={() => navigate(SALES_ROUTES.detail(s.id))}
            >
              <td>
                <Link to={SALES_ROUTES.detail(s.id)} className="table__primary" onClick={(e) => e.stopPropagation()}>
                  {s.number}
                </Link>
              </td>
              <td className="nowrap">
                {formatDate(s.soldOn)}
                {s.dueOn && s.collectionStatus !== null && s.collectionStatus !== 'PAID' && (
                  <div className="muted small">
                    {s.credit ? 'A crédito, última cuota el' : 'Paga hasta'} {formatDate(s.dueOn)}
                  </div>
                )}
              </td>
              {!hideCustomer && <td>{s.customer.name}</td>}
              <td>{channelText(s)}</td>
              <td className="num">{s.animals}</td>
              {seePrices && (
                <td className="num nowrap">
                  {s.amounts ? formatMoney(s.amounts.total, s.currency) : '—'}
                  {s.amounts && s.currency !== 'BOB' && (
                    <span className="money-secondary">{formatBs(s.amounts.totalBs)}</span>
                  )}
                </td>
              )}
              {seePrices && (
                <td className="num nowrap">
                  {s.amounts && s.status === 'CONFIRMED' ? formatMoney(s.amounts.balance, s.currency) : '—'}
                </td>
              )}
              <td>
                <SaleStatusBadges sale={s} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
