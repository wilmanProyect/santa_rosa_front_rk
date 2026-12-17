import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { indicatorsApi } from '../api/indicators.api'
import type { GrowthFilters, InventoryFlowFilters, PeriodFilters, SpeciesFilter } from '../types/indicators.types'

export const indicatorsKeys = {
  all: ['indicators'] as const,
  herd: (filters: SpeciesFilter) => [...indicatorsKeys.all, 'herd', filters] as const,
  inventoryFlow: (filters: InventoryFlowFilters) => [...indicatorsKeys.all, 'inventory-flow', filters] as const,
  growth: (filters: GrowthFilters) => [...indicatorsKeys.all, 'growth', filters] as const,
  mortality: (filters: PeriodFilters) => [...indicatorsKeys.all, 'mortality', filters] as const,
  healthCosts: (filters: PeriodFilters) => [...indicatorsKeys.all, 'health-costs', filters] as const,
}

// `enabled: false` cuando el formulario tiene un período inválido (no se consulta).
// Al cambiar un filtro se mantiene la respuesta anterior en pantalla hasta que llega la nueva.

export function useHerdIndicators(filters: SpeciesFilter) {
  return useQuery({
    queryKey: indicatorsKeys.herd(filters),
    queryFn: ({ signal }) => indicatorsApi.herd(filters, signal),
    placeholderData: keepPreviousData,
  })
}

export function useInventoryFlow(filters: InventoryFlowFilters, enabled = true) {
  return useQuery({
    queryKey: indicatorsKeys.inventoryFlow(filters),
    queryFn: ({ signal }) => indicatorsApi.inventoryFlow(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useGrowthIndicators(filters: GrowthFilters, enabled = true) {
  return useQuery({
    queryKey: indicatorsKeys.growth(filters),
    queryFn: ({ signal }) => indicatorsApi.growth(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useMortalityIndicators(filters: PeriodFilters, enabled = true) {
  return useQuery({
    queryKey: indicatorsKeys.mortality(filters),
    queryFn: ({ signal }) => indicatorsApi.mortality(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useHealthCostIndicators(filters: PeriodFilters, enabled = true) {
  return useQuery({
    queryKey: indicatorsKeys.healthCosts(filters),
    queryFn: ({ signal }) => indicatorsApi.healthCosts(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}
