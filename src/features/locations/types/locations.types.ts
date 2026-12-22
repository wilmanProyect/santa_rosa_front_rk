import type { Sex, Species } from '@/features/animals'
import type { AuditFields, EntityRef } from '@/shared/types/api.types'

// ---------- Valores fijos ----------
export type LocationType = 'CORRAL' | 'PADDOCK' | 'SHED' | 'OTHER'
export type HerdPurpose =
  | 'GENERAL'
  | 'BREEDING'
  | 'MATERNITY'
  | 'REARING'
  | 'FATTENING'
  | 'SALE'
  | 'QUARANTINE'
  | 'INFIRMARY'
export type GroupStatus = 'OPEN' | 'CLOSED'

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  CORRAL: 'Corral',
  PADDOCK: 'Potrero',
  SHED: 'Galpón',
  OTHER: 'Otro',
}

export const HERD_PURPOSE_LABELS: Record<HerdPurpose, string> = {
  GENERAL: 'General',
  BREEDING: 'Servicio (monta)',
  MATERNITY: 'Parición',
  REARING: 'Recría',
  FATTENING: 'Engorde',
  SALE: 'Venta',
  QUARANTINE: 'Cuarentena',
  INFIRMARY: 'Enfermería',
}

export const GROUP_STATUS_LABELS: Record<GroupStatus, string> = {
  OPEN: 'Abierto',
  CLOSED: 'Cerrado',
}

// ---------- Recursos ----------
/** Animales vivos que están hoy en la ubicación o el lote. */
export interface Occupancy {
  animals: number
  males: number
  females: number
}

export interface Location extends AuditFields {
  id: string
  name: string
  type: LocationType
  purpose: HerdPurpose
  /** null: sin límite definido. */
  capacity: number | null
  description: string | null
  /** false: no admite animales nuevos. */
  isActive: boolean
  /** rate: % de la capacidad; null sin capacidad. */
  occupancy: Occupancy & { rate: number | null }
}

export interface AnimalGroup extends AuditFields {
  id: string
  name: string
  purpose: HerdPurpose
  description: string | null
  openedOn: string
  closedOn: string | null
  status: GroupStatus
  occupancy: Occupancy
}

/** Animal presente en una ubicación o un lote (detalle de cada uno). */
export interface PlacedAnimal {
  id: string
  earTag: string | null
  name: string | null
  species: Species
  sex: Sex
  birthDate: string | null
  location: EntityRef | null
  group: EntityRef | null
  since: string
}

export interface LocationDetail extends Location {
  animals: PlacedAnimal[]
}

export interface AnimalGroupDetail extends AnimalGroup {
  animals: PlacedAnimal[]
}

export interface Movement {
  id: string
  location: EntityRef | null
  group: EntityRef | null
  enteredOn: string
  /** null: es su situación actual. */
  leftOn: string | null
  /** true: lo cerró la salida del animal (muerte, venta...). */
  closedByExit: boolean
  reason: string | null
  createdAt: string
  createdBy: string | null
}

// ---------- Filtros y cuerpos ----------
export interface LocationFilters {
  isActive?: boolean
  purpose?: HerdPurpose
}

export interface AnimalGroupFilters {
  status?: GroupStatus
  purpose?: HerdPurpose
}

export interface CreateLocationRequest {
  name: string
  type?: LocationType
  purpose?: HerdPurpose
  capacity?: number | null
  description?: string
}

export interface UpdateLocationRequest {
  name?: string
  type?: LocationType
  purpose?: HerdPurpose
  capacity?: number | null
  description?: string | null
  isActive?: boolean
}

export interface CreateAnimalGroupRequest {
  name: string
  purpose: HerdPurpose
  description?: string
  /** Por defecto hoy; no futura. */
  openedOn?: string
}

export interface UpdateAnimalGroupRequest {
  name?: string
  purpose?: HerdPurpose
  description?: string | null
  openedOn?: string
}

/**
 * POST /movements. Un solo origen (`animalIds`, `fromLocationId` o `fromGroupId`).
 * En `locationId` y `groupId`: id = cambia, null = quita, omitido = no cambia.
 */
export interface MoveAnimalsRequest {
  animalIds?: string[]
  fromLocationId?: string
  fromGroupId?: string
  locationId?: string | null
  groupId?: string | null
  date?: string
  reason?: string | null
}

export interface MoveResult {
  /** Con un movimiento nuevo o corregido. */
  moved: number
  /** Ya estaban en el destino. */
  unchanged: number
  /** Avisos que no impiden el movimiento (p. ej. capacidad superada): ya se guardó. */
  warnings: string[]
}

/** Máximo de animales por movimiento (lo valida la API). */
export const MAX_ANIMALS_PER_MOVE = 1000
