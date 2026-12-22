import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DateRange, StatTiles, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, PageHeader, SelectField, Spinner, Tabs, useToast } from '@/shared/ui'
import { PayCommissionDialog } from '../components/SaleDialogs'
import { SellersTab } from '../components/SellersTab'
import { useCommissionPayment, useCommissions, useSellers } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES } from '../routes'
import type { CommissionsReport, Sale } from '../types/sales.types'
import { formatMoney } from '../lib/sale-money'
import './sales.css'

export function CommissionsPage() {
  const { seeCommissions } = useSalesAccess()
  const [params, setParams] = useSearchParams()
  // Los montos de las comisiones exigen ver precios; los vendedores, no.
  const tab = seeCommissions && params.get('tab') !== 'vendedores' ? 'comisiones' : 'vendedores'

  return (
    <div className="sales">
      <PageHeader
        eyebrow="Comercialización"
        title="Vendedores y comisiones"
        description="La comisión de cada venta queda fija al registrarla. Se puede pagar aunque el cliente todavía deba."
      />
      {seeCommissions && (
        <Tabs
          label="Vendedores y comisiones"
          tabs={[
            { id: 'comisiones', label: 'Comisiones', icon: 'cart' },
            { id: 'vendedores', label: 'Vendedores', icon: 'users' },
          ]}
          value={tab}
          onChange={(next) => setParams(next === 'vendedores' ? { tab: next } : {}, { replace: true })}
        />
      )}
      {tab === 'comisiones' ? <CommissionsTab /> : <SellersTab />}
    </div>
  )
}

function CommissionsTab() {
  const [sellerId, setSellerId] = useState('')
  const [paid, setPaid] = useState<'' | 'true' | 'false'>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const invalid = validateDateRange(from, to)
  const { data: sellers } = useSellers()
  const { data, isPending, isError, error, isFetching } = useCommissions(
    {
      sellerId: sellerId || undefined,
      paid: paid === '' ? undefined : paid === 'true',
      from: from || undefined,
      to: to || undefined,
    },
    !invalid,
  )

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <SelectField
          label="Vendedor"
          className="visually-hidden-label"
          value={sellerId}
          onChange={(e) => setSellerId(e.target.value)}
        >
          <option value="">Todos los vendedores</option>
          {sellers?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Estado"
          className="visually-hidden-label"
          value={paid}
          onChange={(e) => setPaid(e.target.value as typeof paid)}
        >
          <option value="">Por pagar y pagadas</option>
          <option value="false">Por pagar</option>
          <option value="true">Pagadas</option>
        </SelectField>
        <DateRange from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && <CommissionsView data={data} busy={isFetching} />}
    </div>
  )
}

function CommissionsView({ data, busy }: { data: CommissionsReport; busy: boolean }) {
  const toast = useToast()
  const undo = useCommissionPayment()
  const [paying, setPaying] = useState<Sale | null>(null)
  const [undoing, setUndoing] = useState<Sale | null>(null)

  return (
    <div className="stack" aria-busy={busy}>
      <StatTiles
        tiles={[
          { label: 'Por pagar', value: formatBs(data.totals.pending) },
          { label: 'Pagadas', value: formatBs(data.totals.paid) },
        ]}
      />
      {data.sellers.length > 1 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Vendedor</th>
                <th className="num">Ventas</th>
                <th className="num">Por pagar</th>
                <th className="num">Pagadas</th>
              </tr>
            </thead>
            <tbody>
              {data.sellers.map((s) => (
                <tr key={s.seller.id}>
                  <td>
                    <strong>{s.seller.name}</strong>
                  </td>
                  <td className="num">{s.sales}</td>
                  <td className="num nowrap">{formatBs(s.pending)}</td>
                  <td className="num nowrap">{formatBs(s.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Venta</th>
              <th>Fecha</th>
              <th>Vendedor</th>
              <th>Cliente</th>
              <th className="num">Total</th>
              <th className="num">Comisión (Bs)</th>
              <th>Estado</th>
              <th className="table__actions" aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {data.sales.length === 0 && (
              <tr>
                <td colSpan={8} className="table__empty">
                  No hay comisiones que coincidan con los filtros.
                </td>
              </tr>
            )}
            {data.sales.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link to={SALES_ROUTES.detail(s.id)} className="table__primary">
                    N.º {s.number}
                  </Link>
                </td>
                <td className="nowrap">{formatDate(s.soldOn)}</td>
                <td>{s.seller?.name}</td>
                <td>{s.customer.name}</td>
                <td className="num nowrap">{s.amounts ? formatMoney(s.amounts.total, s.currency) : '—'}</td>
                <td className="num nowrap">{s.commission ? formatBs(s.commission.amount) : '—'}</td>
                <td>
                  {s.commission?.paidOn ? (
                    <Badge tone="success">Pagada el {formatDate(s.commission.paidOn)}</Badge>
                  ) : (
                    <Badge tone="warning">Por pagar</Badge>
                  )}
                </td>
                <td className="table__actions">
                  {s.commission?.paidOn ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        undo.reset()
                        setUndoing(s)
                      }}
                    >
                      Quitar pago
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setPaying(s)}>
                      Marcar como pagada
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PayCommissionDialog sale={paying} onClose={() => setPaying(null)} />
      <ConfirmDialog
        open={!!undoing}
        title="Quitar el pago de la comisión"
        message={`La comisión de la venta N.º ${undoing?.number ?? ''} volverá a figurar como «por pagar». Úselo solo si se marcó por error.`}
        confirmLabel="Quitar pago"
        loading={undo.isPending}
        error={undo.isError ? getErrorMessage(undo.error) : null}
        onClose={() => setUndoing(null)}
        onConfirm={() =>
          undoing &&
          undo.mutate(
            { id: undoing.id, paidOn: null },
            {
              onSuccess: () => {
                toast.show('La comisión volvió a «por pagar»')
                setUndoing(null)
              },
            },
          )
        }
      />
    </div>
  )
}
