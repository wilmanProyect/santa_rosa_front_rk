export const INVENTORY_ROUTES = {
  list: '/inventario',
  detail: (id: string) => `/inventario/articulos/${id}`,
  detailPattern: '/inventario/articulos/:itemId',
  movements: '/inventario/movimientos',
  costs: '/inventario/costos',
  pens: '/inventario/por-corral',
  production: '/inventario/elaboracion',
} as const
