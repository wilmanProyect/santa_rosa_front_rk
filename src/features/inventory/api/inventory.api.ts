import { http, httpFile } from '@/shared/api/http-client'
import type { Paginated } from '@/shared/types/api.types'
import type {
  InventoryBatchInput,
  InventoryCosts,
  InventoryCostsFilters,
  InventoryCustodyInput,
  InventoryItem,
  InventoryItemDetail,
  InventoryItemFilters,
  InventoryItemInput,
  InventoryMovement,
  InventoryMovementFilters,
  InventoryPhoto,
  InventoryReviewInput,
  UploadedInventoryProof,
  InventoryMovementInput,
  InventorySummary,
  AgeFactor,
  AnimalCosts,
  PenConsumptionCreated,
  PenConsumptionDetail,
  PenConsumptionFilters,
  PenConsumptionInput,
  PenConsumptionList,
  PenHeadcount,
  ProductionDetail,
  ProductionFilters,
  ProductionInput,
  ProductionList,
  Recipe,
  RecipeInput,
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

  /** Estado y responsable de un ingreso de herramientas o equipos (inventory:adjust). */
  updateCustody: (id: string, body: InventoryCustodyInput) =>
    http<InventoryItemDetail>(`/inventory/batches/${id}/custody`, { method: 'PATCH', body }),

  /** Fotos (JPG, PNG o WEBP, hasta 15 MB). Herramientas y equipos necesitan una antes del primer ingreso. */
  photos: (itemId: string) => http<InventoryPhoto[]>(`/inventory/items/${itemId}/photos`),

  uploadPhoto: (itemId: string, file: File, description?: string) => {
    const form = new FormData()
    form.append('file', file)
    if (description) form.append('description', description)
    return http<InventoryPhoto>(`/inventory/items/${itemId}/photos`, { method: 'POST', body: form })
  },

  updatePhoto: (id: string, description: string | null) =>
    http<InventoryPhoto[]>(`/inventory/photos/${id}`, { method: 'PATCH', body: { description } }),

  setPrimaryPhoto: (id: string) => http<InventoryPhoto[]>(`/inventory/photos/${id}/primary`, { method: 'PUT' }),

  removePhoto: (id: string) => http<InventoryPhoto[]>(`/inventory/photos/${id}`, { method: 'DELETE' }),

  /** Revisión del estado de un ingreso (inventory:adjust). */
  createReview: (batchId: string, body: InventoryReviewInput) =>
    http<InventoryItemDetail>(`/inventory/batches/${batchId}/reviews`, { method: 'POST', body }),

  removeReview: (id: string) => http<InventoryItemDetail>(`/inventory/reviews/${id}`, { method: 'DELETE' }),

  /** Responsables ya usados, para sugerirlos. */
  responsibles: () => http<string[]>('/inventory/responsibles'),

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

  // Consumo por corral
  penConsumptions: (filters: PenConsumptionFilters, signal?: AbortSignal) =>
    http<PenConsumptionList>('/inventory/pen-consumptions', { query: { ...filters }, signal }),
  penConsumption: (id: string) => http<PenConsumptionDetail>(`/inventory/pen-consumptions/${id}`),
  penHeadcount: (locationId: string, date: string) =>
    http<PenHeadcount>('/inventory/pen-consumptions/headcount', { query: { locationId, date } }),
  createPenConsumption: (body: PenConsumptionInput) =>
    http<PenConsumptionCreated>('/inventory/pen-consumptions', { method: 'POST', body }),
  updatePenConsumption: (id: string, body: { notes?: string | null }) =>
    http<PenConsumptionDetail>(`/inventory/pen-consumptions/${id}`, { method: 'PATCH', body }),
  removePenConsumption: (id: string) => http<void>(`/inventory/pen-consumptions/${id}`, { method: 'DELETE' }),
  ageFactors: () => http<AgeFactor[]>('/inventory/pen-consumptions/age-factors'),
  replaceAgeFactors: (rows: AgeFactor[]) =>
    http<{ rows: AgeFactor[]; consumptions: number }>('/inventory/pen-consumptions/age-factors', {
      method: 'PUT',
      body: { rows: rows.map(({ fromDay, factor, note }) => ({ fromDay, factor, note })) },
    }),
  animalCosts: (animalId: string) => http<AnimalCosts>(`/animals/${animalId}/costs`),
  setPurchaseCost: (animalId: string, purchaseCost: number | null) =>
    http<AnimalCosts>(`/animals/${animalId}/purchase-cost`, { method: 'PUT', body: { purchaseCost } }),

  // Elaboración: fórmulas y elaboraciones
  recipes: (filters: { outputItemId?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ALL' }) =>
    http<Recipe[]>('/inventory/recipes', { query: { ...filters } }),
  recipe: (id: string) => http<Recipe>(`/inventory/recipes/${id}`),
  createRecipe: (body: RecipeInput) => http<Recipe>('/inventory/recipes', { method: 'POST', body }),
  updateRecipe: (id: string, body: Partial<RecipeInput>) =>
    http<Recipe>(`/inventory/recipes/${id}`, { method: 'PATCH', body }),
  removeRecipe: (id: string) => http<void>(`/inventory/recipes/${id}`, { method: 'DELETE' }),
  productions: (filters: ProductionFilters, signal?: AbortSignal) =>
    http<ProductionList>('/inventory/productions', { query: { ...filters }, signal }),
  production: (id: string) => http<ProductionDetail>(`/inventory/productions/${id}`),
  createProduction: (body: ProductionInput) =>
    http<ProductionDetail>('/inventory/productions', { method: 'POST', body }),
  updateProduction: (id: string, body: { notes: string | null }) =>
    http<ProductionDetail>(`/inventory/productions/${id}`, { method: 'PATCH', body }),
  removeProduction: (id: string) => http<void>(`/inventory/productions/${id}`, { method: 'DELETE' }),

  movements: (filters: InventoryMovementFilters, signal?: AbortSignal) =>
    http<Paginated<InventoryMovement>>('/inventory/movements', { query: { ...filters }, signal }),
}
