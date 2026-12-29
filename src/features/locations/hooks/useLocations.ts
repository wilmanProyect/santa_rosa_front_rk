import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { animalsKeys } from '@/features/animals'
import { animalGroupsApi, locationsApi, movementsApi } from '../api/locations.api'
import type {
  AnimalGroupFilters,
  CreateAnimalGroupRequest,
  CreateLocationRequest,
  LocationFilters,
  MoveAnimalsRequest,
  UpdateAnimalGroupRequest,
  UpdateLocationRequest,
} from '../types/locations.types'

export const locationsKeys = {
  all: ['locations'] as const,
  list: (filters: LocationFilters) => [...locationsKeys.all, 'list', filters] as const,
  detail: (id: string) => [...locationsKeys.all, 'detail', id] as const,
}

export const animalGroupsKeys = {
  all: ['animal-groups'] as const,
  list: (filters: AnimalGroupFilters) => [...animalGroupsKeys.all, 'list', filters] as const,
  detail: (id: string) => [...animalGroupsKeys.all, 'detail', id] as const,
}

export const movementsKeys = {
  all: ['movements'] as const,
  history: (animalId: string) => [...movementsKeys.all, animalId] as const,
}

// ---------- Consultas ----------
export function useLocations(filters: LocationFilters = {}) {
  return useQuery({
    queryKey: locationsKeys.list(filters),
    queryFn: ({ signal }) => locationsApi.list(filters, signal),
  })
}

export function useLocation(id: string | undefined) {
  return useQuery({
    queryKey: locationsKeys.detail(id ?? ''),
    queryFn: () => locationsApi.get(id!),
    enabled: !!id,
  })
}

export function useAnimalGroups(filters: AnimalGroupFilters = {}) {
  return useQuery({
    queryKey: animalGroupsKeys.list(filters),
    queryFn: ({ signal }) => animalGroupsApi.list(filters, signal),
  })
}

export function useAnimalGroup(id: string | undefined) {
  return useQuery({
    queryKey: animalGroupsKeys.detail(id ?? ''),
    queryFn: () => animalGroupsApi.get(id!),
    enabled: !!id,
  })
}

export function useMovements(animalId: string) {
  return useQuery({
    queryKey: movementsKeys.history(animalId),
    queryFn: () => movementsApi.history(animalId),
  })
}

// ---------- Cambios ----------
/**
 * Un movimiento cambia la ocupación de ubicaciones y lotes, la situación de los animales
 * (listado y ficha) y su historial: se refresca todo eso.
 */
function useInvalidateHerd() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: locationsKeys.all }),
      queryClient.invalidateQueries({ queryKey: animalGroupsKeys.all }),
      queryClient.invalidateQueries({ queryKey: movementsKeys.all }),
      queryClient.invalidateQueries({ queryKey: animalsKeys.all }),
      // El reparto del consumo por corral (y el costo de cada animal) depende de dónde estuvo.
      queryClient.invalidateQueries({ queryKey: ['inventory'] }),
    ])
}

export function useCreateLocation() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (body: CreateLocationRequest) => locationsApi.create(body), onSuccess: invalidate })
}

export function useUpdateLocation() {
  const invalidate = useInvalidateHerd()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateLocationRequest }) => locationsApi.update(id, body),
    onSuccess: invalidate,
  })
}

export function useDeleteLocation() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (id: string) => locationsApi.remove(id), onSuccess: invalidate })
}

export function useCreateAnimalGroup() {
  const invalidate = useInvalidateHerd()
  return useMutation({
    mutationFn: (body: CreateAnimalGroupRequest) => animalGroupsApi.create(body),
    onSuccess: invalidate,
  })
}

export function useUpdateAnimalGroup() {
  const invalidate = useInvalidateHerd()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateAnimalGroupRequest }) => animalGroupsApi.update(id, body),
    onSuccess: invalidate,
  })
}

export function useCloseAnimalGroup() {
  const invalidate = useInvalidateHerd()
  return useMutation({
    mutationFn: ({ id, date }: { id: string; date?: string }) => animalGroupsApi.close(id, date),
    onSuccess: invalidate,
  })
}

export function useReopenAnimalGroup() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (id: string) => animalGroupsApi.reopen(id), onSuccess: invalidate })
}

export function useDeleteAnimalGroup() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (id: string) => animalGroupsApi.remove(id), onSuccess: invalidate })
}

export function useMoveAnimals() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (body: MoveAnimalsRequest) => movementsApi.move(body), onSuccess: invalidate })
}

export function useUndoMovement() {
  const invalidate = useInvalidateHerd()
  return useMutation({ mutationFn: (animalId: string) => movementsApi.undoCurrent(animalId), onSuccess: invalidate })
}
