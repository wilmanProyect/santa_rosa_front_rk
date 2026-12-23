import { http, httpFile } from "@/shared/api/http-client";
import type { Paginated } from "@/shared/types/api.types";
import type {
  AnimalCommercial,
  CatalogParams,
  CommissionFilters,
  CommissionsReport,
  CreateReservationInput,
  CreateSaleInput,
  CreateSaleResult,
  Customer,
  CustomerDetail,
  CustomerFilters,
  CustomerInput,
  CustomerListItem,
  ExchangeRate,
  ExchangeRateFilters,
  CurrentExchangeRate,
  Currency,
  OfferFilters,
  OfferItemInput,
  Commission,
  PaymentInput,
  PaymentProof,
  RefundInput,
  Reservation,
  ReturnInput,
  ReservationFilters,
  Sale,
  SaleDetail,
  SaleFilters,
  SaleOffer,
  SalesReport,
  SalesReportFilters,
  Seller,
  SellerInput,
  UpdateSaleInput,
  OfficialRateSync,
} from "../types/sales.types";

export const customersApi = {
  list: (filters: CustomerFilters, signal?: AbortSignal) =>
    http<Paginated<CustomerListItem>>("/customers", {
      query: { ...filters },
      signal,
    }),

  get: (id: string) => http<CustomerDetail>(`/customers/${id}`),

  /** Estado de cuenta del cliente, a hoy: sus ventas vigentes, saldos por moneda y el detalle de las que deben. */
  statement: (id: string) => httpFile(`/customers/${id}/statement.pdf`),

  create: (body: CustomerInput) =>
    http<Customer>("/customers", { method: "POST", body }),

  update: (id: string, body: CustomerInput) =>
    http<Customer>(`/customers/${id}`, { method: "PATCH", body }),

  /** 409 si tiene ventas (también anuladas) o reservas. */
  remove: (id: string) => http<void>(`/customers/${id}`, { method: "DELETE" }),
};

export const sellersApi = {
  list: (isActive?: boolean) =>
    http<Seller[]>("/sellers", { query: { isActive } }),

  create: (body: SellerInput) =>
    http<Seller>("/sellers", { method: "POST", body }),

  update: (id: string, body: Partial<SellerInput> & { isActive?: boolean }) =>
    http<Seller>(`/sellers/${id}`, { method: "PATCH", body }),

  /** 409 si tiene ventas: se desactiva. */
  remove: (id: string) => http<void>(`/sellers/${id}`, { method: "DELETE" }),
};

export const offersApi = {
  list: (filters: OfferFilters, signal?: AbortSignal) =>
    http<Paginated<SaleOffer>>("/sale-offers", {
      query: { ...filters },
      signal,
    }),

  /** Entran todos o ninguno. */
  /** `commission`: la del lote (la de cada animal gana). Fijar comisiones exige `sales:commissions`. */
  create: (items: OfferItemInput[], commission?: Commission) =>
    http<SaleOffer[]>("/sale-offers", {
      method: "POST",
      body: { items, commission },
    }),

  /** Al cambiar la moneda hay que enviar también el precio. `commission: null` la quita. */
  update: (
    id: string,
    body: {
      currency: Currency;
      listPrice: number;
      notes: string | null;
      commission?: Commission | null;
    },
  ) => http<SaleOffer>(`/sale-offers/${id}`, { method: "PATCH", body }),

  /** No cancela la reserva del animal. */
  withdraw: (id: string) =>
    http<SaleOffer>(`/sale-offers/${id}/withdraw`, { method: "POST" }),

  catalog: (params: CatalogParams) =>
    httpFile("/sale-offers/catalog.pdf", { query: { ...params } }),
};

export const exchangeRatesApi = {
  current: () => http<CurrentExchangeRate>("/exchange-rates/current"),

  list: (filters: ExchangeRateFilters, signal?: AbortSignal) =>
    http<Paginated<ExchangeRate>>("/exchange-rates", {
      query: { ...filters },
      signal,
    }),

  /** Registra o corrige el de esa fecha. No cambia las ventas ya registradas. */
  set: (date: string, rate: number) =>
    http<ExchangeRate>(`/exchange-rates/${date}`, {
      method: "PUT",
      body: { rate },
    }),

  remove: (date: string) =>
    http<void>(`/exchange-rates/${date}`, { method: "DELETE" }),

  /** Trae el tipo de cambio oficial del BCB; no pisa lo registrado a mano. */
  syncOfficial: () =>
    http<OfficialRateSync>("/exchange-rates/sync", { method: "POST" }),
};

