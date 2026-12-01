export const HEALTH_ROUTES = {
  records: '/sanidad',
  batch: '/sanidad/aplicacion-masiva',
  /** Evento con varias aplicaciones. `animalId` lo precarga (desde la ficha). */
  event: '/sanidad/evento',
  eventFor: (animalId: string) => `/sanidad/evento?animal=${animalId}`,
  products: '/productos-veterinarios',
} as const
