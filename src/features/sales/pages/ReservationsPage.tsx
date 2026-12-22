import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { animalLabel, ANIMALS_ROUTES } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDate } from '@/shared/lib/format'
import { Alert, Button, Icon, Pagination, SelectField, Spinner, useToast } from '@/shared/ui'
import { OffersHeader } from '../components/OffersHeader'
import { ReasonDialog } from '../components/ReasonDialog'
import { ExtendReservationDialog, ReserveDialog } from '../components/ReservationDialogs'
import { ReservationBadge } from '../components/SaleBadges'
import { useCancelReservation, useReservations } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES, type NewSalePreset } from '../routes'
import { RESERVATION_STATUS_LABELS, type Reservation, type ReservationStatus } from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 20

export function ReservationsPage() {
  const access = useSalesAccess()
  const { can } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const cancel = useCancelReservation()
  const [status, setStatus] = useState<ReservationStatus | ''>('ACTIVE')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const [extending, setExtending] = useState<Reservation | null>(null)
  const [cancelling, setCancelling] = useState<Reservation | null>(null)
  const { data, isPending, isError, error, isFetching } = useReservations({
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  })

  return (
    <div className="sales">
      <OffersHeader
        current="reservas"
        actions={
          access.manage && (
            <Button icon="plus" onClick={() => setAdding(true)}>
              Reservar animal
            </Button>
          )
        }
      />
      <div className="toolbar">
        <SelectField
          label="Estado"
          className="visually-hidden-label"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ReservationStatus | '')
            setPage(1)
          }}
        >
          <option value="">Todas las reservas</option>
          {(Object.keys(RESERVATION_STATUS_LABELS) as ReservationStatus[]).map((s) => (
            <option key={s} value={s}>
              {RESERVATION_STATUS_LABELS[s]}
            </option>
          ))}
        </SelectField>
      </div>

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {data && (
        <>
          <div className="table-wrap" aria-busy={isFetching}>
            <table className="table">
              <thead>
                <tr>
                  <th>Animal</th>
                  <th>Cliente</th>
                  <th>Reservado el</th>
                  <th>Vence</th>
                  <th>Estado</th>
                  <th className="table__actions" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="table__empty">
                      <div className="empty">
                        <Icon name="calendar" size={28} />
                        No hay reservas {status === 'ACTIVE' ? 'activas' : 'con ese estado'}.
                      </div>
                    </td>
                  </tr>
                )}
                {data.items.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {can(PERMISSIONS.ANIMALS_READ) ? (
                        <Link to={ANIMALS_ROUTES.detail(r.animal.id)} className="table__primary">
                          {animalLabel(r.animal)}
                        </Link>
                      ) : (
                        <strong>{animalLabel(r.animal)}</strong>
                      )}
                      {r.notes && <div className="muted small">{r.notes}</div>}
                    </td>
                    <td>
                      <Link to={SALES_ROUTES.customerDetail(r.customer.id)}>{r.customer.name}</Link>
                    </td>
                    <td className="nowrap">{formatDate(r.reservedOn)}</td>
                    <td className="nowrap">{formatDate(r.expiresOn)}</td>
                    <td>
                      <ReservationBadge status={r.status} />
                      {r.cancelReason && <div className="muted small">{r.cancelReason}</div>}
                      {r.saleId && (
                        <div className="small">
                          <Link to={SALES_ROUTES.detail(r.saleId)}>Ver la venta</Link>
                        </div>
                      )}
                    </td>
                    <td className="table__actions">
                      {r.status === 'ACTIVE' && access.manage && (
                        <span className="row">
                          <Button size="sm" variant="ghost" onClick={() => setExtending(r)}>
                            Prorrogar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              cancel.reset()
                              setCancelling(r)
                            }}
                          >
                            Cancelar
                          </Button>
                          {access.sell && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon="cart"
                              onClick={() =>
                                navigate(SALES_ROUTES.create, {
                                  state: { animalIds: [r.animal.id], customer: r.customer } satisfies NewSalePreset,
                                })
                              }
                            >
                              Vender
                            </Button>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="reserva(s)" onChange={setPage} />
        </>
      )}

      <ReserveDialog open={adding} onClose={() => setAdding(false)} />
      <ExtendReservationDialog reservation={extending} onClose={() => setExtending(null)} />
      <ReasonDialog
        open={!!cancelling}
        title="Cancelar reserva"
        message={
          cancelling && (
            <>
              <strong>{animalLabel(cancelling.animal)}</strong> dejará de estar apartado para {cancelling.customer.name}.
            </>
          )
        }
        confirmLabel="Cancelar reserva"
        loading={cancel.isPending}
        error={cancel.error}
        onClose={() => setCancelling(null)}
        onConfirm={(reason) =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.id, reason },
            {
              onSuccess: () => {
                toast.show('Reserva cancelada')
                setCancelling(null)
              },
            },
          )
        }
      />
    </div>
  )
}
