import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { healthKeys } from '@/features/health'
import { todayIso } from '@/shared/lib/format'
import { inventoryApi } from '../api/inventory.api'
import type {
  InventoryBatchInput,
  InventoryCostsFilters,
  InventoryCustodyInput,
  InventoryItemFilters,
  InventoryItemInput,
  InventoryMovementFilters,
  InventoryMovementInput,
  InventoryReviewInput,
  PenConsumptionFilters,
  ProductionFilters,
  RecipeInput,
} from '../types/inventory.types'

export const inventoryKeys = {
  all: ['inventory'] as const,
  summary: () => [...inventoryKeys.all, 'summary'] as const,
  items: (filters: InventoryItemFilters) => [...inventoryKeys.all, 'items', filters] as const,
  item: (id: string) => [...inventoryKeys.all, 'item', id] as const,
  movements: (filters: InventoryMovementFilters) => [...inventoryKeys.all, 'movements', filters] as const,
  costs: (filters: InventoryCostsFilters) => [...inventoryKeys.all, 'costs', filters] as const,
  responsibles: () => [...inventoryKeys.all, 'responsibles'] as const,
  pens: (filters: PenConsumptionFilters) => [...inventoryKeys.all, 'pens', filters] as const,
  pen: (id: string) => [...inventoryKeys.all, 'pen', id] as const,
  headcount: (locationId: string, date: string) => [...inventoryKeys.all, 'headcount', locationId, date] as const,
  ageFactors: () => [...inventoryKeys.all, 'age-factors'] as const,
  animalCosts: (animalId: string) => [...inventoryKeys.all, 'animal-costs', animalId] as const,
  recipes: (filters: object) => [...inventoryKeys.all, 'recipes', filters] as const,
  productions: (filters: ProductionFilters) => [...inventoryKeys.all, 'productions', filters] as const,
  production: (id: string) => [...inventoryKeys.all, 'production', id] as const,
}

// ---------- Consultas ----------
export function useInventorySummary() {
  return useQuery({ queryKey: inventoryKeys.summary(), queryFn: inventoryApi.summary })
}

export function useInventoryItems(filters: InventoryItemFilters, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.items(filters),
    queryFn: ({ signal }) => inventoryApi.items(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useInventoryItem(id: string | undefined) {
  return useQuery({
    queryKey: inventoryKeys.item(id ?? ''),
    queryFn: () => inventoryApi.item(id!),
    enabled: !!id,
  })
}

export function useInventoryMovements(filters: InventoryMovementFilters, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.movements(filters),
    queryFn: ({ signal }) => inventoryApi.movements(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useInventoryCosts(filters: InventoryCostsFilters, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.costs(filters),
    queryFn: () => inventoryApi.costs(filters),
    enabled: enabled && !!filters.from && !!filters.to,
    placeholderData: keepPreviousData,
  })
}

/** Responsables ya usados en herramientas y equipos, para sugerirlos. */
export function useResponsibles(enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.responsibles(),
    queryFn: inventoryApi.responsibles,
    staleTime: 60_000,
    enabled,
  })
}

// ---------- Cambios ----------
/** Cualquier cambio mueve stock, avisos, historial y costos: se refresca todo el inventario. */
function useInvalidateInventory() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
}

export function useSaveItem() {
  const invalidate = useInvalidateInventory()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: InventoryItemInput | Partial<InventoryItemInput> }) =>
      id ? inventoryApi.updateItem(id, body) : inventoryApi.createItem(body as InventoryItemInput),
    onSuccess: (saved) => {
      // Un medicamento guarda sus datos en el catálogo veterinario.
      if (saved.category === 'MEDICINE') queryClient.invalidateQueries({ queryKey: healthKeys.products })
      return invalidate()
    },
  })
}

export function useDeleteItem() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.removeItem(id), onSuccess: invalidate })
}

export function useSaveBatch() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ itemId, batchId, body }: { itemId: string; batchId?: string; body: InventoryBatchInput }) =>
      batchId ? inventoryApi.updateBatch(batchId, body) : inventoryApi.createBatch(itemId, body),
    onSuccess: invalidate,
  })
}

export function useDeleteBatch() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.removeBatch(id), onSuccess: invalidate })
}

export function useCreateMovement() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: InventoryMovementInput }) =>
      inventoryApi.createMovement(itemId, body),
    onSuccess: invalidate,
  })
}

export function useDeleteMovement() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.removeMovement(id), onSuccess: invalidate })
}

/** Estado y responsable de un ingreso de herramientas o equipos. */
export function useUpdateCustody() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ batchId, body }: { batchId: string; body: InventoryCustodyInput }) =>
      inventoryApi.updateCustody(batchId, body),
    onSuccess: invalidate,
  })
}

