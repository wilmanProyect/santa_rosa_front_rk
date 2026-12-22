import type { AuditFields, EntityRef, PaginationParams } from '@/shared/types/api.types'

// ---------- Valores fijos ----------
export type Species = 'SHEEP' | 'GOAT'
export type Sex = 'MALE' | 'FEMALE'
export type AnimalStatus = 'ALIVE' | 'DEAD' | 'SOLD' | 'SLAUGHTERED' | 'GIFTED' | 'EXCHANGED' | 'LOST'
export type EntryOrigin = 'BORN_ON_FARM' | 'PURCHASE' | 'DONATION' | 'GIFT' | 'INITIAL_STOCK'
export type GeneticCategory = 'COMMERCIAL' | 'BASE' | 'G1' | 'G2' | 'G3' | 'G4' | 'PO'
export type DeathCause =
  | 'DISEASE'
  | 'PARASITISM'
  | 'BIRTH_COMPLICATION'
  | 'NEONATAL_WEAKNESS'
  | 'PREDATOR'
  | 'ACCIDENT'
  | 'POISONING'
  | 'OLD_AGE'
  | 'UNKNOWN'
  | 'OTHER'
export type AgeStage =
  | 'NEWBORN'
  | 'SUCKLING'
  | 'WEANED'
  | 'REARING'
  | 'YOUNG_ADULT'
  | 'EARLY_ADULT'
  | 'ADULT'
  | 'SENIOR'
export type ShowCategory = 'PRE_SHOW' | 'FUTURE_JUNIOR' | 'FUTURE_SENIOR' | 'JUNIOR' | 'YOUNG' | 'ADULT' | 'SENIOR'
export type ExpectedDentition =
  | 'ERUPTING'
  | 'MILK_TEETH'
  | 'TWO_TEETH'
  | 'FOUR_TEETH'
  | 'SIX_TO_FULL_MOUTH'
  | 'FULL_MOUTH_WORN'
export type AdjustmentMethod = 'EXACT' | 'INTERPOLATED' | 'PROJECTED'

export const SPECIES_LABELS: Record<Species, string> = { SHEEP: 'Ovino', GOAT: 'Caprino' }

export const SEX_LABELS: Record<Sex, string> = { MALE: 'Macho', FEMALE: 'Hembra' }

export const ANIMAL_STATUS_LABELS: Record<AnimalStatus, string> = {
  ALIVE: 'Vivo',
  DEAD: 'Muerto',
  SOLD: 'Vendido',
  SLAUGHTERED: 'Faenado',
  GIFTED: 'Regalado',
  EXCHANGED: 'Intercambiado',
  LOST: 'Perdido',
}

export const ENTRY_ORIGIN_LABELS: Record<EntryOrigin, string> = {
  BORN_ON_FARM: 'Nacido en la cabaña',
  PURCHASE: 'Compra',
  DONATION: 'Donación',
  GIFT: 'Regalo',
  INITIAL_STOCK: 'Inventario inicial',
}

export const GENETIC_CATEGORY_LABELS: Record<GeneticCategory, string> = {
  COMMERCIAL: 'Comercial / General',
  BASE: 'Base',
  G1: 'Grado 1 (G1)',
  G2: 'Grado 2 (G2)',
  G3: 'Grado 3 (G3)',
  G4: 'Grado 4 (G4)',
  PO: 'Puro de origen (PO)',
}

/** Orden en que se ofrecen en el formulario de salida. */
export const DEATH_CAUSES: DeathCause[] = [
  'DISEASE',
  'PARASITISM',
  'BIRTH_COMPLICATION',
  'NEONATAL_WEAKNESS',
  'PREDATOR',
  'ACCIDENT',
  'POISONING',
  'OLD_AGE',
  'UNKNOWN',
  'OTHER',
]

