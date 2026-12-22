import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { animalLabel, ANIMALS_ROUTES, IssueCertificateButton, SEX_LABELS, SPECIES_LABELS } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, BackLink, Badge, Button, ConfirmDialog, DataItem, PageHeader, Spinner, useToast } from '@/shared/ui'
import { ReasonDialog } from '../components/ReasonDialog'
import { channelText, SaleStatusBadges } from '../components/SaleBadges'
import { EditSaleDialog, PayCommissionDialog, PaymentDialog, ReceiptButton } from '../components/SaleDialogs'
import { useCancelSale, useCommissionPayment, useSale, useVoidPayment } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { formatMoney, formatRate } from '../lib/sale-money'
import { SALES_ROUTES, type SaleCreatedState } from '../routes'
import { CURRENCY_LABELS, PAYMENT_METHOD_LABELS, type SaleDetail, type SalePayment } from '../types/sales.types'
import './sales.css'

export function SaleDetailPage() {
  const { saleId } = useParams()
  const { data: sale, isPending, isError, error } = useSale(saleId)

  if (isError) {
    return (
      <>
        <BackLink to={SALES_ROUTES.list}>Ventas</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    )
  }
  if (isPending) return <Spinner />
  return <SaleView key={sale.id} sale={sale} />
}

type DialogId = 'payment' | 'edit' | 'cancel' | 'commission' | 'undo-commission'

