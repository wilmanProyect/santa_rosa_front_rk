// API pública de la feature de sanidad: productos veterinarios, registro sanitario y recordatorios.
export { HealthRecordsPage } from './pages/HealthRecordsPage'
export { HealthBatchPage, HealthEventPage, type LoadAnimalsSlot } from './pages/HealthEventPage'
export { VeterinaryProductsPage } from './pages/VeterinaryProductsPage'
export { NewbornProtocolPage } from './pages/NewbornProtocolPage'
export { AnimalHealthPanel } from './components/AnimalHealthPanel'
export { RemindersCard } from './components/RemindersCard'
export { HealthRecordDialog, type HealthAnimalContext } from './components/HealthRecordDialog'
export { HEALTH_ROUTES } from './routes'
export { healthKeys, useProducts } from './hooks/useHealth'
export {
  DOSAGE_FORM_LABELS,
  DOSE_UNIT_LABELS,
  HEALTH_EVENT_LABELS,
  PRODUCT_CATEGORY_LABELS,
  ROUTE_LABELS,
} from './types/health.types'
export type * from './types/health.types'