export const DEATH_CAUSE_LABELS: Record<DeathCause, string> = {
  DISEASE: 'Enfermedad',
  PARASITISM: 'Parasitosis',
  BIRTH_COMPLICATION: 'Complicación del parto',
  NEONATAL_WEAKNESS: 'Debilidad del recién nacido',
  PREDATOR: 'Predador',
  ACCIDENT: 'Accidente',
  POISONING: 'Intoxicación',
  OLD_AGE: 'Vejez',
  UNKNOWN: 'Desconocida',
  OTHER: 'Otra',
}

export const AGE_STAGE_LABELS: Record<AgeStage, string> = {
  NEWBORN: 'Recién nacido',
  SUCKLING: 'Lactante',
  WEANED: 'Destetado',
  REARING: 'Recría',
  YOUNG_ADULT: 'Joven adulto',
  EARLY_ADULT: 'Adulto joven',
  ADULT: 'Adulto pleno',
  SENIOR: 'Adulto sénior',
}

/** Nombre común de la etapa según la especie (encabezado de la ficha). */
export const AGE_STAGE_COMMON_NAMES: Record<AgeStage, Record<Species, string>> = {
  NEWBORN: { SHEEP: 'Cordero neonato', GOAT: 'Cabrito neonato' },
  SUCKLING: { SHEEP: 'Cordero', GOAT: 'Cabrito' },
  WEANED: { SHEEP: 'Cordero destetado', GOAT: 'Cabrito destetado' },
  REARING: { SHEEP: 'Borrego', GOAT: 'Chivato' },
  YOUNG_ADULT: { SHEEP: 'Borregón', GOAT: 'Chivo joven' },
  EARLY_ADULT: { SHEEP: 'Oveja / Carnero', GOAT: 'Cabra / Chivo' },
  ADULT: { SHEEP: 'Oveja / Carnero', GOAT: 'Cabra / Chivo' },
  SENIOR: { SHEEP: 'Oveja / Carnero', GOAT: 'Cabra / Chivo' },
}

export const SHOW_CATEGORY_LABELS: Record<ShowCategory, string> = {
  PRE_SHOW: 'Pre-pista',
  FUTURE_JUNIOR: 'Futuro menor',
  FUTURE_SENIOR: 'Futuro mayor',
  JUNIOR: 'Borrego (joven menor)',
  YOUNG: 'Joven',
  ADULT: 'Adulto',
  SENIOR: 'Adulto mayor',
}

export const DENTITION_LABELS: Record<ExpectedDentition, string> = {
  ERUPTING: 'Sin dientes o brotando',
  MILK_TEETH: 'Dientes de leche',
  TWO_TEETH: '2 dientes',
  FOUR_TEETH: '4 dientes',
  SIX_TO_FULL_MOUTH: '6 dientes a boca llena',
  FULL_MOUTH_WORN: 'Boca llena o rasamiento',
}

export const ADJUSTMENT_METHOD_LABELS: Record<AdjustmentMethod, string> = {
  EXACT: 'Pesado a esa edad',
  INTERPOLATED: 'Interpolado entre dos pesajes',
  PROJECTED: 'Proyectado desde el peso al nacer',
}

/** Orden de las categorías, de menor a mayor (COMMERCIAL queda aparte). */
export const GENETIC_CATEGORY_ORDER: GeneticCategory[] = ['COMMERCIAL', 'BASE', 'G1', 'G2', 'G3', 'G4', 'PO']

/** Origen de cada cambio del historial de categoría genética. */
export type GeneticCategoryChangeKind = 'EXPECTED_AT_BIRTH' | 'CONFIRMED' | 'MANUAL'

export const GENETIC_CATEGORY_CHANGE_LABELS: Record<GeneticCategoryChangeKind, string> = {
  EXPECTED_AT_BIRTH: 'Esperada al nacer',
  CONFIRMED: 'Confirmada por ABSID',
  MANUAL: 'Editada a mano',
}

