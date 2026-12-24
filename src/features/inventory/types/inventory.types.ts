import type { EntityRef, PaginationParams } from '@/shared/types/api.types'

export type InventoryCategory = 'FEED' | 'MEDICINE' | 'TOOL' | 'EQUIPMENT'
export type InventoryUnit = 'KG' | 'G' | 'L' | 'ML' | 'M' | 'UNIT' | 'DOSE' | 'TABLET' | 'BAG' | 'BALE'
/** Medidas de compra que se convierten a kg (medidas bolivianas). */
export type MassMeasure = 'QUINTAL' | 'ARROBA' | 'POUND' | 'TON'
/** Unidad en que se registró una compra. */
export type PurchaseUnit = InventoryUnit | MassMeasure
export type InventoryMovementType = 'CONSUMPTION' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'LOSS' | 'EXPIRED'
export type InventoryHistoryType = InventoryMovementType | 'PURCHASE'
export type InventoryBatchStatus = 'OK' | 'EXPIRING' | 'EXPIRED' | 'EMPTY'
export type InventoryCurrency = 'BOB' | 'USD'
export type InventoryAlert = 'LOW_STOCK' | 'EXPIRING' | 'EXPIRED'
export type InventoryStatusFilter = 'ACTIVE' | 'INACTIVE' | 'ALL'

export const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  FEED: 'Alimentos',
  MEDICINE: 'Medicamentos',
  TOOL: 'Herramientas',
  EQUIPMENT: 'Equipos',
}
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as InventoryCategory[]

/** Unidad abreviada, para cantidades: "12,5 kg". */
export const UNIT_SHORT: Record<InventoryUnit, string> = {
  KG: 'kg',
  G: 'g',
  L: 'L',
  ML: 'ml',
  M: 'm',
  UNIT: 'u.',
  DOSE: 'dosis',
  TABLET: 'comp.',
  BAG: 'bolsas',
  BALE: 'fardos',
}

/** Una unidad, en singular: "precio por fardo". */
export const UNIT_SINGULAR: Record<InventoryUnit, string> = {
  KG: 'kg',
  G: 'g',
  L: 'litro',
  ML: 'ml',
  M: 'metro',
  UNIT: 'unidad',
  DOSE: 'dosis',
  TABLET: 'comprimido',
  BAG: 'bolsa',
  BALE: 'fardo',
}

export const UNIT_LABELS: Record<InventoryUnit, string> = {
  KG: 'Kilogramos (kg)',
  G: 'Gramos (g)',
  L: 'Litros (L)',
  ML: 'Mililitros (ml)',
  M: 'Metros (m)',
  UNIT: 'Unidades',
  DOSE: 'Dosis',
  TABLET: 'Comprimidos o bolos',
  BAG: 'Bolsas',
  BALE: 'Fardos',
}
export const UNITS = Object.keys(UNIT_LABELS) as InventoryUnit[]

/** Kg de cada medida, para artículos en kg (todos los alimentos). */
export const KG_PER: Partial<Record<PurchaseUnit, number>> = {
  KG: 1,
  G: 0.001,
  QUINTAL: 46,
  ARROBA: 11.5,
  POUND: 0.46,
  TON: 1000,
}

/** Envases: se compran por pieza indicando cuántos kg trae cada una. */
export const PACKAGES: ReadonlySet<PurchaseUnit> = new Set(['BAG', 'BALE'])

/** Medidas en que se puede comprar un artículo en kg, en el orden del selector. */
export const KG_PURCHASE_UNITS: PurchaseUnit[] = ['KG', 'QUINTAL', 'ARROBA', 'POUND', 'TON', 'BAG', 'BALE', 'G']

export const PURCHASE_UNIT_LABELS: Record<PurchaseUnit, string> = {
  ...UNIT_LABELS,
  QUINTAL: 'Quintales (46 kg)',
  ARROBA: 'Arrobas (11,5 kg)',
  POUND: 'Libras (0,46 kg)',
  TON: 'Toneladas (1000 kg)',
  BAG: 'Bolsas o sacos',
  BALE: 'Fardos',
}

