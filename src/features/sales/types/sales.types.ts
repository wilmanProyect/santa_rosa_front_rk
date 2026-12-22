import type {
  AgeClassification,
  GeneticCategory,
  GrowthProfile,
  PrimaryPhoto,
  Sex,
  Species,
} from '@/features/animals'
import type { EntityRef, PaginationParams } from '@/shared/types/api.types'

/*
 * Montos opcionales: sin `animals:read-price` la API no envía `amounts`, `price`, `listPrice`
 * ni `amount`. Se oculta el dato; nunca se muestra 0.
 */

// ---------- Valores fijos ----------
export type CustomerType = 'PERSON' | 'FARM'
export type CustomerDocumentType = 'CI' | 'NIT' | 'OTHER'
export type CommissionType = 'PERCENT' | 'FIXED'
export type SaleChannel = 'DIRECT' | 'FAIR' | 'AUCTION'
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QR' | 'CHECK' | 'OTHER'
export type CollectionStatus = 'PENDING' | 'PARTIAL' | 'PAID'
export type SaleStatus = 'CONFIRMED' | 'CANCELLED'
export type ReservationStatus = 'ACTIVE' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED'
export type OfferCloseReason = 'WITHDRAWN' | 'SOLD' | 'EXITED'
/** Bolivianos o dólares. Sin moneda, la API asume Bs. */
export type Currency = 'BOB' | 'USD'

export const CURRENCY_LABELS: Record<Currency, string> = { BOB: 'Bolivianos (Bs)', USD: 'Dólares (USD)' }
export const CURRENCY_SYMBOLS: Record<Currency, string> = { BOB: 'Bs', USD: 'USD' }
export const CURRENCIES: Currency[] = ['BOB', 'USD']
export interface CurrencyInput {
  currency: Currency
}

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = { PERSON: 'Persona', FARM: 'Cabaña o empresa' }
export const DOCUMENT_TYPE_LABELS: Record<CustomerDocumentType, string> = { CI: 'CI', NIT: 'NIT', OTHER: 'Otro' }
export const COMMISSION_TYPE_LABELS: Record<CommissionType, string> = {
  PERCENT: 'Porcentaje de la venta',
  FIXED: 'Monto fijo por venta',
}
export const SALE_CHANNEL_LABELS: Record<SaleChannel, string> = {
  DIRECT: 'Venta directa',
  FAIR: 'Feria',
  AUCTION: 'Remate',
}
export const COLLECTION_STATUS_LABELS: Record<CollectionStatus, string> = {
  PENDING: 'Por cobrar',
  PARTIAL: 'Pago parcial',
  PAID: 'Pagada',
}
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia bancaria',
  QR: 'Pago por QR',
  CHECK: 'Cheque',
  OTHER: 'Otro',
}
export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  ACTIVE: 'Activa',
  FULFILLED: 'Vendido',
  CANCELLED: 'Cancelada',
  EXPIRED: 'Vencida',
}

/** Máximo de animales por venta y por puesta en oferta. */
export const MAX_SALE_ANIMALS = 200

// ---------- Clientes y vendedores ----------
export interface SaleAnimalRef {
  id: string
  earTag: string | null
  name: string | null
  species: Species
  sex: Sex
}