/** Códigos de negocio que devuelve el backend en los 409. */
export const ANIMAL_ERROR_CODES = {
  DUPLICATE_IDENTIFIER: 'DUPLICATE_IDENTIFIER',
  DUPLICATE_EAR_TAG_AND_ABSID: 'DUPLICATE_EAR_TAG_AND_ABSID',
  DUPLICATE_PHOTO: 'DUPLICATE_PHOTO',
  DUPLICATE_WEIGHING_TYPE: 'DUPLICATE_WEIGHING_TYPE',
  WITHDRAWAL_PERIOD: 'WITHDRAWAL_PERIOD',
} as const

// ---------- Catálogos ----------
export interface Breed extends AuditFields {
  id: string
  species: Species
  name: string
  isActive: boolean
}

export interface AnimalColor extends AuditFields {
  id: string
  name: string
  isActive: boolean
}

export interface BreedFilters {
  species?: Species
  isActive?: boolean
}

export interface ColorFilters {
  isActive?: boolean
}

// ---------- Animales ----------
export interface ParentRef {
  id: string
  earTag: string | null
  name: string | null
  isExternal: boolean
}

export interface PrimaryPhoto {
  id: string
  thumbnailUrl: string
  urlsExpireAt: string
}

export interface AnimalSummary {
  id: string
  isExternal: boolean
  earTag: string | null
  name: string | null
  species: Species
  breed: EntityRef
  sex: Sex
  color: EntityRef | null
  geneticCategory: GeneticCategory | null
  /** false: categoría esperada (calculada al nacer), falta que ABSID la confirme. */
  geneticCategoryConfirmed: boolean
  absidRegistry: string | null
  identifierException: boolean
  birthDate: string | null
  status: AnimalStatus
  dam: ParentRef | null
  sire: ParentRef | null
  primaryPhoto: PrimaryPhoto | null
  /**
   * Precio (valorización) en Bs. Solo viene con animals:read-price o animals:set-price:
   * sin permiso el campo no aparece. `null` = sin precio.
   */
  price?: number | null
  /** Ubicación y lote actuales. Viene en GET /animals y en la ficha; null = sin ubicar. */
  placement?: CurrentPlacement | null
}

/** Situación actual del animal: el movimiento abierto (ver la feature `locations`). */
export interface CurrentPlacement {
  /** null: sin ubicación. */
  location: EntityRef | null
  /** null: sin lote. */
  group: EntityRef | null
  /** Desde cuándo está así (`YYYY-MM-DD`). */
  since: string
}

/** Filtro del listado por ubicación y lote actuales. */
export interface PlacementFilterValue {
  locationId?: string
  groupId?: string
  /** true: sin ubicación ni lote. */
  unplaced?: boolean
}

export interface CertificateFile {
  fileName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
}

/** Período de retiro vigente: hasta `endsOn` no se puede faenar (o usar la leche). */
export interface WithdrawalInfo {
  endsOn: string
  productName: string
  appliedAt: string
}

/** Otro animal de la especie con el mismo nombre (aviso, no impide guardar). */
export interface NameDuplicate {
  id: string
  earTag: string | null
  name: string
  isExternal: boolean
  status: AnimalStatus
}

/** GET /animals/name-check */
export interface NameCheckResponse {
  duplicated: boolean
  /** null si no se repite. */
  message: string | null
  /** Hasta 20. */
  animals: NameDuplicate[]
}

