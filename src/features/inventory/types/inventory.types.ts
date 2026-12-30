import type {
  AdministrationRoute,
  DosageForm,
  DoseUnit,
  ProductCategory,
  ProductRequest,
} from '@/features/health'
import type { Species } from '@/features/animals'
import type { EntityRef, PaginationParams } from '@/shared/types/api.types'

/** `OTHER`: otros bienes (terrenos, vehículos...), p. ej. recibidos como pago de una venta. */
export type InventoryCategory = 'FEED' | 'MEDICINE' | 'VET_SUPPLY' | 'TOOL' | 'EQUIPMENT' | 'OTHER'
/** Tipo de insumo veterinario. */
export type VetSupplyType = 'EQUIPMENT' | 'INSTRUMENT' | 'ACCESSORY' | 'CONSUMABLE'
export type InventoryUnit = 'KG' | 'G' | 'L' | 'ML' | 'M' | 'UNIT' | 'DOSE' | 'TABLET' | 'BAG' | 'BALE' | 'HA'
/** Medidas de compra que se convierten a kg (medidas bolivianas). */
export type MassMeasure = 'QUINTAL' | 'ARROBA' | 'POUND' | 'TON'
/** Unidad en que se registró una compra. */
export type PurchaseUnit = InventoryUnit | MassMeasure
export type InventoryMovementType = 'CONSUMPTION' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'LOSS' | 'EXPIRED'
/** `PRODUCTION`: salida de un insumo a una elaboración; `PRODUCED`: lo elaborado que entra al stock. */
export type InventoryHistoryType = InventoryMovementType | 'PURCHASE' | 'PRODUCTION' | 'PRODUCED'
export type InventoryBatchStatus = 'OK' | 'EXPIRING' | 'EXPIRED' | 'EMPTY'
export type InventoryCurrency = 'BOB' | 'USD'
export type InventoryAlert = 'LOW_STOCK' | 'EXPIRING' | 'EXPIRED' | 'REVIEW_DUE'
/** Revisión de un ingreso: al día, próxima (15 días) o vencida. */
export type ReviewStatus = 'OK' | 'DUE_SOON' | 'OVERDUE'
export type InventoryStatusFilter = 'ACTIVE' | 'INACTIVE' | 'ALL'
/** Estado de una herramienta o equipo (de cada ingreso). */
export type AssetCondition = 'NEW' | 'GOOD' | 'FAIR' | 'NEEDS_REPAIR' | 'IN_REPAIR' | 'OUT_OF_SERVICE'

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  NEW: 'Nuevo',
  GOOD: 'Bueno',
  FAIR: 'Regular',
  NEEDS_REPAIR: 'Necesita reparación',
  IN_REPAIR: 'En reparación',
  OUT_OF_SERVICE: 'Fuera de servicio',
}
export const CONDITIONS = Object.keys(CONDITION_LABELS) as AssetCondition[]

/** Revisión periódica: meses por defecto y tope; fotos por artículo. */
export const REVIEW_INTERVAL_DEFAULT = 6
export const REVIEW_INTERVAL_MAX = 60
export const MAX_ITEM_PHOTOS = 10
export const ITEM_PHOTO_MAX_BYTES = 15 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Tono de la etiqueta de cada estado. */
export const CONDITION_TONES: Record<AssetCondition, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  NEW: 'info',
  GOOD: 'success',
  FAIR: 'neutral',
  NEEDS_REPAIR: 'warning',
  IN_REPAIR: 'warning',
  OUT_OF_SERVICE: 'danger',
}

export const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  FEED: 'Alimentos',
  MEDICINE: 'Medicamentos veterinarios',
  VET_SUPPLY: 'Insumos veterinarios',
  TOOL: 'Herramientas',
  EQUIPMENT: 'Equipos',
  OTHER: 'Otros bienes',
}
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as InventoryCategory[]

/** Rubros de sanidad. */
export const HEALTH_CATEGORIES: ReadonlySet<InventoryCategory> = new Set(['MEDICINE', 'VET_SUPPLY'])