export const reservationsApi = {
  list: (filters: ReservationFilters, signal?: AbortSignal) =>
    http<Paginated<Reservation>>("/reservations", {
      query: { ...filters },
      signal,
    }),

  create: (body: CreateReservationInput) =>
    http<Reservation>("/reservations", { method: "POST", body }),

  update: (id: string, body: { expiresOn: string; notes: string | null }) =>
    http<Reservation>(`/reservations/${id}`, { method: "PATCH", body }),

  cancel: (id: string, reason: string) =>
    http<Reservation>(`/reservations/${id}/cancel`, {
      method: "POST",
      body: { reason },
    }),
};

export const salesApi = {
  list: (filters: SaleFilters, signal?: AbortSignal) =>
    http<Paginated<Sale>>("/sales", { query: { ...filters }, signal }),

  get: (id: string) => http<SaleDetail>(`/sales/${id}`),

  /** Los animales pasan a "Vendido" en la misma operación: se guarda todo o nada. */
  create: (body: CreateSaleInput) =>
    http<CreateSaleResult>("/sales", { method: "POST", body }),

  update: (id: string, body: UpdateSaleInput) =>
    http<SaleDetail>(`/sales/${id}`, { method: "PATCH", body }),

  /** Los animales vuelven al inventario. 409 con pagos vigentes o la comisión pagada. */
  cancel: (id: string, reason: string) =>
    http<SaleDetail>(`/sales/${id}/cancel`, {
      method: "POST",
      body: { reason },
    }),

  addPayment: (id: string, body: PaymentInput) =>
    http<SaleDetail>(`/sales/${id}/payments`, { method: "POST", body }),

  /** Dinero devuelto al cliente cuando el saldo es negativo. */
  addRefund: (id: string, body: RefundInput) =>
    http<SaleDetail>(`/sales/${id}/refunds`, { method: "POST", body }),

  /** Devolver animales dentro del plazo de la venta. */
  createReturn: (id: string, body: ReturnInput) =>
    http<SaleDetail>(`/sales/${id}/returns`, { method: "POST", body }),

  /** Sube el comprobante (PDF, JPG, PNG o WEBP, hasta 10 MB); su `id` va como `proofId` del pago. */
  uploadProof: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return http<PaymentProof>("/sales/payment-proofs", {
      method: "POST",
      body: form,
    });
  },

  proof: (id: string, paymentId: string) =>
    httpFile(`/sales/${id}/payments/${paymentId}/proof`),

  voidPayment: (id: string, paymentId: string, reason: string) =>
    http<SaleDetail>(`/sales/${id}/payments/${paymentId}/void`, {
      method: "POST",
      body: { reason },
    }),

  receipt: (id: string, paymentId: string) =>
    httpFile(`/sales/${id}/payments/${paymentId}/receipt.pdf`),

  /** Estado de cuenta de la venta, a hoy: movimientos con saldo y cuotas. No existe en las anuladas. */
  statement: (id: string) => httpFile(`/sales/${id}/statement.pdf`),

  payCommission: (id: string, paidOn: string) =>
    http<SaleDetail>(`/sales/${id}/commission-payment`, {
      method: "POST",
      body: { paidOn },
    }),

  undoCommission: (id: string) =>
    http<SaleDetail>(`/sales/${id}/commission-payment`, { method: "DELETE" }),

  commissions: (filters: CommissionFilters, signal?: AbortSignal) =>
    http<CommissionsReport>("/sales/commissions", {
      query: { ...filters },
      signal,
    }),

  report: (filters: SalesReportFilters, signal?: AbortSignal) =>
    http<SalesReport>("/sales/report", { query: { ...filters }, signal }),

  ofAnimal: (animalId: string) =>
    http<AnimalCommercial>(`/animals/${animalId}/commercial`),
};

/** Recorre todas las páginas de un listado (100 es el máximo por página). */
export async function fetchAll<T>(
  load: (page: number, limit: number) => Promise<Paginated<T>>,
): Promise<T[]> {
  const limit = 100;
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await load(page, limit);
    items.push(...result.items);
    if (items.length >= result.total || result.items.length < limit)
      return items;
  }
}