/** Fotos: subir, describir, marcar principal y eliminar. */
export function useUploadItemPhoto() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ itemId, file, description }: { itemId: string; file: File; description?: string }) =>
      inventoryApi.uploadPhoto(itemId, file, description),
    onSuccess: invalidate,
  })
}

export function useUpdateItemPhoto() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ id, description }: { id: string; description: string | null }) =>
      inventoryApi.updatePhoto(id, description),
    onSuccess: invalidate,
  })
}

export function useSetPrimaryItemPhoto() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.setPrimaryPhoto(id), onSuccess: invalidate })
}

export function useDeleteItemPhoto() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.removePhoto(id), onSuccess: invalidate })
}

/** Revisiones de herramientas y equipos. */
export function useCreateReview() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ batchId, body }: { batchId: string; body: InventoryReviewInput }) =>
      inventoryApi.createReview(batchId, body),
    onSuccess: invalidate,
  })
}

export function useDeleteReview() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (id: string) => inventoryApi.removeReview(id), onSuccess: invalidate })
}

// ---------- Consumo por corral ----------
export function usePenConsumptions(filters: PenConsumptionFilters, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.pens(filters),
    queryFn: ({ signal }) => inventoryApi.penConsumptions(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function usePenConsumption(id: string | null) {
  return useQuery({
    queryKey: inventoryKeys.pen(id ?? ''),
    queryFn: () => inventoryApi.penConsumption(id!),
    enabled: !!id,
  })
}

/** Animales que había en el corral ese día (para el costo por animal). */
export function usePenHeadcount(locationId: string, date: string) {
  return useQuery({
    queryKey: inventoryKeys.headcount(locationId, date),
    queryFn: () => inventoryApi.penHeadcount(locationId, date),
    enabled: !!locationId && !!date && date <= todayIso(),
  })
}

/** Al registrar se pueden mover animales para cuadrar el corral: se refresca también el rebaño. */
export function useCreatePenConsumption() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: inventoryApi.createPenConsumption,
    onSuccess: (saved) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
        ...(saved.moved.added + saved.moved.removed > 0
          ? [
              queryClient.invalidateQueries({ queryKey: ['locations'] }),
              queryClient.invalidateQueries({ queryKey: ['animal-groups'] }),
              queryClient.invalidateQueries({ queryKey: ['movements'] }),
              queryClient.invalidateQueries({ queryKey: ['animals'] }),
            ]
          : []),
      ]),
  })
}

export function useAgeFactors(enabled = true) {
  return useQuery({ queryKey: inventoryKeys.ageFactors(), queryFn: inventoryApi.ageFactors, enabled })
}

export function useReplaceAgeFactors() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: inventoryApi.replaceAgeFactors,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

/** Costo acumulado del animal (compra + sanidad + alimento). Exige ver costos del inventario. */
export function useAnimalCosts(animalId: string, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.animalCosts(animalId),
    queryFn: () => inventoryApi.animalCosts(animalId),
    enabled: enabled && !!animalId,
  })
}

export function useSetPurchaseCost(animalId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cost: number | null) => inventoryApi.setPurchaseCost(animalId, cost),
    onSuccess: (data) => queryClient.setQueryData(inventoryKeys.animalCosts(animalId), data),
  })
}

export function useUpdatePenConsumption() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; notes?: string | null }) =>
      inventoryApi.updatePenConsumption(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

export function useDeletePenConsumption() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: inventoryApi.removePenConsumption,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

// ---------- Elaboración ----------
export function useRecipes(filters: { outputItemId?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ALL' }, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.recipes(filters),
    queryFn: () => inventoryApi.recipes(filters),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useProductions(filters: ProductionFilters, enabled = true) {
  return useQuery({
    queryKey: inventoryKeys.productions(filters),
    queryFn: ({ signal }) => inventoryApi.productions(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useProduction(id: string | null) {
  return useQuery({
    queryKey: inventoryKeys.production(id ?? ''),
    queryFn: () => inventoryApi.production(id!),
    enabled: !!id,
  })
}

/** Toda mutación de elaboración cambia stock, costos y fórmulas: se refresca el inventario completo. */
function useInventoryMutation<A, R>(fn: (args: A) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

export const useCreateRecipe = () => useInventoryMutation(inventoryApi.createRecipe)
export const useUpdateRecipe = () =>
  useInventoryMutation(({ id, ...body }: Partial<RecipeInput> & { id: string }) => inventoryApi.updateRecipe(id, body))
export const useDeleteRecipe = () => useInventoryMutation(inventoryApi.removeRecipe)
export const useCreateProduction = () => useInventoryMutation(inventoryApi.createProduction)
export const useUpdateProduction = () =>
  useInventoryMutation(({ id, notes }: { id: string; notes: string | null }) =>
    inventoryApi.updateProduction(id, { notes }),
  )
export const useDeleteProduction = () => useInventoryMutation(inventoryApi.removeProduction)