export const SUPPLY_TYPE_LABELS: Record<VetSupplyType, string> = {
  EQUIPMENT: 'Equipo veterinario',
  INSTRUMENT: 'Instrumental',
  ACCESSORY: 'Accesorio',
  CONSUMABLE: 'Consumible',
}
export const SUPPLY_TYPES = Object.keys(SUPPLY_TYPE_LABELS) as VetSupplyType[]

/** Ejemplos de cada tipo de insumo, para ayudar a elegir. */
export const SUPPLY_TYPE_HINTS: Record<VetSupplyType, string> = {
  EQUIPMENT: 'Termómetro, pistola dosificadora, ecógrafo, esquiladora.',
  INSTRUMENT: 'Mango de bisturí, pinzas, tijeras, descornador.',
  ACCESSORY: 'Aplicador de aretes, bozal, botiquín, lazo.',
  CONSUMABLE: 'Hojas de bisturí, jeringas, agujas, guantes, gasa, algodón. Se consumen y pueden vencer.',
}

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
  HA: 'ha',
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
  HA: 'hectárea',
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
  HA: 'Hectáreas (ha)',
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
  HA: ['hectárea', 'hectáreas'],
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
  PRODUCTION: 'Salida a elaboración',
  PRODUCED: 'Elaboración',
}

export const BATCH_STATUS_LABELS: Record<InventoryBatchStatus, string> = {
  OK: 'Vigente',
  EXPIRING: 'Por vencer',
  EXPIRED: 'Vencido',
  EMPTY: 'Agotado',
}

/** Rubros que se consumen; herramientas y equipos solo se dan de baja. */
export const CONSUMABLE: ReadonlySet<InventoryCategory> = new Set(['FEED', 'MEDICINE'])

/** Si el artículo se consume y puede vencer: alimentos, medicamentos y consumibles veterinarios. */
export const isConsumable = (item: { category: InventoryCategory; supplyType?: VetSupplyType | null }) =>
  CONSUMABLE.has(item.category) || (item.category === 'VET_SUPPLY' && item.supplyType === 'CONSUMABLE')

/**
 * Herramientas, equipos e insumos veterinarios no consumibles: llevan uso,
 * estado, responsable y n.º de serie.
 */
export const isDurable = (item: { category: InventoryCategory; supplyType?: VetSupplyType | null }) =>
  !isConsumable(item)

/** Datos de un medicamento: su producto del catálogo veterinario. */
export interface InventoryMedicine {
  id: string
  name: string
  category: ProductCategory
  dosageForm: DosageForm | null
  activeIngredient: string | null
  concentration: string | null
  manufacturer: string | null
  presentation: string | null
  doseUnit: DoseUnit | null
  defaultRoute: AdministrationRoute | null
  dosageInstructions: string | null
  forSheep: boolean
  forGoats: boolean
  meatWithdrawalDays: number
  milkWithdrawalDays: number | null
  requiresPrescription: boolean
  requiresRefrigeration: boolean
  isActive: boolean
}

export interface InventoryItem {
  id: string
  category: InventoryCategory
  /** Solo insumos veterinarios. */
  supplyType: VetSupplyType | null
  name: string
  unit: InventoryUnit
  description: string | null
  /** Para qué se utiliza (herramientas y equipos). */
  purpose: string | null
  /** Solo medicamentos (null en los creados antes de enlazarlos al catálogo). */
  veterinaryProduct: InventoryMedicine | null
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
  /** Herramientas y equipos: unidades con saldo en cada estado. */
  conditions: Partial<Record<AssetCondition, number>> | null
  /** Responsables de las unidades con saldo. */
  responsibles: string[]
  /** Cada cuántos meses se revisa (herramientas y equipos); null: sin revisión periódica. */
  reviewIntervalMonths: number | null
  /** Revisión más próxima (o más atrasada) de sus ingresos con saldo. */
  nextReview: string | null
  /** Ingresos con la revisión vencida. */
  overdueReviews: number
  /** Miniatura de la foto principal (URL temporal). */
  primaryPhoto: { id: string; thumbnailUrl: string; urlsExpireAt: string } | null
  photos: number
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
  /** Herramientas y equipos: estado y quién la tiene a cargo. */
  condition: AssetCondition | null
  responsible: string | null
  /** Revisión: la última, la próxima y cómo está (solo herramientas y equipos con saldo). */
  lastReviewOn: string | null
  nextReviewOn: string | null
  reviewStatus: ReviewStatus | null
  /** Lote que salió de una elaboración: no se edita ni se borra como compra. */
  productionId: string | null
  /** Recibido como pago en especie de una venta: se anula anulando el pago. */
  salePayment: InventorySalePaymentRef | null
  movements: number
  status: InventoryBatchStatus
  createdAt: string
  createdBy: EntityRef | null
}