function SaleView({ sale }: { sale: SaleDetail }) {
  const { can } = useAuth()
  const access = useSalesAccess()
  const toast = useToast()
  const state = useLocation().state as SaleCreatedState | null
  const cancel = useCancelSale()
  const voidPayment = useVoidPayment()
  const commissionPayment = useCommissionPayment()
  const [dialog, setDialog] = useState<DialogId | null>(null)
  const [voiding, setVoiding] = useState<SalePayment | null>(null)

  const active = sale.status === 'CONFIRMED'
  const { amounts, commission } = sale
  const canIssueCertificate = active && can(PERMISSIONS.ANIMALS_ISSUE_CERTIFICATE)
  const canSeeAnimals = can(PERMISSIONS.ANIMALS_READ)
  const activePayments = sale.payments.filter((p) => !p.voidedAt).length
  /** Montos de la venta, en su moneda. */
  const money = (amount: number) => formatMoney(amount, sale.currency)

  // Lo que impide anular la venta (la API respondería 409).
  const blockers = [
    activePayments > 0 && `anule ${activePayments === 1 ? 'el pago registrado' : `los ${activePayments} pagos registrados`}`,
    commission?.paidOn && 'quite el pago de la comisión',
  ].filter(Boolean)

  return (
    <div className="sales">
      <PageHeader
        eyebrow={<BackLink to={SALES_ROUTES.list}>Ventas</BackLink>}
        title={
          <span className="row">
            Venta N.º {sale.number} <SaleStatusBadges sale={sale} />
          </span>
        }
        description={`${formatDate(sale.soldOn)} · ${channelText(sale)}`}
        actions={
          active && (
            <>
              {access.manage && (
                <Button variant="secondary" icon="edit" onClick={() => setDialog('edit')}>
                  Editar
                </Button>
              )}
              {access.cancel && (
                <Button
                  variant="secondary"
                  icon="undo"
                  onClick={() => {
                    cancel.reset()
                    setDialog('cancel')
                  }}
                >
                  Anular venta
                </Button>
              )}
              {access.collect && !!amounts && amounts.balance > 0 && (
                <Button icon="plus" onClick={() => setDialog('payment')}>
                  Registrar pago
                </Button>
              )}
            </>
          )
        }
      />

      <div className="stack">
        {state?.created && active && (
          <Alert tone="info">
            <strong>Venta guardada.</strong> Puede abrir{' '}
            {activePayments > 0 && access.seePrices && 'el recibo del pago y '}el certificado de cada animal desde esta
            ficha.
          </Alert>
        )}
        {active && !!state?.warnings?.length && (
          <Alert tone="warning">
            <strong>La venta ya está guardada, pero tenga en cuenta:</strong>
            <ul className="sale-warnings">
              {state.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Alert>
        )}
        {!active && (
          <Alert tone="warning">
            <strong>Anulada</strong>
            {sale.cancelledAt && ` el ${formatDateTime(sale.cancelledAt)}`}. Motivo: {sale.cancelReason ?? '—'}
          </Alert>
        )}

        <section className="card">
          <div className="card__body">
            <dl className="data-list">
              <DataItem
                label="Cliente"
                value={<Link to={SALES_ROUTES.customerDetail(sale.customer.id)}>{sale.customer.name}</Link>}
              />
              <DataItem label="Vendedor" value={sale.seller?.name ?? 'Sin vendedor'} />
              <DataItem
                label="Moneda"
                value={
                  <>
                    {CURRENCY_LABELS[sale.currency]}
                    {sale.exchangeRate !== null && (
                      <span className="muted small"> · cambio del día: {formatRate(sale.exchangeRate)}</span>
                    )}
                  </>
                }
              />
              <DataItem label="Fecha límite de pago" value={sale.dueOn ? formatDate(sale.dueOn) : 'Sin plazo'} />
              <DataItem label="Notas" value={sale.notes} />
            </dl>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <h2>Animales ({sale.lines.length})</h2>
          </header>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Animal</th>
                  <th>Especie y sexo</th>
                  {access.seePrices && <th className="num">Precio</th>}
                  {canIssueCertificate && <th className="table__actions" aria-label="Certificado" />}
                </tr>
              </thead>
              <tbody>
                {sale.lines.map(({ id, animal, price }) => (
                  <tr key={id}>
                    <td>
                      {canSeeAnimals ? (
                        <Link to={ANIMALS_ROUTES.detail(animal.id)} className="table__primary">
                          {animalLabel(animal)}
                        </Link>
                      ) : (
                        <strong>{animalLabel(animal)}</strong>
                      )}
                    </td>
                    <td>
                      {SPECIES_LABELS[animal.species]} · {SEX_LABELS[animal.sex]}
                    </td>
                    {access.seePrices && <td className="num nowrap">{price === undefined ? '—' : money(price)}</td>}
                    {canIssueCertificate && (
                      <td className="table__actions">
                        <IssueCertificateButton animal={animal} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {amounts && (
            <div className="card__body">
              <div className="sale-totals">
                {amounts.discount > 0 && (
                  <>
                    <div>
                      <span>Subtotal</span>
                      <span>{money(amounts.subtotal)}</span>
                    </div>
                    <div>
                      <span>Descuento</span>
                      <span>{money(-amounts.discount)}</span>
                    </div>
                  </>
                )}
                <div className="sale-totals__total">
                  <span>Total</span>
                  <span>{money(amounts.total)}</span>
                </div>
                {sale.currency !== 'BOB' && (
                  <div className="muted small">
                    <span>En Bs{sale.exchangeRate !== null && ` (a ${formatRate(sale.exchangeRate)})`}</span>
                    <span>{formatBs(amounts.totalBs)}</span>
                  </div>
                )}
                {active && (
                  <>
                    <div>
                      <span>Pagado</span>
                      <span>{money(amounts.paid)}</span>
                    </div>
                    <div>
                      <span>Saldo</span>
                      <strong>{money(amounts.balance)}</strong>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <header className="card__header">
            <h2>Pagos</h2>
          </header>
          {sale.payments.length === 0 ? (
            <div className="card__body muted">Todavía no hay pagos registrados.</div>
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Recibo</th>
                    <th>Fecha</th>
                    <th>Forma de pago</th>
                    {access.seePrices && <th className="num">Monto</th>}
                    <th className="table__actions" aria-label="Acciones" />
                  </tr>
                </thead>
                <tbody>
                  {sale.payments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className={p.voidedAt ? 'is-voided' : undefined}>N.º {p.receiptNumber}</span>
                        {p.voidedAt && (
                          <div className="small">
                            <Badge tone="neutral">Anulado</Badge> {p.voidReason}
                          </div>
                        )}
                      </td>
                      <td className={`nowrap${p.voidedAt ? ' is-voided' : ''}`}>{formatDate(p.paidOn)}</td>
                      <td>
                        <span className={p.voidedAt ? 'is-voided' : undefined}>{PAYMENT_METHOD_LABELS[p.method]}</span>
                        {(p.reference || p.notes) && (
                          <div className="muted small">{[p.reference, p.notes].filter(Boolean).join(' · ')}</div>
                        )}
                      </td>
                      {access.seePrices && (
                        <td className={`num nowrap${p.voidedAt ? ' is-voided' : ''}`}>
                          {p.amount === undefined ? '—' : formatMoney(p.amount, p.currency)}
                          {/* En otra moneda: cuánto descontó del saldo y a qué cambio. */}
                          {p.exchangeRate !== null && p.appliedAmount !== undefined && (
                            <span className="money-secondary">
                              ({money(p.appliedAmount)} a {formatRate(p.exchangeRate)})
                            </span>
                          )}
                        </td>
                      )}
                      <td className="table__actions">
                        <span className="row">
                          {access.seePrices && <ReceiptButton saleId={sale.id} payment={p} />}
                          {active && access.collect && !p.voidedAt && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                voidPayment.reset()
                                setVoiding(p)
                              }}
                            >
                              Anular
                            </Button>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {commission && (
          <section className="card">
            <header className="card__header">
              <h2>Comisión</h2>
              {active &&
                access.seeCommissions &&
                (commission.paidOn ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      commissionPayment.reset()
                      setDialog('undo-commission')
                    }}
                  >
                    Quitar pago
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" icon="check" onClick={() => setDialog('commission')}>
                    Marcar como pagada
                  </Button>
                ))}
            </header>
            <div className="card__body">
              <dl className="data-list">
                <DataItem label="Vendedor" value={sale.seller?.name} />
                <DataItem
                  label="Monto"
                  value={
                    <>
                      {formatBs(commission.amount)}
                      {commission.type === 'PERCENT' && (
                        <span className="muted small"> ({commission.value.toLocaleString('es-BO')} % del total)</span>
                      )}
                    </>
                  }
                />
                <DataItem
                  label="Estado"
                  value={
                    commission.paidOn ? (
                      <Badge tone="success">Pagada el {formatDate(commission.paidOn)}</Badge>
                    ) : active ? (
                      <Badge tone="warning">Por pagar</Badge>
                    ) : (
                      'Sin efecto (venta anulada)'
                    )
                  }
                />
              </dl>
            </div>
          </section>
        )}
      </div>

      <PaymentDialog open={dialog === 'payment'} sale={sale} onClose={() => setDialog(null)} />
      <EditSaleDialog open={dialog === 'edit'} sale={sale} onClose={() => setDialog(null)} />
      <PayCommissionDialog sale={dialog === 'commission' ? sale : null} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === 'undo-commission'}
        title="Quitar el pago de la comisión"
        message="La comisión volverá a figurar como «por pagar». Úselo solo si se marcó por error."
        confirmLabel="Quitar pago"
        loading={commissionPayment.isPending}
        error={commissionPayment.isError ? getErrorMessage(commissionPayment.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          commissionPayment.mutate({ id: sale.id, paidOn: null }, { onSuccess: () => setDialog(null) })
        }
      />
      {blockers.length > 0 ? (
        <ConfirmDialog
          open={dialog === 'cancel'}
          title="Todavía no se puede anular"
          message={`Para anular la venta, primero ${blockers.join(' y ')}.`}
          confirmLabel="Entendido"
          tone="primary"
          onClose={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      ) : (
        <ReasonDialog
          open={dialog === 'cancel'}
          title={`Anular la venta N.º ${sale.number}`}
          message="Los animales vuelven al inventario, con su ubicación y lote. La venta queda registrada como anulada y no se puede recuperar."
          confirmLabel="Anular venta"
          loading={cancel.isPending}
          error={cancel.error}
          onClose={() => setDialog(null)}
          onConfirm={(reason) =>
            cancel.mutate(
              { id: sale.id, reason },
              {
                onSuccess: () => {
                  toast.show('Venta anulada: los animales volvieron al inventario')
                  setDialog(null)
                },
              },
            )
          }
        />
      )}
      <ReasonDialog
        open={!!voiding}
        title={`Anular el recibo N.º ${voiding?.receiptNumber ?? ''}`}
        message="El monto vuelve al saldo de la venta. El recibo queda en la lista como anulado."
        confirmLabel="Anular pago"
        loading={voidPayment.isPending}
        error={voidPayment.error}
        onClose={() => setVoiding(null)}
        onConfirm={(reason) =>
          voiding &&
          voidPayment.mutate(
            { id: sale.id, paymentId: voiding.id, reason },
            {
              onSuccess: () => {
                toast.show('Pago anulado')
                setVoiding(null)
              },
            },
          )
        }
      />
    </div>
  )
}
