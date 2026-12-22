export const SALES_ROUTES = {
  list: '/ventas',
  create: '/ventas/nueva',
  detail: (id: string) => `/ventas/${id}`,
  detailPattern: '/ventas/:saleId',
  offers: '/oferta',
  reservations: '/reservas',
  customers: '/clientes',
  customerDetail: (id: string) => `/clientes/${id}`,
  customerDetailPattern: '/clientes/:customerId',
  /** `?tab=vendedores` (por defecto, comisiones). */
  commissions: '/comisiones',
  report: '/reporte-ventas',
  exchangeRates: '/tipo-de-cambio',
} as const

/** Estado de navegación hacia Nueva venta: qué animales y cliente ya vienen elegidos. */
export interface NewSalePreset {
  animalIds?: string[]
  customer?: { id: string; name: string }
}

/** Estado de navegación hacia la ficha de una venta recién guardada. */
export interface SaleCreatedState {
  created?: boolean
  warnings?: string[]
}
