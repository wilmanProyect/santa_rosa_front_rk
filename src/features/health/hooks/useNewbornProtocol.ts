import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { newbornProtocolApi } from '../api/newborn-protocol.api'
import type { ApplyStepRequest, PendingFilters, ProtocolStepInput } from '../types/newborn-protocol.types'
import { healthKeys } from './useHealth'

export const protocolKeys = {
  all: ['newborn-protocol'] as const,
  protocol: () => [...protocolKeys.all, 'protocol'] as const,
  pending: (filters: PendingFilters) => [...protocolKeys.all, 'pending', filters] as const,
  animal: (animalId: string) => [...protocolKeys.all, 'animal', animalId] as const,
}

/** Lo aplicado son registros sanitarios y consumos del inventario: se refresca todo. */
function refreshAfterApply(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: protocolKeys.all }),
    queryClient.invalidateQueries({ queryKey: healthKeys.records }),
    queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  ])
}

export function useNewbornProtocol() {
  return useQuery({ queryKey: protocolKeys.protocol(), queryFn: newbornProtocolApi.get })
}

export function usePendingProtocol(filters: PendingFilters) {
  return useQuery({
    queryKey: protocolKeys.pending(filters),
    queryFn: ({ signal }) => newbornProtocolApi.pending(filters, signal),
    placeholderData: keepPreviousData,
  })
}

export function useAnimalProtocol(animalId: string, enabled = true) {
  return useQuery({
    queryKey: protocolKeys.animal(animalId),
    queryFn: () => newbornProtocolApi.forAnimal(animalId),
    enabled,
  })
}

export function useSetTrackingFrom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => newbornProtocolApi.setTrackingFrom(date),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: protocolKeys.all }),
  })
}

export function useSaveProtocolStep() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Partial<ProtocolStepInput> & { isActive?: boolean } }) =>
      id ? newbornProtocolApi.updateStep(id, body) : newbornProtocolApi.createStep(body as ProtocolStepInput),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: protocolKeys.all }),
  })
}

export function useDeleteProtocolStep() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => newbornProtocolApi.removeStep(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: protocolKeys.all }),
  })
}

export function useApplyProtocol() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ApplyStepRequest) => newbornProtocolApi.apply(body),
    onSuccess: () => refreshAfterApply(queryClient),
  })
}

export function useRemoveProtocolApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => newbornProtocolApi.removeApplication(id),
    onSuccess: () => refreshAfterApply(queryClient),
  })
}
