import { http } from '@/shared/api/http-client'
import type {
  AnimalProtocol,
  ApplyStepRequest,
  ApplyStepResponse,
  NewbornProtocol,
  PendingFilters,
  PendingList,
  ProtocolStep,
  ProtocolStepInput,
} from '../types/newborn-protocol.types'

/** Protocolo de recién nacidos: pasos por edad, pendientes y lo aplicado u omitido. */
export const newbornProtocolApi = {
  get: () => http<NewbornProtocol>('/newborn-protocol'),
  setTrackingFrom: (trackingFrom: string) =>
    http<NewbornProtocol>('/newborn-protocol/settings', { method: 'PUT', body: { trackingFrom } }),
  createStep: (body: ProtocolStepInput) =>
    http<ProtocolStep>('/newborn-protocol/steps', { method: 'POST', body }),
  updateStep: (id: string, body: Partial<ProtocolStepInput> & { isActive?: boolean }) =>
    http<ProtocolStep>(`/newborn-protocol/steps/${id}`, { method: 'PATCH', body }),
  removeStep: (id: string) => http<void>(`/newborn-protocol/steps/${id}`, { method: 'DELETE' }),
  pending: (filters: PendingFilters, signal?: AbortSignal) =>
    http<PendingList>('/newborn-protocol/pending', { query: { ...filters }, signal }),
  forAnimal: (animalId: string) => http<AnimalProtocol>(`/newborn-protocol/animals/${animalId}`),
  apply: (body: ApplyStepRequest) =>
    http<ApplyStepResponse>('/newborn-protocol/apply', { method: 'POST', body }),
  removeApplication: (id: string) =>
    http<void>(`/newborn-protocol/applications/${id}`, { method: 'DELETE' }),
}
