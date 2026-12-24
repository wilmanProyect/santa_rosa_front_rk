import { http, httpFile } from '@/shared/api/http-client'
import type { Paginated } from '@/shared/types/api.types'
import type {
  InventoryBatchInput,
  InventoryCosts,
  InventoryCostsFilters,
  InventoryItem,
  InventoryItemDetail,
  InventoryItemFilters,
  InventoryItemInput,
  InventoryMovement,
  InventoryMovementFilters,
  UploadedInventoryProof,
  InventoryMovementInput,
  InventorySummary,
} from '../types/inventory.types'

/** Las compras, los movimientos y los cambios devuelven el artículo actualizado, con sus compras. */
export const inventoryApi = {
  summary: () => http<InventorySummary>('/inventory/summary'),

  costs: (filters: InventoryCostsFilters) => http<InventoryCosts>('/inventory/costs', { query: { ...filters } }),

  items: (filters: InventoryItemFilters, signal?: AbortSignal) =>
    http<Paginated<InventoryItem>>('/inventory/items', { query: { ...filters }, signal }),

  item: (id: string) => http<InventoryItemDetail>(`/inventory/items/${id}`),

  createItem: (body: InventoryItemInput) =>
    http<InventoryItemDetail>('/inventory/items', { method: 'POST', body }),

  updateItem: (id: string, body: Partial<InventoryItemInput>) =>
    http<InventoryItemDetail>(`/inventory/items/${id}`, { method: 'PATCH', body }),

  /** Solo sin compras: con compras, se desactiva. */
  removeItem: (id: string) => http<void>(`/inventory/items/${id}`, { method: 'DELETE' }),

  createBatch: (itemId: string, body: InventoryBatchInput) =>
    http<InventoryItemDetail>(`/inventory/items/${itemId}/batches`, { method: 'POST', body }),

  updateBatch: (id: string, body: Partial<InventoryBatchInput>) =>
    http<InventoryItemDetail>(`/inventory/batches/${id}`, { method: 'PATCH', body }),

  removeBatch: (id: string) => http<InventoryItemDetail>(`/inventory/batches/${id}`, { method: 'DELETE' }),

  /** Sube el comprobante de una compra (PDF, JPG, PNG o WEBP, hasta 10 MB); su `id` va como `proofId`. */
  uploadProof: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return http<UploadedInventoryProof>('/inventory/purchase-proofs', { method: 'POST', body: form })
  },

  proof: (batchId: string) => httpFile(`/inventory/batches/${batchId}/proof`),

  createMovement: (itemId: string, body: InventoryMovementInput) =>
    http<InventoryItemDetail>(`/inventory/items/${itemId}/movements`, { method: 'POST', body }),

  /** Si la salida se repartió entre lotes, anula toda la operación. */
  removeMovement: (id: string) => http<InventoryItemDetail>(`/inventory/movements/${id}`, { method: 'DELETE' }),

  movements: (filters: InventoryMovementFilters, signal?: AbortSignal) =>
    http<Paginated<InventoryMovement>>('/inventory/movements', { query: { ...filters }, signal }),
}
