import type { InventoryCategory, InventoryUnit, PaymentGoodInput, PurchaseUnit } from '@/features/inventory'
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
/** `IN_KIND`: en especie (productos, terrenos u otros bienes que entran al inventario). */
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QR' | 'CHECK' | 'OTHER' | 'IN_KIND'
export type CollectionStatus = 'PENDING' | 'PARTIAL' | 'PAID'
export type SaleStatus = 'CONFIRMED' | 'CANCELLED'
export type ReservationStatus = 'ACTIVE' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED'
export type OfferCloseReason = 'WITHDRAWN' | 'SOLD' | 'EXITED'
/** Bolivianos o dólares. Sin moneda, la API asume Bs. */
export type Currency = 'BOB' | 'USD'
/** PAYMENT: pago del cliente. REFUND: dinero devuelto al cliente. */
export type PaymentKind = 'PAYMENT' | 'REFUND'
export type InstallmentFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL'
export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CANCELLED'

/** Comisión de un animal: porcentaje de su precio o monto fijo en Bs por animal. */
export interface Commission {
  type: CommissionType
  value: number
}

export const CURRENCY_LABELS: Record<Currency, string> = { BOB: 'Bolivianos (Bs)', USD: 'Dólares (USD)' }
export const CURRENCY_SYMBOLS: Record<Currency, string> = { BOB: 'Bs', USD: 'USD' }
export const CURRENCIES: Currency[] = ['BOB', 'USD']
export interface CurrencyInput {
  currency: Currency
}

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = { PERSON: 'Persona', FARM: 'Cabaña o empresa' }
export const DOCUMENT_TYPE_LABELS: Record<CustomerDocumentType, string> = { CI: 'CI', NIT: 'NIT', OTHER: 'Otro' }
export const COMMISSION_TYPE_LABELS: Record<CommissionType, string> = {
  PERCENT: 'Porcentaje del precio',
  FIXED: 'Monto fijo por animal',
}
export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = { PAYMENT: 'Pago', REFUND: 'Devolución de dinero' }
export const INSTALLMENT_FREQUENCY_LABELS: Record<InstallmentFrequency, string> = {
  WEEKLY: 'Semanal',
  BIWEEKLY: 'Quincenal',
  MONTHLY: 'Mensual',
  QUARTERLY: 'Trimestral',
  SEMIANNUAL: 'Semestral',
}
export const INSTALLMENT_STATUS_LABELS: Record<InstallmentStatus, string> = {
  PENDING: 'Pendiente',
  PARTIAL: 'Pago parcial',
  PAID: 'Pagada',
  OVERDUE: 'Vencida',
  CANCELLED: 'Anulada por devolución',
}
/** Formas de pago que exigen comprobante. */
export const PROOF_REQUIRED_METHODS: PaymentMethod[] = ['QR', 'TRANSFER']
/** Tamaño máximo del comprobante (la API lo valida igual). */
export const PROOF_MAX_BYTES = 10 * 1024 * 1024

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
  IN_KIND: 'En especie (productos, terrenos u otros bienes)',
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
  /** Usuario con el que vende (nombre y teléfono son los suyos); null solo en vendedores antiguos. */
  user: { id: string; username: string; name: string } | null
}

/** El vendedor es un usuario del sistema: recibe el rol Vendedor. */
export interface SellerInput {
  userId: string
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
  /** Comisión del vendedor al venderlo; null: la del vendedor. Con `sales:commissions` + precios. */
  commission?: Commission | null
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
  /** La de este animal; gana sobre la del lote. */
  commission?: Commission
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
  /** Precio de los animales devueltos. */
  returned: number
  /** Multas y daños de las devoluciones. */
  charges: number
  /** Interés del plan de pagos. */
  interest: number
  /** Recargos por mora aplicados. */
  lateFees: number
  total: number
  /** Pagos menos devoluciones de dinero. */
  paid: number
  /** Descuentos hechos en los pagos. */
  discounts: number
  /** Negativo: saldo a favor del cliente. */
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
  /** Venta a crédito: vencimiento de la última cuota. Ventas anteriores: fecha límite de pago. */
  dueOn: string | null
  notes: string | null
  /** Sin los devueltos. */
  animals: number
  /** null: anulada. */
  collectionStatus: CollectionStatus | null
  /** Cuotas vencidas sin pagar. */
  overdue: boolean
  /** Moneda de los precios, el descuento y `amounts` (salvo `totalBs`). */
  currency: Currency
  /** Bs por dólar en la fecha de la venta (a crédito, el del contrato); null: no hizo falta. */
  exchangeRate: number | null
  /** Plan de pagos; null: al contado. */
  credit: { interestPercent: number | null; lateFeePercent: number | null } | null
  /** Plazo para devolver animales; null: no admite devoluciones. */
  returnTerms: { days: number; penaltyPercent: number; deadline: string; open: boolean } | null
  amounts?: SaleAmounts
  /** Ausente: sin permiso. null: venta sin vendedor. `amount`: siempre en Bs. */
  commission?: { type: CommissionType | null; value: number | null; amount: number; paidOn: string | null } | null
  /** El usuario la puede editar o anular (la registró hace menos de 20 minutos, o tiene `sales:override`). */
  canModify: boolean
  cancelledAt: string | null
  cancelReason: string | null
  createdAt: string
  createdBy: string | null
}

