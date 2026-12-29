export const HEALTH_ROUTES = {
  records: '/sanidad',
  batch: '/sanidad/aplicacion-masiva',
  /** Evento con varias aplicaciones. `animalId` lo precarga (desde la ficha). */
  event: '/sanidad/evento',
  eventFor: (animalId: string) => `/sanidad/evento?animal=${animalId}`,
  products: '/productos-veterinarios',
  /** Protocolo de recién nacidos. `estado` filtra los pendientes (OVERDUE, TODAY, UPCOMING). */
  protocol: '/sanidad/protocolo-crias',
  protocolPending: (status?: string) => `/sanidad/protocolo-crias${status ? `?estado=${status}` : ''}`,
} as const
