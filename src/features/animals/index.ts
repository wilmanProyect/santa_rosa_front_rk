// API pública de la feature de animales (incluye catálogos de razas/colores y fotos).
export { AnimalsPage } from './pages/AnimalsPage'
export { AnimalDetailPage, type AnimalExtraTab } from './pages/AnimalDetailPage'
export { WeighingBatchPage } from './pages/WeighingBatchPage'
export { AnimalFormPage } from './pages/AnimalFormPage'
export { CatalogsPage } from './pages/CatalogsPage'
export { ANIMALS_ROUTES } from './routes'
export { ParentPicker as AnimalPicker } from './components/ParentPicker'
export { AnimalThumb } from './components/AnimalThumb'
export { IssueCertificateButton } from './components/IssueCertificateButton'
export { parsePrice } from './lib/animal-form'
export { animalLabel } from './lib/animal-label'
export { formatPeak, formatPeakAge, formatPeakRange } from './lib/animal-age'
export { GeneticCategoryText } from './components/GeneticCategory'
export { geneticCategoryShort } from './lib/genetic-category'
export { AnimalFlags, AnimalStatusBadge } from './components/AnimalBadges'
export { useAnimal, useAnimals, animalsKeys } from './hooks/useAnimals'
export { useBreeds, useColors } from './hooks/useCatalogs'
export { useWeighings } from './hooks/useWeighings'
export { WeighingFormDialog } from './components/weighings/WeighingFormDialog'
export { animalsApi, catalogsApi, photosApi, weighingsApi } from './api/animals.api'
export {
  AGE_STAGE_LABELS,
  ANIMAL_ERROR_CODES,
  ANIMAL_STATUS_LABELS,
  DEATH_CAUSE_LABELS,
  DEATH_CAUSES,
  ENTRY_ORIGIN_LABELS,
  GENETIC_CATEGORY_LABELS,
  SHOW_CATEGORY_LABELS,
  SEX_LABELS,
  SPECIES_LABELS,
  WEIGHT_LIMITS,
} from './types/animal.types'
export type * from './types/animal.types'