export interface AnimalDetail extends AnimalSummary, AuditFields {
  /** Otros animales de la especie con el mismo nombre ([] si no hay). */
  nameDuplicates: NameDuplicate[]
  absidCertificateCode: string | null
  certificateFile: CertificateFile | null
  externalRegistry: string | null
  identifierExceptionReason: string | null
  /** Pesos tomados del historial de pesajes (BIRTH y WEANING); no se editan en el animal. */
  birthWeightKg: number | null
  weaningDate: string | null
  weaningWeightKg: number | null
  lastWeighing: { weighedAt: string; weightKg: number } | null
  withdrawal: { meat: WithdrawalInfo | null; milk: WithdrawalInfo | null } | null
  entryOrigin: EntryOrigin | null
  entryDate: string | null
  sourceFarm: string | null
  statusDate: string | null
  statusReason: string | null
  /** Solo en DEAD; null en los muertos registrados antes de existir el campo. */
  deathCause: DeathCause | null
  notes: string | null
  /** Edad hoy, o a la fecha de salida. null sin fecha de nacimiento. */
  age: AgeClassification | null
  /** null sin fecha de nacimiento. */
  growth: GrowthProfile | null
}

/** Clasificación por edad que calcula la API (no se calcula en el navegador). */
export interface AgeClassification {
  at: string
  ageDays: number
  /** Meses calendario cumplidos. */
  ageMonths: number
  stage: AgeStage
  /** null antes del destete. */
  showCategory: ShowCategory | null
  /** toMonths null: sin límite (sénior). */
  showSubcategory: { fromMonths: number; toMonths: number | null } | null
  expectedDentition: ExpectedDentition
}

/** Peso llevado a una edad estándar (90, 180 o 365 días). */
export interface AdjustedWeight {
  ageDays: number
  weightKg: number
  method: AdjustmentMethod
}

/** Tramo entre dos pesajes con la mayor ganancia diaria (lo calcula la API). */
export interface GrowthPeak {
  /** g/día en el tramo. */
  dailyGainG: number
  /** Edad (días) del pesaje al inicio del tramo. */
  fromAgeDays: number
  /** Edad (días) del pesaje al final del tramo. */
  toAgeDays: number
  /** Edad del pico: mitad del tramo. */
  ageDays: number
  ageMonths: number | null
  stage: AgeStage | null
}

export interface GrowthProfile {
  birthWeightKg: number | null
  weaning: AdjustedWeight | null
  sixMonths: AdjustedWeight | null
  yearling: AdjustedWeight | null
  preWeaningDailyGainG: number | null
  postWeaningDailyGainG: number | null
  /** null: menos de dos pesajes o el animal no ganó peso. */
  peak: GrowthPeak | null
}

export interface AnimalFilters extends PaginationParams {
  search?: string
  isExternal?: boolean
  species?: Species
  sex?: Sex
  status?: AnimalStatus
  geneticCategory?: GeneticCategory
  breedId?: string
  colorId?: string
  /** Crías de este animal (como madre o padre). */
  parentId?: string
  /** Solo los casos especiales (arete o ABSID repetido). */
  identifierException?: boolean
  /** Animales que hoy están en esa ubicación. */
  locationId?: string
  /** Animales que hoy están en ese lote. */
  groupId?: string
  /** true: sin ubicación ni lote; false: con alguno de los dos. */
  unplaced?: boolean
  /**
   * Edad como en la ficha: a hoy si está en la cabaña, a la fecha de salida si salió. Los animales
   * sin fecha de nacimiento no entran en los filtros de edad.
   */
  ageStage?: AgeStage
  /** Meses cumplidos, ambos incluidos (12 abarca hasta el día antes de cumplir 13). */
  minAgeMonths?: number
  maxAgeMonths?: number
}

/** Cuerpo de POST /animals. */
export interface CreateAnimalRequest {
  isExternal?: boolean
  earTag?: string
  name?: string
  species: Species
  breedId: string
  sex: Sex
  colorId?: string
  geneticCategory?: GeneticCategory
  absidRegistry?: string
  absidCertificateCode?: string
  externalRegistry?: string
  identifierException?: boolean
  identifierExceptionReason?: string
  damId?: string
  sireId?: string
  birthDate?: string
  entryOrigin?: EntryOrigin
  entryDate?: string
  sourceFarm?: string
  notes?: string
  /** Solo con animals:set-price; sin el permiso enviarlo devuelve 403. */
  price?: number
}