/** Nombre de la medida en singular y plural: "1 quintal", "2 quintales". */
export const PURCHASE_UNIT_NAMES: Record<PurchaseUnit, [string, string]> = {
  KG: ['kg', 'kg'],
  G: ['g', 'g'],
  L: ['L', 'L'],
  ML: ['ml', 'ml'],
  M: ['m', 'm'],
  UNIT: ['unidad', 'unidades'],
  DOSE: ['dosis', 'dosis'],
  TABLET: ['comprimido', 'comprimidos'],
  BAG: ['bolsa', 'bolsas'],
  BALE: ['fardo', 'fardos'],
  QUINTAL: ['quintal', 'quintales'],
  ARROBA: ['arroba', 'arrobas'],
  POUND: ['libra', 'libras'],
  TON: ['tonelada', 'toneladas'],
}

/** Comprobantes de compra: tipos y tamaño máximo. */
export const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const PROOF_MAX_BYTES = 10 * 1024 * 1024

/** Unidades que solo se cuentan enteras. */
export const WHOLE_UNITS: ReadonlySet<InventoryUnit> = new Set(['UNIT', 'DOSE', 'TABLET', 'BAG', 'BALE'])

export const MOVEMENT_LABELS: Record<InventoryHistoryType, string> = {
  PURCHASE: 'Compra',
  CONSUMPTION: 'Consumo',
  ADJUSTMENT_IN: 'Ajuste a favor',
  ADJUSTMENT_OUT: 'Ajuste en contra',
  LOSS: 'Baja',
  EXPIRED: 'Vencido',
}

export const BATCH_STATUS_LABELS: Record<InventoryBatchStatus, string> = {
  OK: 'Vigente',
  EXPIRING: 'Por vencer',
  EXPIRED: 'Vencido',
  EMPTY: 'Agotado',
}

/** Rubros que se consumen; herramientas y equipos solo se dan de baja. */
export const CONSUMABLE: ReadonlySet<InventoryCategory> = new Set(['FEED', 'MEDICINE'])

export interface InventoryItem {
  id: string
  category: InventoryCategory
  name: string
  unit: InventoryUnit
  description: string | null
  veterinaryProduct: EntityRef | null
  minStock: number | null
  isActive: boolean
  stock: number
  /** Sin `inventory:read-costs` la API no envía los montos. */
  stockValue?: number
  averageCost?: number | null
  nextExpiry: string | null
  expiringBatches: number
  expiredBatches: number
  expiredQuantity: number
  lastPurchase: string | null
  /** Compras registradas: con alguna, no cambian rubro ni unidad y no se elimina. */
  batches: number
  lowStock: boolean
  createdAt: string
  updatedAt: string
}

export interface InventoryBatch {
  id: string
  itemId: string
  receivedOn: string
  batchNumber: string | null
  expiresOn: string | null
  /** Lo que entró al stock, en la unidad del artículo. */
  quantity: number
  remaining: number
  /** Lo que se escribió al comprar: cantidad y medida (quintales, bolsas de 40 kg...). */
  purchaseQuantity: number
  purchaseUnit: PurchaseUnit
  kgPerUnit: number | null
  currency?: InventoryCurrency
  exchangeRate?: number | null
  /** Monto total pagado, en la moneda de la compra. */
  totalPrice?: number
  /** Total en Bs. */
  totalCost?: number
  unitPrice?: number
  unitCost?: number
  value?: number
  /** Comprobante o recibo; sin `inventory:read-costs` no viene. */
  proof?: InventoryProof | null
  supplier: string | null
  documentNumber: string | null
  notes: string | null
  movements: number
  status: InventoryBatchStatus
  createdAt: string
  createdBy: EntityRef | null
}

export interface InventoryItemDetail extends InventoryItem {
  batchList: InventoryBatch[]
}