export interface Customer {
  id: string
  type: CustomerType
  name: string
  documentType: CustomerDocumentType | null
  documentNumber: string | null
  contactName: string | null
  phone: string | null
  email: string | null
  locality: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** `sales`: cantidad de ventas vigentes. */
export type CustomerListItem = Customer & { sales: number }

export interface CustomerDetail extends Customer {
  /** `total` y `balance` en Bs (cada venta con su tipo de cambio); `balances`: lo que debe en cada moneda. */
  summary: {
    sales: number
    animals: number
    total?: number
    balance?: number
    balances?: Record<Currency, number>
  }
  purchases: Sale[]
}

export interface CustomerFilters extends PaginationParams {
  search?: string
  type?: CustomerType
}

/** Cuerpo de POST y PATCH /customers; `null` borra un dato opcional. */
export interface CustomerInput {
  type: CustomerType
  name: string
  documentType: CustomerDocumentType | null
  documentNumber: string | null
  contactName: string | null
  phone: string | null
  email: string | null
  locality: string | null
  notes: string | null
}

export interface Seller {
  id: string
  name: string
  phone: string | null
  isActive: boolean
  /** Solo con `sales:commissions`. */
  commissionType?: CommissionType
  commissionValue?: number
}

export interface SellerInput {
  name: string
  phone: string | null
  commissionType: CommissionType
  commissionValue: number
}

// ---------- Oferta y reservas ----------
type AnimalNameRef = Pick<SaleAnimalRef, 'id' | 'earTag' | 'name'>

export interface SaleOffer {
  id: string
  currency: Currency
  /** En `currency`. */
  listPrice?: number
  /** Equivalente en Bs con el último tipo de cambio (referencia); null: en USD y sin ninguno. */
  listPriceBs?: number | null
  notes: string | null
  offeredOn: string
  closedOn: string | null
  closeReason: OfferCloseReason | null
  animal: SaleAnimalRef & {
    birthDate: string | null
    breed: string
    geneticCategory: GeneticCategory | null
    geneticCategoryConfirmed: boolean
    absidRegistry: string | null
  }
  dam: AnimalNameRef | null
  sire: AnimalNameRef | null
  reservation: { id: string; customer: EntityRef; expiresOn: string } | null
  age: AgeClassification | null
  lastWeight: { weighedAt: string; weightKg: number; isEstimated: boolean } | null
  adjustedWeights: Pick<GrowthProfile, 'weaning' | 'sixMonths' | 'yearling'>
  photo: PrimaryPhoto | null
}

export interface OfferFilters extends PaginationParams {
  search?: string
  species?: Species
  sex?: Sex
  reserved?: boolean
}

export interface OfferItemInput {
  animalId: string
  currency: Currency
  listPrice?: number
  notes?: string
}

export interface CatalogParams {
  title?: string
  species?: Species
  sex?: Sex
  prices: boolean
  includeReserved: boolean
}

export interface Reservation {
  id: string
  animal: SaleAnimalRef
  customer: EntityRef
  reservedOn: string
  expiresOn: string
  status: ReservationStatus
  saleId: string | null
  notes: string | null
  cancelReason: string | null
}

export interface ReservationFilters extends PaginationParams {
  status?: ReservationStatus
  customerId?: string
  animalId?: string
}

export interface CreateReservationInput {
  animalId: string
  customerId: string
  expiresOn: string
  notes?: string
}

// ---------- Ventas ----------
export interface SaleAmounts {
  subtotal: number
  discount: number
  total: number
  paid: number
  balance: number
  /** El total en Bs, con el tipo de cambio de la fecha de la venta. */
  totalBs: number
}

export interface Sale {
  id: string
  number: number
  status: SaleStatus
  channel: SaleChannel
  eventName: string | null
  customer: EntityRef
  seller: EntityRef | null
  soldOn: string
  /** Fecha límite de pago; null: sin plazo. */
  dueOn: string | null
  notes: string | null
  animals: number
  /** null: anulada. */
  collectionStatus: CollectionStatus | null
  overdue: boolean
  /** Moneda de los precios, el descuento y `amounts` (salvo `totalBs`). */
  currency: Currency
  /** Bs por dólar en la fecha de la venta; null: no hizo falta. */
  exchangeRate: number | null
  amounts?: SaleAmounts
  /** Ausente: sin permiso. null: venta sin vendedor. `amount`: siempre en Bs. */
  commission?: { type: CommissionType; value: number; amount: number; paidOn: string | null } | null
  cancelledAt: string | null
  cancelReason: string | null
  createdAt: string
  createdBy: string | null
}

export interface SalePayment {
  id: string
  receiptNumber: number
  paidOn: string
  /** La del pago: puede no ser la de la venta. */
  currency: Currency
  /** Lo que se entregó, en `currency`. */
  amount?: number
  /** null: se pagó en la moneda de la venta. */
  exchangeRate: number | null
  /** Lo que descontó del saldo, en la moneda de la venta. */
  appliedAmount?: number
  method: PaymentMethod
  reference: string | null
  notes: string | null
  voidedAt: string | null
  voidReason: string | null
  createdAt: string
}

export interface SaleDetail extends Sale {
  lines: { id: string; animal: SaleAnimalRef; price?: number }[]
  /** Incluye los anulados. */
  payments: SalePayment[]
}

export interface SaleFilters extends PaginationParams {
  search?: string
  status?: SaleStatus
  channel?: SaleChannel
  customerId?: string
  sellerId?: string
  collectionStatus?: CollectionStatus
  overdue?: boolean
  from?: string
  to?: string
}

export interface PaymentInput {
  amount: number
  /** Por defecto, la de la venta. */
  currency: Currency
  method: PaymentMethod
  paidOn?: string
  reference?: string
  notes?: string
}

export interface CreateSaleInput {
  channel: SaleChannel
  /** Obligatorio en feria y remate; en venta directa no se envía. */
  eventName?: string
  customerId: string
  sellerId?: string
  soldOn: string
  dueOn?: string
  currency: Currency
  lines: { animalId: string; price: number }[]
  discount?: number
  notes?: string
  payment?: PaymentInput
}

/** `warnings`: avisos que no impidieron guardar (p. ej. período de retiro). */
export interface CreateSaleResult {
  sale: SaleDetail
  warnings: string[]
}

export interface UpdateSaleInput {
  dueOn: string | null
  notes: string | null
}

// ---------- Reportes ----------
export interface SalesPeriod {
  from?: string
  to?: string
}

export interface SalesGroup {
  sales: number
  animals: number
  amount: number
  averagePrice: number
}

export interface SalesReport {
  totals: SalesGroup & { collected: number; outstanding: number }
  /** `month`: "2026-12". Solo los meses con ventas. */
  byMonth: (SalesGroup & { month: string })[]
  byChannel: (SalesGroup & { channel: SaleChannel })[]
  byEvent: (SalesGroup & { channel: SaleChannel; eventName: string })[]
  byCustomer: (SalesGroup & { customer: EntityRef })[]
  bySpecies: (SalesGroup & { species: Species })[]
  byGeneticCategory: (SalesGroup & { geneticCategory: GeneticCategory | null })[]
}

export interface SalesReportFilters extends SalesPeriod {
  species?: Species
}

export interface CommissionsReport {
  totals: { pending: number; paid: number }
  sellers: { seller: EntityRef; sales: number; pending: number; paid: number }[]
  sales: Sale[]
}

export interface CommissionFilters extends SalesPeriod {
  sellerId?: string
  /** false: por pagar. */
  paid?: boolean
}

/** Situación comercial vigente de un animal. */
export interface AnimalCommercial {
  offer: {
    id: string
    offeredOn: string
    notes: string | null
    currency: Currency
    listPrice?: number
    listPriceBs?: number | null
  } | null
  reservation: Reservation | null
  sale: Sale | null
}

// ---------- Tipo de cambio ----------
/** Bolivianos por 1 dólar, uno por día. */
export interface ExchangeRate {
  date: string
  rate: number
  updatedAt: string
  updatedBy: EntityRef | null
}

export interface CurrentExchangeRate {
  /** Hoy, según la API (hora de Bolivia). */
  date: string
  /** null: falta registrar el de hoy. */
  today: ExchangeRate | null
  latest: ExchangeRate | null
}

export interface ExchangeRateFilters extends PaginationParams {
  from?: string
  to?: string
}
