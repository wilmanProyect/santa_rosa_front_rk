import { useState } from 'react'
import { DateRange, StatTiles, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Button, ConfirmDialog, Icon, PageHeader, Pagination, Spinner, useToast } from '@/shared/ui'
import { ExchangeRateDialog, MissingRateAlert } from '../components/ExchangeRate'
import { useCurrentExchangeRate, useDeleteExchangeRate, useExchangeRates } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { formatRate } from '../lib/sale-money'
import type { ExchangeRate } from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 20

/** Tipo de cambio del dólar: el de hoy, el historial y, con permiso, registrar o corregir. */
export function ExchangeRatesPage() {
  const { rates: canManage } = useSalesAccess()
  const toast = useToast()
  const remove = useDeleteExchangeRate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<{ date?: string; rate?: number } | null>(null)
  const [deleting, setDeleting] = useState<ExchangeRate | null>(null)
  const invalid = validateDateRange(from, to)
  const current = useCurrentExchangeRate()
  const { data, isPending, isError, error, isFetching } = useExchangeRates(
    { from: from || undefined, to: to || undefined, page, limit: PAGE_SIZE },
    !invalid,
  )
  const today = current.data?.today

  return (
    <div className="sales">
      <PageHeader
        eyebrow="Comercialización"
        title="Tipo de cambio"
        description="Bolivianos por 1 dólar, uno por día. Cada venta y cada pago en otra moneda guardan el de su fecha: corregirlo después no los cambia."
        actions={
          canManage && (
            <Button icon="plus" onClick={() => setEditing({})}>
              Registrar
            </Button>
          )
        }
      />
      <div className="stack">
        {current.isError && <Alert tone="error">{getErrorMessage(current.error)}</Alert>}
        {current.data &&
          (today ? (
            <StatTiles
              tiles={[
                {
                  label: 'Dólar hoy',
                  value: `Bs ${formatRate(today.rate)}`,
                  detail: today.updatedBy ? `Registrado por ${today.updatedBy.name}` : undefined,
                },
              ]}
            />
          ) : (
            <MissingRateAlert date={current.data.date} latest={current.data.latest} />
          ))}

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <DateRange
            from={from}
            to={to}
            onFromChange={(v) => {
              setFrom(v)
              setPage(1)
            }}
            onToChange={(v) => {
              setTo(v)
              setPage(1)
            }}
          />
        </div>
        {invalid && <Alert tone="error">{invalid}</Alert>}
        {!invalid && isPending && <Spinner />}
        {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
        {!invalid && data && (
          <>
            <div className="table-wrap" aria-busy={isFetching}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th className="num">Bs por dólar</th>
                    <th>Registrado por</th>
                    {canManage && <th className="table__actions" aria-label="Acciones" />}
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={canManage ? 4 : 3} className="table__empty">
                        <div className="empty">
                          <Icon name="calendar" size={28} />
                          No hay tipos de cambio registrados en este período.
                        </div>
                      </td>
                    </tr>
                  )}
                  {data.items.map((r) => (
                    <tr key={r.date}>
                      <td className="nowrap">
                        <strong>{formatDate(r.date)}</strong>
                      </td>
                      <td className="num">{formatRate(r.rate)}</td>
                      <td>
                        {r.updatedBy?.name ?? '—'}
                        <div className="muted small">{formatDateTime(r.updatedAt)}</div>
                      </td>
                      {canManage && (
                        <td className="table__actions">
                          <span className="row">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Corregir el del ${formatDate(r.date)}`}
                              title="Corregir"
                              onClick={() => setEditing({ date: r.date, rate: r.rate })}
                            >
                              <Icon name="edit" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              aria-label={`Quitar el del ${formatDate(r.date)}`}
                              title="Quitar"
                              onClick={() => {
                                remove.reset()
                                setDeleting(r)
                              }}
                            >
                              <Icon name="trash" />
                            </button>
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} limit={data.limit} total={data.total} noun="día(s)" onChange={setPage} />
          </>
        )}
      </div>

      <ExchangeRateDialog
        open={!!editing}
        date={editing?.date}
        rate={editing?.rate}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Quitar tipo de cambio"
        message={
          deleting && (
            <>
              Se quitará el del <strong>{formatDate(deleting.date)}</strong> (Bs {formatRate(deleting.rate)}). Úselo
              solo si se registró por error: las ventas y pagos ya guardados conservan el suyo.
            </>
          )
        }
        confirmLabel="Quitar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.date, {
            onSuccess: () => {
              toast.show('Tipo de cambio quitado')
              setDeleting(null)
            },
          })
        }
      />
    </div>
  )
}