export interface InventoryItemDetail extends InventoryItem {
  batchList: InventoryBatch[]
  photoList: InventoryPhoto[]
  reviewList: InventoryReview[]
}

/** Foto de un artículo; las URL son temporales (`urlsExpireAt`). */
export interface InventoryPhoto {
  id: string
  itemId: string
  /** Revisión en que se tomó, si la hay. */
  reviewId: string | null
  reviewedOn: string | null
  originalName: string
  mimeType: string
  sizeBytes: number
  width: number
  height: number
  description: string | null
  isPrimary: boolean
  uploadedAt: string
  uploadedBy: EntityRef | null
  url: string
  downloadUrl: string
  thumbnailUrl: string
  urlsExpireAt: string
}

/** Revisión del estado de un ingreso de herramientas o equipos. */
export interface InventoryReview {
  id: string
  itemId: string
  batchId: string
  batchNumber: string | null
  reviewedOn: string
  condition: AssetCondition
  responsible: string | null
  notes: string | null
  photoId: string | null
  photo: { id: string; url: string; thumbnailUrl: string; urlsExpireAt: string } | null
  createdAt: string
  createdBy: EntityRef | null
}

export interface InventoryReviewInput {
  reviewedOn: string
  condition: AssetCondition
  responsible?: string | null
  notes?: string | null
  photoId?: string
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
  /** Parte de un consumo por corral: se anula desde allí. */
  penConsumptionId?: string | null
  /** Parte de una elaboración (insumo que salió o lo elaborado): se anula desde allí. */
  productionId?: string | null
  /** Dosis de una aplicación sanitaria: vuelve al stock al borrar el registro sanitario. */
  healthRecordId?: string | null
  /** Compra que fue un pago en especie de una venta. */
  salePayment?: InventorySalePaymentRef | null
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
  supplyType?: VetSupplyType
  /** Medicamentos de esa categoría (desparasitantes, vitaminas...). */
  productCategory?: ProductCategory
  /** Herramientas y equipos con unidades en ese estado. */
  condition?: AssetCondition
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

/** Datos del medicamento: se guardan en su producto del catálogo veterinario. */
export type InventoryMedicineInput = Omit<ProductRequest, 'name' | 'isActive'>

export interface InventoryItemInput {
  category: InventoryCategory
  supplyType: VetSupplyType | null
  name: string
  unit: InventoryUnit
  description: string | null
  /** Solo herramientas y equipos. */
  purpose?: string | null
  /** Herramientas y equipos: cada cuántos meses se revisan; null, sin revisión periódica. */
  reviewIntervalMonths?: number | null
  /** Medicamento: producto existente del catálogo; sin él, `medicine` crea uno. */
  veterinaryProductId?: string | null
  medicine?: InventoryMedicineInput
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
  /** Herramientas y equipos: estado (obligatorio) y responsable. */
  condition?: AssetCondition | null
  responsible?: string | null
}

/** Venta y recibo del pago en especie con que entró un lote. */
export interface InventorySalePaymentRef {
  paymentId: string
  saleId: string
  saleNumber: number
  receiptNumber: number
  customer: string
}

/**
 * Un bien que entrega un cliente como pago de una venta: un artículo del inventario (`itemId`) o uno
 * nuevo (`item`), que se crea al registrar el pago. Entra al inventario al valor acordado.
 */
export interface PaymentGoodInput {
  itemId?: string
  item?: InventoryItemInput
  purchaseQuantity: number
  purchaseUnit?: PurchaseUnit
  kgPerUnit?: number | null
  /** Valor acordado, en la moneda del pago. */
  value: number
  expiresOn?: string | null
  batchNumber?: string | null
  condition?: AssetCondition | null
  responsible?: string | null
  notes?: string | null
}

/** Cambio de estado o responsable de un ingreso de herramientas o equipos. */
export interface InventoryCustodyInput {
  condition: AssetCondition
  responsible: string | null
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
  reviewSoonDays: number
  /** Herramientas y equipos con la revisión vencida (`overdue` > 0) o próxima. */
  reviewDue: { itemId: string; name: string; category: InventoryCategory; nextReview: string; overdue: number }[]
}

export interface InventoryCostTotals {
  purchases: number
  consumption: number
  losses: number
  adjustmentsIn: number
  /** Lo elaborado que entró, al costo de sus insumos. */
  produced?: number
  /** Insumos que salieron a elaboraciones. */
  usedInProduction?: number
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
    producedQuantity: number
    usedInProductionQuantity: number
  })[]
  byLocation: { id: string | null; name: string; consumption: number }[]
  byGroup: { id: string | null; name: string; consumption: number }[]
}

