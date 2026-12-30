import { useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import {
  animalLabel,
  ANIMALS_ROUTES,
  IssueCertificateButton,
  SEX_LABELS,
  SPECIES_LABELS,
} from "@/features/animals";
import { useAuth } from "@/features/auth";
import { getErrorMessage } from "@/shared/api/api-error";
import { PERMISSIONS } from "@/shared/config/permissions";
import { formatBs, formatDate, formatDateTime } from "@/shared/lib/format";
import {
  Alert,
  BackLink,
  Badge,
  Button,
  ConfirmDialog,
  DataItem,
  PageHeader,
  Spinner,
  useToast,
} from "@/shared/ui";
import { formatPurchase } from "@/features/inventory/lib/inventory";
import { salesApi } from "../api/sales.api";
import { ReasonDialog } from "../components/ReasonDialog";
import { channelText, SaleStatusBadges } from "../components/SaleBadges";
import { commissionText } from "../lib/commission";
import {
  DueDateDialog,
  EditSaleDialog,
  PayCommissionDialog,
  PaymentDialog,
  ProofButton,
  ReceiptButton,
  RefundDialog,
  ReturnDialog,
  StatementButton,
} from "../components/SaleDialogs";
import {
  useCancelSale,
  useCommissionPayment,
  useSale,
  useVoidPayment,
} from "../hooks/useSales";
import { useSalesAccess } from "../lib/permissions";
import { formatMoney, formatRate } from "../lib/sale-money";
import { SALES_ROUTES, type SaleCreatedState } from "../routes";
import {
  CURRENCY_LABELS,
  INSTALLMENT_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type InstallmentStatus,
  type SaleDetail,
  type SalePayment,
} from "../types/sales.types";
import "./sales.css";

export function SaleDetailPage() {
  const { saleId } = useParams();
  const { data: sale, isPending, isError, error } = useSale(saleId);

  if (isError) {
    return (
      <>
        <BackLink to={SALES_ROUTES.list}>Ventas</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    );
  }
  if (isPending) return <Spinner />;
  return <SaleView key={sale.id} sale={sale} />;
}

type DialogId =
  | "payment"
  | "refund"
  | "return"
  | "edit"
  | "cancel"
  | "commission"
  | "undo-commission"
  | "due-date";

const INSTALLMENT_TONES: Record<
  InstallmentStatus,
  "success" | "warning" | "danger" | "neutral" | "info"
> = {
  PAID: "success",
  PARTIAL: "info",
  PENDING: "neutral",
  OVERDUE: "danger",
  CANCELLED: "neutral",
};

const percentText = (value: number) => `${value.toLocaleString("es-BO")} %`;

function SaleView({ sale }: { sale: SaleDetail }) {
  const { can } = useAuth();
  const access = useSalesAccess();
  const toast = useToast();
  const state = useLocation().state as SaleCreatedState | null;
  const cancel = useCancelSale();
  const voidPayment = useVoidPayment();
  const commissionPayment = useCommissionPayment();
  const [dialog, setDialog] = useState<DialogId | null>(null);
  const [voiding, setVoiding] = useState<SalePayment | null>(null);

  const active = sale.status === "CONFIRMED";
  const { amounts, commission } = sale;
  const canIssueCertificate =
    active && can(PERMISSIONS.ANIMALS_ISSUE_CERTIFICATE);
  const canSeeAnimals = can(PERMISSIONS.ANIMALS_READ);
  const activePayments = sale.payments.filter((p) => !p.voidedAt).length;
  const activeLines = sale.lines.filter((l) => l.isActive).length;
  const showLineCommission =
    access.seeCommissions && sale.lines.some((l) => l.commission);
  /** Montos de la venta, en su moneda. */
  const money = (amount: number) => formatMoney(amount, sale.currency);

  // Lo que impide anular la venta (la API respondería 409).
  const blockers = [
    activePayments > 0 &&
      `anule ${activePayments === 1 ? "el pago registrado" : `los ${activePayments} pagos registrados`}`,
    commission?.paidOn && "quite el pago de la comisión",
  ].filter(Boolean);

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
              {access.seePrices && (
                <StatementButton
                  load={() => salesApi.statement(sale.id)}
                  fileName={`estado-de-cuenta-venta-${sale.number}.pdf`}
                />
              )}
              {access.manage && sale.canModify && (
                <Button
                  variant="secondary"
                  icon="edit"
                  onClick={() => setDialog("edit")}
                >
                  Editar
                </Button>
              )}
              {access.cancel && sale.canModify && (
                <Button
                  variant="secondary"
                  icon="undo"
                  onClick={() => {
                    cancel.reset();
                    setDialog("cancel");
                  }}
                >
                  Anular venta
                </Button>
              )}
              {access.returns && sale.returnTerms?.open && activeLines > 0 && (
                <Button
                  variant="secondary"
                  icon="undo"
                  onClick={() => setDialog("return")}
                >
                  Devolver animales
                </Button>
              )}
              {access.collect && !!amounts && amounts.balance < 0 && (
                <Button icon="dollar" onClick={() => setDialog("refund")}>
                  Devolver dinero
                </Button>
              )}
              {access.collect && !!amounts && amounts.balance > 0 && (
                <Button icon="plus" onClick={() => setDialog("payment")}>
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
            <strong>Venta guardada.</strong> Puede abrir{" "}
            {activePayments > 0 && access.seePrices && "el recibo del pago y "}
            el certificado de cada animal desde esta ficha.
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
            {sale.cancelledAt && ` el ${formatDateTime(sale.cancelledAt)}`}.
            Motivo: {sale.cancelReason ?? "—"}
          </Alert>
        )}

        <section className="card">
          <div className="card__body">
            <dl className="data-list">
              <DataItem
                label="Cliente"
                value={
                  <Link to={SALES_ROUTES.customerDetail(sale.customer.id)}>
                    {sale.customer.name}
                  </Link>
                }
              />
              <DataItem
                label="Vendedor"
                value={sale.seller?.name ?? "Sin vendedor"}
              />
              <DataItem
                label="Moneda"
                value={
                  <>
                    {CURRENCY_LABELS[sale.currency]}
                    {sale.exchangeRate !== null && (
                      <span className="muted small">
                        {" "}
                        ·{" "}
                        {sale.credit ? "cambio del contrato" : "cambio del día"}
                        : {formatRate(sale.exchangeRate)}
                      </span>
                    )}
                  </>
                }
              />
              <DataItem
                label="Condición"
                value={
                  sale.credit ? (
                    <>
                      A crédito
                      <span className="muted small">
                        {" · "}
                        {[
                          sale.credit.interestPercent
                            ? `interés ${percentText(sale.credit.interestPercent)}`
                            : "sin interés",
                          sale.credit.lateFeePercent
                            ? `recargo por mora ${percentText(sale.credit.lateFeePercent)}`
                            : "sin recargo por mora",
                        ].join(" · ")}
                      </span>
                    </>
                  ) : (
                    <>
                      {sale.dueOn
                        ? `Fecha prevista de pago: ${formatDate(sale.dueOn)}`
                        : (sale.amounts?.balance ?? 0) > 0
                          ? "Sin fecha prevista de pago"
                          : "Al contado"}
                      {active &&
                        access.collect &&
                        (sale.amounts?.balance ?? 0) > 0 && (
                          <>
                            {" "}
                            <button
                              type="button"
                              className="link-btn small"
                              onClick={() => setDialog("due-date")}
                            >
                              {sale.dueOn ? "Cambiar" : "Indicar fecha"}
                            </button>
                          </>
                        )}
                    </>
                  )
                }
              />
              <DataItem
                label="Devolución"
                value={
                  sale.returnTerms ? (
                    <>
                      {sale.returnTerms.days}{" "}
                      {sale.returnTerms.days === 1 ? "día" : "días"}, hasta el{" "}
                      {formatDate(sale.returnTerms.deadline)}
                      <span className="muted small">
                        {" · "}multa{" "}
                        {percentText(sale.returnTerms.penaltyPercent)}
                        {!sale.returnTerms.open && " · plazo vencido"}
                      </span>
                    </>
                  ) : (
                    "No admite devoluciones"
                  )
                }
              />
              <DataItem label="Notas" value={sale.notes} />
            </dl>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <h2>
              Animales ({activeLines}
              {activeLines !== sale.lines.length && ` de ${sale.lines.length}`})
            </h2>
          </header>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Animal</th>
                  <th>Especie y sexo</th>
                  {access.seePrices && <th className="num">Precio</th>}
                  {showLineCommission && <th className="num">Comisión</th>}
                  {canIssueCertificate && (
                    <th className="table__actions" aria-label="Certificado" />
                  )}
                </tr>
              </thead>
              <tbody>
                {sale.lines.map(
                  ({
                    id,
                    animal,
                    price,
                    isActive,
                    commission: lineCommission,
                  }) => (
                    <tr
                      key={id}
                      className={isActive ? undefined : "sale-line--returned"}
                    >
                      <td>
                        {canSeeAnimals ? (
                          <Link
                            to={ANIMALS_ROUTES.detail(animal.id)}
                            className="table__primary"
                          >
                            {animalLabel(animal)}
                          </Link>
                        ) : (
                          <strong>{animalLabel(animal)}</strong>
                        )}
                      </td>
                      <td>
                        {SPECIES_LABELS[animal.species]} ·{" "}
                        {SEX_LABELS[animal.sex]}
                        {!isActive && (
                          <>
                            {" "}
                            <Badge tone="neutral">Devuelto</Badge>
                          </>
                        )}
                      </td>
                      {access.seePrices && (
                        <td className="num nowrap">
                          {price === undefined ? "—" : money(price)}
                        </td>
                      )}
                      {showLineCommission && (
                        <td className="num nowrap">
                          {lineCommission ? (
                            <>
                              {formatBs(lineCommission.amount)}
                              <span className="money-secondary">
                                {commissionText(lineCommission)}
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                      {canIssueCertificate && isActive && (
                        <td className="table__actions">
                          <IssueCertificateButton animal={animal} />
                        </td>
                      )}
                      {canIssueCertificate && !isActive && <td />}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          {amounts && (
            <div className="card__body">
              <div className="sale-totals">
                {amounts.subtotal !== amounts.total && (
                  <div>
                    <span>Subtotal</span>
                    <span>{money(amounts.subtotal)}</span>
                  </div>
                )}
                {amounts.discount > 0 && (
                  <div>
                    <span>Descuento</span>
                    <span>{money(-amounts.discount)}</span>
                  </div>
                )}
                {amounts.returned > 0 && (
                  <div>
                    <span>Animales devueltos</span>
                    <span>{money(-amounts.returned)}</span>
                  </div>
                )}
                {amounts.charges > 0 && (
                  <div>
                    <span>Multas y daños por devolución</span>
                    <span>{money(amounts.charges)}</span>
                  </div>
                )}
                {amounts.interest > 0 && (
                  <div>
                    <span>Interés del plan de pagos</span>
                    <span>{money(amounts.interest)}</span>
                  </div>
                )}
                {amounts.lateFees > 0 && (
                  <div>
                    <span>Recargos por mora</span>
                    <span>{money(amounts.lateFees)}</span>
                  </div>
                )}
                <div className="sale-totals__total">
                  <span>Total</span>
                  <span>{money(amounts.total)}</span>
                </div>
                {sale.currency !== "BOB" && (
                  <div className="muted small">
                    <span>
                      En Bs
                      {sale.exchangeRate !== null &&
                        ` (a ${formatRate(sale.exchangeRate)})`}
                    </span>
                    <span>{formatBs(amounts.totalBs)}</span>
                  </div>
                )}
                {active && (
                  <>
                    <div>
                      <span>Pagado</span>
                      <span>{money(amounts.paid)}</span>
                    </div>
                    {amounts.discounts > 0 && (
                      <div>
                        <span>Descuentos en los pagos</span>
                        <span>{money(-amounts.discounts)}</span>
                      </div>
                    )}
                    <div>
                      <span>
                        {amounts.balance < 0
                          ? "Saldo a favor del cliente"
                          : "Saldo"}
                      </span>
                      <strong>{money(Math.abs(amounts.balance))}</strong>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {sale.installments.length > 0 && (
          <section className="card">
            <header className="card__header">
              <h2>Plan de pagos</h2>
            </header>
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Cuota</th>
                    <th>Vence</th>
                    <th>Estado</th>
                    {access.seePrices && <th className="num">Monto</th>}
                    {access.seePrices && <th className="num">Pendiente</th>}
                  </tr>
                </thead>
                <tbody>
                  {sale.installments.map((i) => (
                    <tr
                      key={i.id}
                      className={
                        i.status === "CANCELLED"
                          ? "sale-line--returned"
                          : undefined
                      }
                    >
                      <td>
                        {i.number === 0 ? "Pago inicial" : `Cuota ${i.number}`}
                      </td>
                      <td className="nowrap">{formatDate(i.dueOn)}</td>
                      <td>
                        <Badge tone={INSTALLMENT_TONES[i.status]}>
                          {INSTALLMENT_STATUS_LABELS[i.status]}
                        </Badge>
                      </td>
                      {access.seePrices && (
                        <td className="num nowrap">
                          {i.amount === undefined ? "—" : money(i.amount)}
                          {!!i.lateFee && (
                            <span className="money-secondary">
                              + {money(i.lateFee)} de recargo
                            </span>
                          )}
                        </td>
                      )}
                      {access.seePrices && (
                        <td className="num nowrap">
                          {i.pending === undefined ? "—" : money(i.pending)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sale.returns.length > 0 && (
          <section className="card">
            <header className="card__header">
              <h2>Devoluciones</h2>
            </header>
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Animales</th>
                    <th>Justificación</th>
                    {access.seePrices && <th className="num">Descontado</th>}
                    {access.seePrices && <th className="num">Multa y daños</th>}
                  </tr>
                </thead>
                <tbody>
                  {sale.returns.map((r) => (
                    <tr key={r.id}>
                      <td className="nowrap">{formatDate(r.returnedOn)}</td>
                      <td>{r.animals.map(animalLabel).join(", ")}</td>
                      <td>
                        {r.reason}
                        {r.damagesDetail && (
                          <div className="muted small">
                            Daños: {r.damagesDetail}
                          </div>
                        )}
                      </td>
                      {access.seePrices && (
                        <td className="num nowrap">
                          {r.creditAmount === undefined
                            ? "—"
                            : money(-r.creditAmount)}
                        </td>
                      )}
                      {access.seePrices && (
                        <td className="num nowrap">
                          {r.penaltyAmount === undefined
                            ? "—"
                            : money(r.penaltyAmount + (r.damagesAmount ?? 0))}
                          <span className="money-secondary">
                            multa {percentText(r.penaltyPercent)}
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="card">
          <header className="card__header">
            <h2>Pagos</h2>
          </header>
          {sale.payments.length === 0 ? (
            <div className="card__body muted">
              Todavía no hay pagos registrados.
            </div>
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
                        <span className={p.voidedAt ? "is-voided" : undefined}>
                          N.º {p.receiptNumber}
                        </span>
                        {p.kind === "REFUND" && (
                          <div className="small">
                            <Badge tone="info">Devolución de dinero</Badge>
                          </div>
                        )}
                        {p.voidedAt && (
                          <div className="small">
                            <Badge tone="neutral">Anulado</Badge> {p.voidReason}
                          </div>
                        )}
                      </td>
                      <td className={`nowrap${p.voidedAt ? " is-voided" : ""}`}>
                        {formatDate(p.paidOn)}
                      </td>
                      <td>
                        <span className={p.voidedAt ? "is-voided" : undefined}>
                          {p.goods ? "En especie" : PAYMENT_METHOD_LABELS[p.method]}
                        </span>
                        {p.goods && (
                          <ul
                            className={`pay-goods__list small${p.voidedAt ? " is-voided" : ""}`}
                          >
                            {p.goods.map((g, i) => (
                              <li key={i}>
                                {formatPurchase(
                                  g.purchaseQuantity,
                                  g.purchaseUnit,
                                  g.kgPerUnit,
                                )}{" "}
                                de {g.name}
                                {g.value !== undefined &&
                                  ` · ${formatMoney(g.value, p.currency)}`}
                              </li>
                            ))}
                          </ul>
                        )}
                        {(p.reference || p.notes) && (
                          <div className="muted small">
                            {[p.reference, p.notes].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </td>
                      {access.seePrices && (
                        <td
                          className={`num nowrap${p.voidedAt ? " is-voided" : ""}`}
                        >
                          {p.amount === undefined
                            ? "—"
                            : formatMoney(
                                p.kind === "REFUND" ? -p.amount : p.amount,
                                p.currency,
                              )}
                          {/* En otra moneda: cuánto descontó del saldo y a qué cambio. */}
                          {p.exchangeRate !== null &&
                            p.appliedAmount !== undefined && (
                              <span className="money-secondary">
                                ({money(p.appliedAmount)} a{" "}
                                {formatRate(p.exchangeRate)})
                              </span>
                            )}
                          {!!p.discount && (
                            <span className="money-secondary">
                              + {money(p.discount)} de descuento
                            </span>
                          )}
                        </td>
                      )}
                      <td className="table__actions">
                        <span className="row">
                          <ProofButton saleId={sale.id} payment={p} />
                          {access.seePrices && (
                            <ReceiptButton saleId={sale.id} payment={p} />
                          )}
                          {active &&
                            access.collect &&
                            !p.voidedAt &&
                            p.canVoid && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  voidPayment.reset();
                                  setVoiding(p);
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
                      commissionPayment.reset();
                      setDialog("undo-commission");
                    }}
                  >
                    Quitar pago
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="check"
                    onClick={() => setDialog("commission")}
                  >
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
                      {commission.type && commission.value !== null ? (
                        <span className="muted small">
                          {" "}
                          (
                          {commissionText({
                            type: commission.type,
                            value: commission.value,
                          })}
                          )
                        </span>
                      ) : (
                        sale.lines.length > 1 && (
                          <span className="muted small">
                            {" "}
                            (distinta por animal)
                          </span>
                        )
                      )}
                    </>
                  }
                />
                <DataItem
                  label="Estado"
                  value={
                    commission.paidOn ? (
                      <Badge tone="success">
                        Pagada el {formatDate(commission.paidOn)}
                      </Badge>
                    ) : active ? (
                      <Badge tone="warning">Por pagar</Badge>
                    ) : (
                      "Sin efecto (venta anulada)"
                    )
                  }
                />
              </dl>
            </div>
          </section>
        )}
      </div>

      <PaymentDialog
        open={dialog === "payment"}
        sale={sale}
        onClose={() => setDialog(null)}
      />
      <RefundDialog
        open={dialog === "refund"}
        sale={sale}
        onClose={() => setDialog(null)}
      />
      <ReturnDialog
        open={dialog === "return"}
        sale={sale}
        onClose={() => setDialog(null)}
      />
      <EditSaleDialog
        open={dialog === "edit"}
        sale={sale}
        onClose={() => setDialog(null)}
      />
      <DueDateDialog
        open={dialog === "due-date"}
        sale={sale}
        onClose={() => setDialog(null)}
      />
      <PayCommissionDialog
        sale={dialog === "commission" ? sale : null}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "undo-commission"}
        title="Quitar el pago de la comisión"
        message="La comisión volverá a figurar como «por pagar». Úselo solo si se marcó por error."
        confirmLabel="Quitar pago"
        loading={commissionPayment.isPending}
        error={
          commissionPayment.isError
            ? getErrorMessage(commissionPayment.error)
            : null
        }
        onClose={() => setDialog(null)}
        onConfirm={() =>
          commissionPayment.mutate(
            { id: sale.id, paidOn: null },
            { onSuccess: () => setDialog(null) },
          )
        }
      />
      {blockers.length > 0 || sale.returns.length > 0 ? (
        <ConfirmDialog
          open={dialog === "cancel"}
          title="Todavía no se puede anular"
          message={
            sale.returns.length > 0
              ? "Una venta con devoluciones no se puede anular."
              : `Para anular la venta, primero ${blockers.join(" y ")}.`
          }
          confirmLabel="Entendido"
          tone="primary"
          onClose={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      ) : (
        <ReasonDialog
          open={dialog === "cancel"}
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
                  toast.show(
                    "Venta anulada: los animales volvieron al inventario",
                  );
                  setDialog(null);
                },
              },
            )
          }
        />
      )}
      <ReasonDialog
        open={!!voiding}
        title={`Anular el recibo N.º ${voiding?.receiptNumber ?? ""}`}
        message={
          voiding?.kind === "REFUND"
            ? "El monto vuelve a quedar a favor del cliente. El recibo queda en la lista como anulado."
            : "El monto vuelve al saldo de la venta. El recibo queda en la lista como anulado."
        }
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
                toast.show("Pago anulado");
                setVoiding(null);
              },
            },
          )
        }
      />
    </div>
  );
}