/** Cuerpo de PATCH /animals/:id: solo lo modificado; `null` vacía los anulables. */
export interface UpdateAnimalRequest {
  earTag?: string | null
  name?: string | null
  species?: Species
  breedId?: string
  sex?: Sex
  colorId?: string | null
  geneticCategory?: GeneticCategory | null
  absidRegistry?: string | null
  absidCertificateCode?: string | null
  externalRegistry?: string | null
  identifierException?: boolean
  identifierExceptionReason?: string | null
  damId?: string | null
  sireId?: string | null
  birthDate?: string | null
  entryOrigin?: EntryOrigin
  entryDate?: string | null
  sourceFarm?: string | null
  notes?: string | null
  /** Solo con animals:set-price; `null` lo quita. */
  price?: number | null
}

export interface ChangeAnimalStatusRequest {
  status: AnimalStatus
  date?: string
  reason?: string
  /** Solo con DEAD (con otro estado la API responde 400). */
  deathCause?: DeathCause
  /** Faenar en período de retiro. Requiere health:override-withdrawal y overrideReason. */
  overrideWithdrawal?: boolean
  overrideReason?: string
}

/** PATCH /animals/:id/status devuelve el animal y avisos que no impidieron el cambio. */
export type ChangeAnimalStatusResponse = AnimalDetail & { warnings?: string[] }

// ---------- Categoría genética ----------
export interface ConfirmGeneticCategoryRequest {
  /** Si se omite, se confirma la categoría actual. */
  category?: GeneticCategory
  confirmedOn?: string
  absidCertificateCode?: string
  notes?: string
}

export interface GeneticCategoryChange {
  id: string
  fromCategory: GeneticCategory | null
  toCategory: GeneticCategory | null
  kind: GeneticCategoryChangeKind
  changedOn: string
  absidCertificateCode: string | null
  notes: string | null
  createdAt: string
  createdBy: string | null
}

export interface ConfirmGeneticCategoryResponse {
  animalId: string
  geneticCategory: GeneticCategory
  geneticCategoryConfirmed: boolean
  absidCertificateCode: string | null
  change: GeneticCategoryChange
}

/** Cuerpo del 409 DUPLICATE_IDENTIFIER / DUPLICATE_EAR_TAG_AND_ABSID. */
export interface DuplicateIdentifierBody {
  code: 'DUPLICATE_IDENTIFIER' | 'DUPLICATE_EAR_TAG_AND_ABSID'
  message: string
  fields: ('earTag' | 'absidRegistry')[]
  conflicts: {
    id: string
    earTag: string | null
    name: string | null
    absidRegistry: string | null
    isExternal: boolean
  }[]
}

// ---------- Fotos ----------
export interface AnimalPhoto {
  id: string
  animalId: string
  isPrimary: boolean
  description: string | null
  takenAt: string | null
  takenAtSource: 'USER' | 'EXIF' | null
  uploadedAt: string
  uploadedBy: { id: string; username: string; fullName: string }
  file: {
    fileName: string
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
    sizeBytes: number
    width: number
    height: number
    checksumSha256: string
  }
  url: string
  downloadUrl: string
  thumbnailUrl: string
  urlsExpireAt: string
  updatedAt: string
  updatedBy: string | null
}

export interface UpdatePhotoRequest {
  description?: string | null
  takenAt?: string | null
}

/** Límites de archivos que aplica el backend. */
export const FILE_LIMITS = {
  photoMaxBytes: 15 * 1024 * 1024,
  photoTypes: ['image/jpeg', 'image/png', 'image/webp'],
  certificateMaxBytes: 10 * 1024 * 1024,
  certificateTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
} as const

// ---------- Pesajes ----------
export type WeighingType = 'BIRTH' | 'WEANING' | 'ROUTINE' | 'SELECTION' | 'ENTRY' | 'SALE' | 'OTHER'

