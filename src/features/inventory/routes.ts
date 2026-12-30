import type { InventoryCategory } from './types/inventory.types'

/** Cada rubro es un inventario aparte, con su página y su ítem en el menú. */
export const INVENTORY_CATEGORY_SLUGS: Record<InventoryCategory, string> = {
  FEED: 'alimentos',
  MEDICINE: 'medicamentos',
  VET_SUPPLY: 'insumos-veterinarios',
  TOOL: 'herramientas',
  EQUIPMENT: 'equipos',
  OTHER: 'otros-bienes',
}

export const INVENTORY_ROUTES = {
  /** Todo el inventario: resumen, avisos y todos los rubros. */
  list: '/inventario',
  category: (category: InventoryCategory) => `/inventario/${INVENTORY_CATEGORY_SLUGS[category]}`,
  detail: (id: string) => `/inventario/articulos/${id}`,
  detailPattern: '/inventario/articulos/:itemId',
  movements: '/inventario/movimientos',
  costs: '/inventario/costos',
  pens: '/inventario/por-corral',
  production: '/inventario/elaboracion',
} as const