export interface InventoryCostsFilters {
  from: string
  to: string
  category?: InventoryCategory
}

// ---------- Consumo por corral ----------

/** Productos por registro de consumo por corral. */
export const PEN_CONSUMPTION_MAX_LINES = 30

/** Un registro: varios productos dados a un corral en una fecha. Montos solo con `inventory:read-costs`. */
export interface PenConsumption {
  id: string
  date: string
  /** Primer día que cubre: el siguiente al consumo anterior del corral (o el mismo día). */
  periodFrom: string
  location: { id: string; name: string; type: string }
  /** Animales entre los que se repartió el costo. */
  allocatedAnimals: number
  /** 1 si se repartió todo; 0 si en el período no hubo animales que coman. */
  allocatedShare: number
  /** Animales que comieron, al registrar. */
  animalCount: number
  /** Los que el sistema contaba en el corral ese día. */
  countedAnimals: number
  notes: string | null
  products: number
  productNames: string[]
  totalCost?: number
  costPerAnimal?: number
  createdAt: string
  createdBy: EntityRef | null
  updatedAt: string
}

export interface PenConsumptionLine {
  itemId: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  quantity: number
  quantityPerAnimal: number
  cost?: number
  costPerAnimal?: number
  /** De qué compras salió (primero lo que vence antes). */
  batches: { batchId: string; batchNumber: string | null; expiresOn: string | null; quantity: number; unitCost?: number }[]
}

/** La parte de un animal en un consumo: días en el corral × su factor por edad. */
export interface PenAllocation {
  animal: { id: string; earTag: string | null; name: string | null; species: Species; birthDate: string | null }
  days: number
  /** Días × factor (un adulto suma 1 por día). */
  points: number
  share: number
  cost?: number
}

export interface PenConsumptionDetail extends PenConsumption {
  lines: PenConsumptionLine[]
  allocations: PenAllocation[]
}

/** Respuesta al registrar: también cuenta los animales movidos para cuadrar el corral. */
export interface PenConsumptionCreated extends PenConsumptionDetail {
  moved: { added: number; removed: number; warnings: string[] }
}

export interface PenConsumptionTotals {
  records: number
  animalCount: number
  totalCost?: number
  /** Suma del costo por animal de cada registro: lo que costó cada animal en el período. */
  costPerAnimal?: number
}

export interface PenConsumptionList {
  items: PenConsumption[]
  total: number
  page: number
  limit: number
  totals: PenConsumptionTotals
}

export interface PenConsumptionFilters extends PaginationParams {
  locationId?: string
  itemId?: string
  from?: string
  to?: string
}

export interface PenConsumptionInput {
  locationId: string
  date: string
  /** Sin el campo: los animales que cuenta el sistema (más agregados, menos sacados). */
  animalCount?: number
  /** Comieron y el sistema no los tenía en el corral: entran al corral en la fecha. */
  addAnimalIds?: string[]
  /** El sistema los tenía y ya no están: salen del corral en la fecha. */
  removeAnimalIds?: string[]
  /** Adónde van los sacados (null: sin corral). */
  removedToLocationId?: string | null
  notes?: string
  lines: { itemId: string; quantity: number }[]
}

export interface PenAnimal {
  id: string
  earTag: string | null
  name: string | null
  species: Species
  sex: string
  birthDate: string | null
  /** Consumo respecto de un adulto ese día (adulto = 1). */
  factor: number
}