export const WEIGHING_TYPE_LABELS: Record<WeighingType, string> = {
  BIRTH: 'Nacimiento',
  WEANING: 'Destete',
  ROUTINE: 'Control periódico',
  SELECTION: 'Selección',
  ENTRY: 'Ingreso por compra',
  SALE: 'Venta',
  OTHER: 'Otro',
}

/** BIRTH y WEANING se registran una sola vez por animal. */
export const UNIQUE_WEIGHING_TYPES: WeighingType[] = ['BIRTH', 'WEANING']

export interface Weighing extends AuditFields {
  id: string
  animalId: string
  weighedAt: string
  weightKg: number
  type: WeighingType
  bodyConditionScore: number | null
  isEstimated: boolean
  nextWeighingAt: string | null
  notes: string | null
  /** Solo al crear o editar: avisos que no impiden guardar (baja o ganancia sospechosa). */
  warnings?: string[]
  /** Solo en el historial. */
  ageDays?: number | null
  changeKg?: number | null
  dailyGainG?: number | null
}

export interface CreateWeighingRequest {
  weighedAt: string
  weightKg: number
  type: WeighingType
  bodyConditionScore?: number
  isEstimated?: boolean
  nextWeighingAt?: string
  notes?: string
}

export interface UpdateWeighingRequest {
  weighedAt?: string
  weightKg?: number
  type?: WeighingType
  bodyConditionScore?: number | null
  isEstimated?: boolean
  nextWeighingAt?: string | null
  notes?: string | null
}

export interface BatchWeighingRequest {
  weighedAt: string
  type: WeighingType
  nextWeighingAt?: string
  notes?: string
  items: {
    animalId: string
    weightKg: number
    bodyConditionScore?: number
    isEstimated?: boolean
    notes?: string
  }[]
}

/** Errores por animal de los lotes (400 de /weighings/batch y /health-records/batch). */
export interface BatchItemError {
  animalId: string
  message: string
}

/** Límites de peso del backend (kg, hasta 2 decimales). */
export const WEIGHT_LIMITS = { min: 0.01, max: 999.99 } as const

/** Condición corporal de 1 a 5 en pasos de 0,5. */
export const BODY_CONDITION_SCORES = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]

// ---------- Árbol genealógico (GET /animals/:id/pedigree) ----------
export interface PedigreeTreeNode {
  id: string
  earTag: string | null
  name: string | null
  sex: Sex
  birthDate: string | null
  isExternal: boolean
  status: AnimalStatus
  geneticCategory: GeneticCategory | null
  absidRegistry: string | null
  breedName: string | null
  /** 0 = el animal, 1 = padres, 2 = abuelos... */
  generation: number
  /** null = desconocido. No vienen en la última generación pedida. */
  dam?: PedigreeTreeNode | null
  sire?: PedigreeTreeNode | null
  /** Solo en la última generación: tiene padres registrados (se puede ampliar). */
  hasMoreAncestors?: boolean
}

export interface PedigreeAncestorRef {
  id: string
  earTag: string | null
  name: string | null
}

export interface Pedigree {
  generations: number
  tree: PedigreeTreeNode
  completeness: { generation: number; known: number; possible: number }[]
  repeatedAncestors: (PedigreeAncestorRef & { occurrences: number })[]
  /** null si falta la madre o el padre, o con generations=1. */
  inbreeding: {
    /** 0 a 1 (Wright). */
    coefficient: number
    relationship: string | null
    commonAncestors: (PedigreeAncestorRef & { description: string })[]
  } | null
}

/** Generaciones que se pueden pedir (la API admite de 1 a 6). */
export const PEDIGREE_MIN_GENERATIONS = 2
export const PEDIGREE_MAX_GENERATIONS = 6
export const PEDIGREE_DEFAULT_GENERATIONS = 4

export const GENERATION_LABELS = [
  'Animal',
  'Padres',
  'Abuelos',
  'Bisabuelos',
  'Tatarabuelos',
  '5.ª generación',
  '6.ª generación',
]
