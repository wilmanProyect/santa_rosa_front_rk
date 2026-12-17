import { http } from '@/shared/api/http-client'
import type {
  GrowthFilters,
  GrowthIndicators,
  HealthCostIndicators,
  HerdIndicators,
  InventoryFlow,
  InventoryFlowFilters,
  MortalityIndicators,
  PeriodFilters,
  SpeciesFilter,
} from '../types/indicators.types'

/** Tablero de indicadores: solo lectura, calculado con los datos ya registrados. */
export const indicatorsApi = {
  herd: (filters: SpeciesFilter, signal?: AbortSignal) =>
    http<HerdIndicators>('/indicators/herd', { query: { ...filters }, signal }),

  inventoryFlow: (filters: InventoryFlowFilters, signal?: AbortSignal) =>
    http<InventoryFlow>('/indicators/inventory-flow', { query: { ...filters }, signal }),

  growth: (filters: GrowthFilters, signal?: AbortSignal) =>
    http<GrowthIndicators>('/indicators/growth', { query: { ...filters }, signal }),

  mortality: (filters: PeriodFilters, signal?: AbortSignal) =>
    http<MortalityIndicators>('/indicators/mortality', { query: { ...filters }, signal }),

  healthCosts: (filters: PeriodFilters, signal?: AbortSignal) =>
    http<HealthCostIndicators>('/indicators/health-costs', { query: { ...filters }, signal }),
}
