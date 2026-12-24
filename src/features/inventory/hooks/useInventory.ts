import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { inventoryApi } from '../api/inventory.api'
import type {
  InventoryBatchInput,
  InventoryCostsFilters,
  InventoryItemFilters,
  InventoryItemInput,
  InventoryMovementFilters,
  InventoryMovementInput,
} from '../types/inventory.types'

export const inventoryKeys = {
  all: ['inventory'] as const,
  summary: () => [...inventoryKeys.all, 'summary'] as const,
  items: (filters: InventoryItemFilters) => [...inventoryKeys.all, 'items', filters] as const,
  item: (id: string) => [...inventoryKeys.all, 'item', id] as const,
  movements: (filters: InventoryMovementFilters) => [...inventoryKeys.all, 'movements', filters] as const,
  costs: (filters: InventoryCostsFilters) => [...inventoryKeys.all, 'costs', filters] as const,
}

// ---------- Consultas ----------
export function useInventorySummary() {
  return useQuery({ queryKey: inventoryKeys.summary(), queryFn: inventoryApi.summary })
}

export function useInventoryItems(filters: InventoryItemFilters) {
  return useQuery({
    queryKey: inventoryKeys.items(filters),
    queryFn: ({ signal }) => inventoryApi.items(filters, signal),
    placeholderData: keepPreviousData,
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

// ---------- Cambios ----------
/** Cualquier cambio mueve stock, avisos, historial y costos: se refresca todo el inventario. */
function useInvalidateInventory() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
}

export function useSaveItem() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: InventoryItemInput | Partial<InventoryItemInput> }) =>
      id ? inventoryApi.updateItem(id, body) : inventoryApi.createItem(body as InventoryItemInput),
    onSuccess: invalidate,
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