export interface PenHeadcount {
  location: { id: string; name: string; type: string }
  date: string
  animals: number
  present: PenAnimal[]
}

/** Escalón de la tabla de consumo por edad: vale desde `fromDay` hasta el siguiente. */
export interface AgeFactor {
  id?: string
  fromDay: number
  factor: number
  note: string | null
}

// ---------- Costo por animal ----------

export interface AnimalCosts {
  animal: { id: string; earTag: string | null; name: string | null; status: string; entryOrigin: string | null }
  /** Desde que nació o entró a la cabaña. */
  since: string | null
  /** Hasta su salida, o hoy. */
  until: string
  days: number | null
  purchase: { cost: number | null; applies: boolean }
  health: {
    cost: number
    records: number
    withoutCost: number
    lines: { id: string; date: string; type: string; product: string | null; cost: number | null }[]
  }
  feed: {
    cost: number
    days: number
    costPerDay: number | null
    byMonth: { month: string; cost: number; days: number }[]
    lines: {
      id: string
      date: string
      periodFrom: string
      location: { id: string; name: string }
      days: number
      points: number
      share: number
      totalCost: number
      cost: number
    }[]
  }
  total: number
  costPerDay: number | null
  sale: { saleId: string; number: number; soldOn: string; price: number; margin: number } | null
}

// ---------- Elaboración (balanceado y otras mezclas) ----------

/** Insumos por fórmula o elaboración. */
export const PRODUCTION_MAX_LINES = 30

export interface RecipeLine {
  itemId: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  isActive: boolean
  /** Para la cantidad base de la fórmula, en la unidad del insumo. */
  quantity: number
  stock: number
  averageCost?: number | null
  estimatedCost?: number | null
}

/** Fórmula guardada: cuánto de cada insumo lleva para `baseQuantity` del producto. */
export interface Recipe {
  id: string
  name: string
  output: { id: string; name: string; category: InventoryCategory; unit: InventoryUnit }
  baseQuantity: number
  notes: string | null
  isActive: boolean
  lines: RecipeLine[]
  productions: number
  lastProduction: string | null
  /** Con el costo promedio actual de los insumos; null si alguno no tiene stock. */
  estimatedCost?: number | null
  estimatedUnitCost?: number | null
  /** Suma de insumos, si todos van en la unidad del producto. */
  inputQuantity: number | null
  createdAt: string
  createdBy: EntityRef | null
  updatedAt: string
}

export interface RecipeInput {
  outputItemId: string
  name: string
  baseQuantity: number
  notes?: string | null
  lines: { itemId: string; quantity: number }[]
  isActive?: boolean
}

export interface Production {
  id: string
  date: string
  recipe: EntityRef | null
  output: { id: string; name: string; category: InventoryCategory; unit: InventoryUnit }
  batch: { id: string; batchNumber: string | null; expiresOn: string | null; remaining: number; movements: number }
  plannedQuantity: number | null
  producedQuantity: number
  inputCost?: number
  unitCost?: number
  inputs: number
  inputNames: string[]
  notes: string | null
  createdAt: string
  createdBy: EntityRef | null
}

export interface ProductionLine {
  itemId: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  quantity: number
  cost?: number
  batches: { batchId: string; batchNumber: string | null; expiresOn: string | null; quantity: number; unitCost?: number }[]
}

export interface ProductionDetail extends Production {
  lines: ProductionLine[]
  /** Cuánto menos se obtuvo que la suma de insumos; null si van en otras unidades. */
  shrinkage: { inputQuantity: number; percent: number } | null
}

export interface ProductionList {
  items: Production[]
  total: number
  page: number
  limit: number
  totals: { productions: number; producedQuantity: number; inputCost?: number }
}

export interface ProductionFilters extends PaginationParams {
  outputItemId?: string
  recipeId?: string
  inputItemId?: string
  from?: string
  to?: string
}

export interface ProductionInput {
  recipeId?: string
  outputItemId: string
  date: string
  plannedQuantity?: number
  producedQuantity: number
  expiresOn?: string
  batchNumber?: string
  notes?: string
  lines: { itemId: string; quantity: number }[]
}
