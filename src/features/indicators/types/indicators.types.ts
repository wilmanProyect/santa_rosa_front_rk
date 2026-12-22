import type {
  AdjustedWeight,
  AgeStage,
  AnimalStatus,
  DeathCause,
  EntryOrigin,
  GeneticCategory,
  GrowthPeak,
  Sex,
  ShowCategory,
  Species,
} from '@/features/animals'
import type { HealthEventType } from '@/features/health'

// ---------- Filtros ----------
export interface SpeciesFilter {
  species?: Species
}

/** Período por días (`YYYY-MM-DD`). Por defecto, el último año hasta hoy. */
export interface PeriodFilters extends SpeciesFilter {
  from?: string
  to?: string
}

/** Período por meses (`YYYY-MM`). Por defecto, los últimos 12 meses; máximo 60. */
export type InventoryFlowFilters = PeriodFilters

export interface GrowthFilters {
  /** Obligatoria: ovinos y caprinos crecen distinto. */
  species: Species
  sex?: Sex
  bornFrom?: string
  bornTo?: string
}

// ---------- Rebaño (GET /indicators/herd) ----------
export interface SexBreakdown<K> {
  key: K
  males: number
  females: number
  total: number
}

export interface HerdIndicators {
  date: string
  total: number
  bySpecies: SexBreakdown<Species>[]
  /** En orden de edad. `key: null`: sin fecha de nacimiento (solo si hay). */
  byStage: SexBreakdown<AgeStage | null>[]
  /** Solo animales desde el destete, en orden de edad. */
  byShowCategory: SexBreakdown<ShowCategory>[]
  /** Solo los grupos con animales; `key: null`: sin categoría. */
  byGeneticCategory: SexBreakdown<GeneticCategory | null>[]
}

// ---------- Inventario (GET /indicators/inventory-flow) ----------
export interface InventoryMonth {
  /** `YYYY-MM` */
  month: string
  /** Existencias el día 1. */
  opening: number
  entries: { total: number; byOrigin: Record<EntryOrigin, number> }
  /** Solo los motivos con salidas. */
  exits: { total: number; byStatus: Partial<Record<Exclude<AnimalStatus, 'ALIVE'>, number>> }
  closing: number
}

export interface InventoryFlow {
  months: InventoryMonth[]
  /** Salidas históricas sin fecha: no se cuentan en ningún mes. */
  excludedWithoutExitDate: number
}

// ---------- Crecimiento (GET /indicators/growth) ----------
export interface NumberStats {
  /** Animales con dato. */
  n: number
  mean: number | null
  min: number | null
  max: number | null
}

export interface GrowthStats {
  animals: number
  birthWeightKg: NumberStats
  weaningWeightKg: NumberStats
  sixMonthsWeightKg: NumberStats
  yearlingWeightKg: NumberStats
  preWeaningDailyGainG: NumberStats
  postWeaningDailyGainG: NumberStats
  /** g/día en el pico de cada animal. */
  peakDailyGainG: NumberStats
  /** Edad (días) en que cada animal tuvo su pico. */
  peakAgeDays: NumberStats
}

export type BirthType = 'SINGLE' | 'TWIN' | 'TRIPLE_OR_MORE' | 'UNKNOWN'

export interface SireRef {
  id: string
  earTag: string | null
  name: string | null
}

export interface GrowthAnimal {
  id: string
  earTag: string | null
  name: string | null
  sex: Sex
  status: AnimalStatus
  birthDate: string
  birthType: BirthType
  sire: SireRef | null
  birthWeightKg: number | null
  weaning: AdjustedWeight | null
  sixMonths: AdjustedWeight | null
  yearling: AdjustedWeight | null
  preWeaningDailyGainG: number | null
  postWeaningDailyGainG: number | null
  peak: GrowthPeak | null
}

/** Etapa en que los animales tuvieron su pico de crecimiento. */
export interface PeakByStage {
  stage: AgeStage
  animals: number
  /** % sobre los animales con pico (ya viene en %, 1 decimal). */
  share: number | null
  meanDailyGainG: number | null
}

export interface GrowthIndicators {
  species: Species
  bornFrom: string
  bornTo: string
  summary: GrowthStats
  bySex: (GrowthStats & { sex: Sex })[]
  byBirthType: (GrowthStats & { birthType: BirthType })[]
  /** De mayor a menor peso al destete; `sire: null`: sin padre. */
  bySire: (GrowthStats & { sire: SireRef | null })[]
  /** En orden de edad; solo etapas con animales. */
  peakByStage: PeakByStage[]
  animals: GrowthAnimal[]
}

// ---------- Mortalidad (GET /indicators/mortality) ----------
export interface MortalityIndicators {
  from: string
  to: string
  deaths: {
    total: number
    /** `cause: null`: sin causa registrada. */
    byCause: { cause: DeathCause | null; total: number }[]
    /** Etapa a la fecha de la muerte. */
    byStage: { stage: AgeStage | null; total: number }[]
    bySex: SexBreakdown<'ALL'>
    /** Todos los meses del período. */
    byMonth: { month: string; total: number }[]
  }
  /** Animales que estuvieron en la cabaña en algún momento del período. */
  exposed: number
  /** % sobre expuestos; null sin expuestos. */
  mortalityRate: number | null
  lost: number
  preWeaning: { born: number; diedBeforeWeaning: number; rate: number | null; stillSuckling: number }
  atBirth: { births: number; offspring: number; stillborn: number; rate: number | null }
}

// ---------- Costos sanitarios (GET /indicators/health-costs) ----------
export interface HealthCostIndicators {
  from: string
  to: string
  totalCost: number
  /** Parte de eventos sin animal (limpieza de corral). */
  generalEventsCost: number
  records: number
  /** Sin costo cargado: el total puede estar subestimado. */
  recordsWithoutCost: number
  costPerAnimal: number | null
  byType: { type: HealthEventType; records: number; cost: number }[]
  /** Solo meses con registros. */
  byMonth: { month: string; cost: number }[]
  /** Los 10 de mayor costo. */
  topProducts: { productId: string; name: string; records: number; cost: number }[]
}

// ---------- Etiquetas ----------
export const BIRTH_TYPE_LABELS: Record<BirthType, string> = {
  SINGLE: 'Simple',
  TWIN: 'Mellizos',
  TRIPLE_OR_MORE: 'Trillizos o más',
  UNKNOWN: 'Sin parto registrado',
}

/** Máximo de meses que acepta /indicators/inventory-flow. */
export const MAX_INVENTORY_MONTHS = 60
