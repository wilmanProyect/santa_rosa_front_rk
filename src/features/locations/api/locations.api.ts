import { animalsApi, type AnimalSummary } from '@/features/animals'
import { http } from '@/shared/api/http-client'
import type {
  AnimalGroup,
  AnimalGroupDetail,
  AnimalGroupFilters,
  CreateAnimalGroupRequest,
  CreateLocationRequest,
  Location,
  LocationDetail,
  LocationFilters,
  Movement,
  MoveAnimalsRequest,
  MoveResult,
  UpdateAnimalGroupRequest,
  UpdateLocationRequest,
} from '../types/locations.types'

export const locationsApi = {
  list: (filters: LocationFilters = {}, signal?: AbortSignal) =>
    http<Location[]>('/locations', { query: { ...filters }, signal }),

  get: (id: string) => http<LocationDetail>(`/locations/${id}`),

  create: (body: CreateLocationRequest) => http<Location>('/locations', { method: 'POST', body }),

  update: (id: string, body: UpdateLocationRequest) =>
    http<LocationDetail>(`/locations/${id}`, { method: 'PATCH', body }),

  remove: (id: string) => http<void>(`/locations/${id}`, { method: 'DELETE' }),
}

export const animalGroupsApi = {
  list: (filters: AnimalGroupFilters = {}, signal?: AbortSignal) =>
    http<AnimalGroup[]>('/animal-groups', { query: { ...filters }, signal }),

  get: (id: string) => http<AnimalGroupDetail>(`/animal-groups/${id}`),

  create: (body: CreateAnimalGroupRequest) => http<AnimalGroup>('/animal-groups', { method: 'POST', body }),

  update: (id: string, body: UpdateAnimalGroupRequest) =>
    http<AnimalGroup>(`/animal-groups/${id}`, { method: 'PATCH', body }),

  /** El lote debe estar vacío (409 si tiene animales). */
  close: (id: string, date?: string) =>
    http<AnimalGroup>(`/animal-groups/${id}/close`, { method: 'POST', body: date ? { date } : {} }),

  reopen: (id: string) => http<AnimalGroup>(`/animal-groups/${id}/reopen`, { method: 'POST' }),

  remove: (id: string) => http<void>(`/animal-groups/${id}`, { method: 'DELETE' }),
}

export const movementsApi = {
  /** Todos o ninguno: un 400 lista los animales con problema. */
  move: (body: MoveAnimalsRequest) => http<MoveResult>('/movements', { method: 'POST', body }),

  history: (animalId: string) => http<Movement[]>(`/animals/${animalId}/movements`),

  /** Deshace el movimiento actual; devuelve el historial actualizado. */
  undoCurrent: (animalId: string) =>
    http<Movement[]>(`/animals/${animalId}/movements/current`, { method: 'DELETE' }),
}

/**
 * Animales vivos que hoy están en una ubicación o un lote, con el resumen completo del listado
 * (lo necesitan la jornada de pesaje y la aplicación sanitaria). Recorre todas las páginas.
 */
export async function fetchPlacedAnimals(filter: { locationId: string } | { groupId: string }): Promise<AnimalSummary[]> {
  const limit = 100
  const items: AnimalSummary[] = []
  for (let page = 1; ; page++) {
    const result = await animalsApi.list({ ...filter, status: 'ALIVE', isExternal: false, page, limit })
    items.push(...result.items)
    if (items.length >= result.total || result.items.length < limit) return items
  }
}