export interface SalePayment {
  id: string
  receiptNumber: number
  kind: PaymentKind
  paidOn: string
  /** La del pago: puede no ser la de la venta. */
  currency: Currency
  /** Lo que se entregó, en `currency`. */
  amount?: number
  /** null: se pagó en la moneda de la venta. */
  exchangeRate: number | null
  /** Lo que descontó del saldo, en la moneda de la venta. */
  appliedAmount?: number
  /** Descuento hecho en este pago, en la moneda de la venta. */
  discount?: number
  method: PaymentMethod
  reference: string | null
  notes: string | null
  proof: { fileName: string; mimeType: string; sizeBytes: number } | null
  /** Pago en especie: lo que entregó el cliente (entró al inventario; sale si se anula el pago). */
  goods: PaymentGood[] | null
  voidedAt: string | null
  voidReason: string | null
  createdAt: string
  /** El usuario lo puede anular ahora. */
  canVoid: boolean
}

export interface SaleInstallment {
  id: string
  /** 0: pago inicial. */
  number: number
  dueOn: string
  status: InstallmentStatus
  amount?: number
  lateFee?: number
  covered?: number
  pending?: number
}

export interface SaleReturn {
  id: string
  returnedOn: string
  reason: string
  penaltyPercent: number
  creditAmount?: number
  penaltyAmount?: number
  damagesAmount?: number
  damagesDetail: string | null
  animals: SaleAnimalRef[]
  createdAt: string
  createdBy: string | null
}

export interface SaleLine {
  id: string
  animal: SaleAnimalRef
  price?: number
  /** false: devuelto. */
  isActive: boolean
  returnId: string | null
  commission?: (Commission & { amount: number }) | null
}

export interface SaleDetail extends Sale {
  lines: SaleLine[]
  /** Incluye los anulados. */
  payments: SalePayment[]
  /** Plan de pagos; [] al contado. */
  installments: SaleInstallment[]
  returns: SaleReturn[]
}

/** Comprobante subido, listo para usar como `proofId`. */
export interface PaymentProof {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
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

/** Dinero devuelto al cliente (saldo a favor). */
export interface RefundInput {
  amount: number
  /** Por defecto, la de la venta. */
  currency: Currency
  method: PaymentMethod
  paidOn?: string
  reference?: string
  notes?: string
  /** Obligatorio en QR y transferencia. */
  proofId?: string
}

export interface PaymentInput extends RefundInput {
  discount?: number
  /** Solo y obligatorio en pago en especie; `amount` es la suma de sus valores. */
  goods?: PaymentGoodInput[]
}

/** Bien entregado en un pago en especie, como quedó en el pago. */
export interface PaymentGood {
  name: string
  category: InventoryCategory
  purchaseQuantity: number
  purchaseUnit: PurchaseUnit
  kgPerUnit: number | null
  quantity: number
  unit: InventoryUnit
  /** En la moneda del pago. Ausente sin permiso para ver montos. */
  value?: number
}

export interface PaymentPlanInput {
  /** Cuotas escritas a mano; o `count` + `frequency` (+ `firstDueOn`). */
  installments?: { dueOn: string; amount: number }[]
  count?: number
  frequency?: InstallmentFrequency
  firstDueOn?: string
  interestPercent?: number
  lateFeePercent?: number
}

export interface ReturnTermsInput {
  days: number
  penaltyPercent: number
}

export interface ReturnInput {
  lineIds: string[]
  reason: string
  damages?: number
  damagesDetail?: string
  returnedOn?: string
}

export interface CreateSaleInput {
  channel: SaleChannel
  /** Obligatorio en feria y remate; en venta directa no se envía. */
  eventName?: string
  customerId: string
  /** Un vendedor con usuario lo puede omitir: la venta va a su nombre. */
  sellerId?: string
  soldOn: string
  currency: Currency
  lines: { animalId: string; price: number; commission?: Commission }[]
  discount?: number
  notes?: string
  /** Obligatorio con `paymentPlan` (pago inicial). */
  payment?: PaymentInput
  /** Para todos los animales (`sales:commissions`). */
  commission?: Commission
  paymentPlan?: PaymentPlanInput
  returnTerms?: ReturnTermsInput
  /** Fecha prevista de pago del saldo (opcional; no en crédito). */
  dueOn?: string
}

/** `warnings`: avisos que no impidieron guardar (p. ej. período de retiro). */
export interface CreateSaleResult {
  sale: SaleDetail
  warnings: string[]
}

/** Sin el campo, no cambia. */
export interface UpdateSaleInput {
  notes?: string | null
  /** null: sin plazo de devolución. */
  returnTerms?: ReturnTermsInput | null
  /** Fecha prevista de pago (no en crédito); null la quita, sin el campo no cambia. */
  dueOn?: string | null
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
/** MANUAL: lo registró una persona. BCB: se trajo solo del tipo de cambio oficial. */
export type ExchangeRateSource = 'MANUAL' | 'BCB'

/** Bolivianos por 1 dólar, uno por día. */
export interface ExchangeRate {
  date: string
  rate: number
  source: ExchangeRateSource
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

/** Resultado de traer el tipo de cambio oficial. */
export interface OfficialRateSync {
  rate: number
  /** Días en que rige la publicación. */
  from: string
  to: string
  registered: string[]
  unchanged: string[]
  /** Días registrados a mano con otro valor: no se tocaron. */
  keptManual: { date: string; rate: number }[]
}

export interface ExchangeRateFilters extends PaginationParams {
  from?: string
  to?: string
}
