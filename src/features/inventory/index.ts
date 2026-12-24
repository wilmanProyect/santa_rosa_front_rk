// API pública de la feature de inventario: alimentos, medicamentos, herramientas y equipos, con su costo.
export { InventoryPage } from './pages/InventoryPage'
export { InventoryItemPage } from './pages/InventoryItemPage'
export { InventoryMovementsPage } from './pages/InventoryMovementsPage'
export { InventoryCostsPage } from './pages/InventoryCostsPage'
export { INVENTORY_ROUTES } from './routes'
export { inventoryKeys } from './hooks/useInventory'
export { useInventoryAccess } from './lib/inventory'
export type * from './types/inventory.types'
