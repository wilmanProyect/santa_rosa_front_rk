import { useState } from 'react'
import { DateRange, StatTiles, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, Icon, PageHeader, Pagination, Spinner, useToast } from '@/shared/ui'
import { ExchangeRateDialog, MissingRateAlert } from '../components/ExchangeRate'
import { useCurrentExchangeRate, useDeleteExchangeRate, useExchangeRates, useSyncOfficialRate } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { formatRate } from '../lib/sale-money'
import type { ExchangeRate, OfficialRateSync } from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 20

/** "Se registró el oficial (Bs 11,67) del 23/12/2026." y lo que no se tocó. */
function syncMessage(r: OfficialRateSync): string {
  const rate = `Bs ${formatRate(r.rate)}`
  const days = (dates: string[]) => dates.map(formatDate).join(', ')
  const parts = [
    r.registered.length
      ? `Se registró el tipo de cambio oficial (${rate}) del ${days(r.registered)}.`
      : r.unchanged.length
        ? `El tipo de cambio oficial (${rate}) ya estaba registrado.`
        : `El oficial (${rate}) rige desde el ${formatDate(r.from)}: se registrará ese día.`,
    ...r.keptManual.map(
      (k) => `El ${formatDate(k.date)} se dejó el registrado a mano (Bs ${formatRate(k.rate)}); corríjalo si corresponde.`,
    ),
  ]
  return parts.join(' ')
}

/** Tipo de cambio del dólar: el de hoy, el historial y, con permiso, registrar o corregir. */
export function ExchangeRatesPage() {
  const { rates: canManage } = useSalesAccess()
  const toast = useToast()
  const remove = useDeleteExchangeRate()
  const sync = useSyncOfficialRate()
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
        description="Bolivianos por 1 dólar, uno por día. Se trae solo el tipo de cambio oficial del BCB; lo registrado a mano no se pisa. Cada venta y cada pago en otra moneda guardan el de su fecha: corregirlo después no los cambia."
        actions={
          canManage && (
            <>
              <Button
                variant="secondary"
                icon="download"
                loading={sync.isPending}
                onClick={() =>
                  sync.mutate(undefined, {
                    onSuccess: (result) => toast.show(syncMessage(result), result.keptManual.length ? 'info' : undefined),
                    onError: (err) => toast.show(getErrorMessage(err), 'error'),
                  })
                }
              >
                Traer el oficial (BCB)
              </Button>
              <Button icon="plus" onClick={() => setEditing({})}>
                Registrar
              </Button>
            </>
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
                  detail:
                    today.source === 'BCB'
                      ? 'Oficial del BCB'
                      : today.updatedBy
                        ? `Registrado por ${today.updatedBy.name}`
                        : undefined,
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
                        {r.source === 'BCB' ? (
                          <>
                            <Badge tone="info">Oficial BCB</Badge>
                            {r.updatedBy && ` · traído por ${r.updatedBy.name}`}
                          </>
                        ) : (
                          (r.updatedBy?.name ?? '—')
                        )}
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
