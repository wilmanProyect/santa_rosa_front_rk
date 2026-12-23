import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { StatTiles } from "@/features/indicators";
import { getErrorMessage } from "@/shared/api/api-error";
import { formatBs } from "@/shared/lib/format";
import {
  Alert,
  BackLink,
  Button,
  ConfirmDialog,
  DataItem,
  PageHeader,
  Spinner,
  useToast,
} from "@/shared/ui";
import { customersApi } from "../api/sales.api";
import { CustomerFormDialog } from "../components/CustomerFormDialog";
import { StatementButton } from "../components/SaleDialogs";
import { SalesTable } from "../components/SalesTable";
import { useCustomer, useDeleteCustomer } from "../hooks/useSales";
import { useSalesAccess } from "../lib/permissions";
import { SALES_ROUTES, type NewSalePreset } from "../routes";
import {
  CUSTOMER_TYPE_LABELS,
  DOCUMENT_TYPE_LABELS,
} from "../types/sales.types";
import { formatMoney } from "../lib/sale-money";
import { CURRENCIES } from "../types/sales.types";
import "./sales.css";

/** Ficha del cliente: datos, resumen y sus compras. */
export function CustomerDetailPage() {
  const { customerId } = useParams();
  const access = useSalesAccess();
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteCustomer();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const { data: customer, isPending, isError, error } = useCustomer(customerId);

  if (isError) {
    return (
      <>
        <BackLink to={SALES_ROUTES.customers}>Clientes</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    );
  }
  if (isPending) return <Spinner />;
  const { summary } = customer;
  // Se muestra lo que debe en cada moneda; "Debe en Bs: 0" solo si no debe nada.
  const owesAnything =
    !!summary.balances && Object.values(summary.balances).some((v) => v > 0);

  return (
    <div className="sales">
      <PageHeader
        eyebrow={<BackLink to={SALES_ROUTES.customers}>Clientes</BackLink>}
        title={customer.name}
        description={CUSTOMER_TYPE_LABELS[customer.type]}
        actions={
          <>
            {access.seePrices && summary.sales > 0 && (
              <StatementButton
                load={() => customersApi.statement(customer.id)}
                fileName="estado-de-cuenta.pdf"
              />
            )}
            {access.customers && (
              <>
                <Button
                  variant="secondary"
                  icon="edit"
                  onClick={() => setDialog("edit")}
                >
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  icon="trash"
                  aria-label="Eliminar cliente"
                  title="Eliminar cliente"
                  onClick={() => {
                    remove.reset();
                    setDialog("delete");
                  }}
                />
              </>
            )}
            {access.sell && (
              <Button
                icon="cart"
                onClick={() =>
                  navigate(SALES_ROUTES.create, {
                    state: {
                      customer: { id: customer.id, name: customer.name },
                    } satisfies NewSalePreset,
                  })
                }
              >
                Nueva venta
              </Button>
            )}
          </>
        }
      />
      <div className="stack">
        <StatTiles
          tiles={[
            { label: "Compras", value: String(summary.sales) },
            { label: "Animales", value: String(summary.animals) },
            ...(summary.total === undefined
              ? []
              : [
                  {
                    label: "Total comprado",
                    value: formatBs(summary.total),
                    detail: "En Bs, al cambio de cada venta",
                  },
                ]),
            // La deuda en dólares sigue en dólares: se muestra por moneda, sin sumarlas.
            ...(summary.balances
              ? CURRENCIES.filter(
                  (c) =>
                    summary.balances![c] > 0 || (c === "BOB" && !owesAnything),
                ).map((c) => ({
                  label: c === "BOB" ? "Debe en Bs" : "Debe en USD",
                  value: formatMoney(summary.balances![c], c),
                }))
              : summary.balance === undefined
                ? []
                : [{ label: "Debe", value: formatBs(summary.balance) }]),
          ]}
        />
        <section className="card">
          <header className="card__header">
            <h2>Datos</h2>
          </header>
          <div className="card__body">
            <dl className="data-list">
              <DataItem
                label={
                  customer.documentType
                    ? `Documento (${DOCUMENT_TYPE_LABELS[customer.documentType]})`
                    : "Documento"
                }
                value={customer.documentNumber}
              />
              <DataItem
                label="Persona de contacto"
                value={customer.contactName}
              />
              <DataItem
                label="Teléfono"
                value={
                  customer.phone && (
                    <a href={`tel:${customer.phone}`}>{customer.phone}</a>
                  )
                }
              />
              <DataItem
                label="Correo"
                value={
                  customer.email && (
                    <a href={`mailto:${customer.email}`}>{customer.email}</a>
                  )
                }
              />
              <DataItem label="Localidad" value={customer.locality} />
              <DataItem label="Notas" value={customer.notes} />
            </dl>
          </div>
        </section>
        <h2>Ventas</h2>
        <SalesTable
          sales={customer.purchases}
          hideCustomer
          empty="Este cliente todavía no tiene compras."
        />
      </div>

      <CustomerFormDialog
        open={dialog === "edit"}
        customer={customer}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        title="Eliminar cliente"
        message={
          <>
            Se eliminará a <strong>{customer.name}</strong>. No se puede
            eliminar un cliente con ventas o reservas.
          </>
        }
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          remove.mutate(customer.id, {
            onSuccess: () => {
              toast.show("Cliente eliminado");
              navigate(SALES_ROUTES.customers, { replace: true });
            },
          })
        }
      />
    </div>
  );
}