export interface InventoryMovement {
  id: string
  operationId: string | null
  type: InventoryHistoryType
  direction: 'IN' | 'OUT'
  date: string
  item: { id: string; name: string; category: InventoryCategory; unit: InventoryUnit }
  batch: { id: string; batchNumber: string | null; expiresOn: string | null }
  quantity: number
  unitCost?: number
  totalCost?: number
  reason: string | null
  notes: string | null
  location: EntityRef | null
  group: EntityRef | null
  supplier: string | null
  documentNumber: string | null
  currency?: InventoryCurrency | null
  unitPrice?: number | null
  exchangeRate?: number | null
  /** Solo compras: medida y cantidad escritas, total pagado y si tiene comprobante. */
  purchaseQuantity: number | null
  purchaseUnit: PurchaseUnit | null
  kgPerUnit: number | null
  totalPrice?: number | null
  hasProof?: boolean
  createdAt: string
  createdBy: EntityRef | null
}

export interface InventoryProof {
  fileName: string
  mimeType: string
  sizeBytes: number
}

/** Comprobante recién subido: su `id` va como `proofId` de la compra. */
export interface UploadedInventoryProof extends InventoryProof {
  id: string
}

export interface InventoryItemFilters extends PaginationParams {
  category?: InventoryCategory
  search?: string
  status?: InventoryStatusFilter
  alert?: InventoryAlert
}

export interface InventoryMovementFilters extends PaginationParams {
  itemId?: string
  category?: InventoryCategory
  type?: InventoryHistoryType
  from?: string
  to?: string
}

export interface InventoryItemInput {
  category: InventoryCategory
  name: string
  unit: InventoryUnit
  description: string | null
  veterinaryProductId: string | null
  minStock: number | null
  isActive?: boolean
}

export interface InventoryBatchInput {
  receivedOn: string
  /** Cantidad en la medida de compra; la API la convierte a la unidad del artículo. */
  purchaseQuantity: number
  purchaseUnit: PurchaseUnit
  /** Kg por bolsa o fardo, al comprar por envase un artículo en kg. */
  kgPerUnit: number | null
  /** Monto total pagado, en la moneda de la compra. */
  totalPrice: number
  currency: InventoryCurrency
  /** Comprobante subido; al corregir, `null` lo quita y sin el campo se conserva. */
  proofId?: string | null
  batchNumber: string | null
  expiresOn: string | null
  supplier: string | null
  documentNumber: string | null
  notes: string | null
}

export interface InventoryMovementInput {
  type: InventoryMovementType
  quantity: number
  date: string
  batchId?: string
  reason?: string
  notes?: string
  locationId?: string
  groupId?: string
}

export interface InventoryExpiringBatch {
  batchId: string
  itemId: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  batchNumber: string | null
  expiresOn: string
  remaining: number
  value?: number
  daysLeft?: number
}

export interface InventorySummary {
  date: string
  expiringDays: number
  stockValue?: number
  byCategory: {
    category: InventoryCategory
    items: number
    stockValue?: number
    lowStock: number
    expiring: number
    expired: number
  }[]
  lowStock: {
    itemId: string
    name: string
    category: InventoryCategory
    unit: InventoryUnit
    stock: number
    minStock: number | null
  }[]
  expiring: InventoryExpiringBatch[]
  expired: InventoryExpiringBatch[]
}

export interface InventoryCostTotals {
  purchases: number
  consumption: number
  losses: number
  adjustmentsIn: number
}

export interface InventoryCosts {
  from: string
  to: string
  category: InventoryCategory | null
  totals: InventoryCostTotals
  byCategory: (InventoryCostTotals & { category: InventoryCategory })[]
  byMonth: (InventoryCostTotals & { month: string })[]
  byItem: (InventoryCostTotals & {
    itemId: string
    name: string
    category: InventoryCategory
    unit: InventoryUnit
    purchasedQuantity: number
    consumedQuantity: number
    lostQuantity: number
  })[]
  byLocation: { id: string | null; name: string; consumption: number }[]
  byGroup: { id: string | null; name: string; consumption: number }[]
}

export interface InventoryCostsFilters {
  from: string
  to: string
  category?: InventoryCategory
}
