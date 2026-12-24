import { useAuth } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import {
  KG_PER,
  PACKAGES,
  PURCHASE_UNIT_NAMES,
  UNIT_SHORT,
  WHOLE_UNITS,
  type InventoryUnit,
  type PurchaseUnit,
} from '../types/inventory.types'

/** Qué puede hacer el usuario en el inventario. */
export function useInventoryAccess() {
  const { can } = useAuth()
  const seeCosts = can(PERMISSIONS.INVENTORY_READ_COSTS)
  return {
    read: can(PERMISSIONS.INVENTORY_READ),
    /** Montos: valor del stock, costo de compras y salidas, reporte de costos. */
    seeCosts,
    manage: can(PERMISSIONS.INVENTORY_MANAGE),
    purchase: can(PERMISSIONS.INVENTORY_PURCHASE) && seeCosts,
    /** Consumos. */
    move: can(PERMISSIONS.INVENTORY_MOVE),
    /** Ajustes y bajas. */
    adjust: can(PERMISSIONS.INVENTORY_ADJUST),
  }
}

const quantityFormat = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 3 })

/** "12,5 kg", "3 bolsas". */
export function formatQuantity(value: number, unit: InventoryUnit): string {
  return `${quantityFormat.format(value)} ${UNIT_SHORT[unit]}`
}

/** Número escrito por el usuario, con coma o punto decimal y hasta `decimals` decimales. */
function parseDecimal(text: string, decimals: number): number | null {
  const clean = text.trim().replace(',', '.')
  return new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(clean) ? Number(clean) : null
}

/** Cantidad escrita por el usuario. Devuelve el número o un mensaje de error. */
export function parseQuantity(text: string, unit: InventoryUnit): number | string {
  if (text.trim() === '') return 'Indique una cantidad'
  const value = parseDecimal(text, 3)
  if (value === null) return 'Número no válido (hasta 3 decimales)'
  if (value <= 0) return 'Debe ser mayor a 0'
  if (WHOLE_UNITS.has(unit) && !Number.isInteger(value)) return `En ${UNIT_SHORT[unit]} la cantidad debe ser entera`
  if (value > 10_000_000) return 'Cantidad demasiado grande'
  return value
}

/** Monto total: 0 o más, hasta 2 decimales. */
export function parseAmount(text: string): number | string {
  if (text.trim() === '') return 'Indique el monto total'
  const value = parseDecimal(text, 2)
  if (value === null) return 'Número no válido (hasta 2 decimales)'
  if (value > 100_000_000) return 'Monto demasiado grande'
  return value
}

/** "2 quintales", "10 bolsas de 40 kg", "500 ml". */
export function formatPurchase(quantity: number, unit: PurchaseUnit, kgPerUnit: number | null): string {
  const [one, many] = PURCHASE_UNIT_NAMES[unit]
  const base = `${quantityFormat.format(quantity)} ${quantity === 1 ? one : many}`
  return kgPerUnit ? `${base} de ${quantityFormat.format(kgPerUnit)} kg` : base
}

/**
 * Lo que entra al stock, en la unidad del artículo (igual que la API). Devuelve el número o un
 * mensaje de error.
 */
export function toStockQuantity(
  itemUnit: InventoryUnit,
  unit: PurchaseUnit,
  quantity: number,
  kgPerUnit: number | null,
): number | string {
  if (unit === itemUnit) return quantity
  if (itemUnit !== 'KG') return `Este artículo se compra en ${UNIT_SHORT[itemUnit]}`
  if (PACKAGES.has(unit)) {
    if (!Number.isInteger(quantity)) return `En ${PURCHASE_UNIT_NAMES[unit][1]} la cantidad debe ser entera`
    if (!kgPerUnit) return `Indique cuántos kg trae cada ${PURCHASE_UNIT_NAMES[unit][0]}`
    return Math.round(quantity * kgPerUnit * 1000) / 1000
  }
  const factor = KG_PER[unit]
  if (factor === undefined) return 'Medida no válida'
  const kg = Math.round(quantity * factor * 1000) / 1000
  return kg > 0 ? kg : 'La cantidad es demasiado chica'
}

/** Costo unitario: hasta 4 decimales, pero con al menos 2. */
export function formatUnitCost(value: number): string {
  const [int, dec = ''] = String(Math.round(value * 10_000) / 10_000).split('.')
  const decimals = dec.length <= 2 ? dec.padEnd(2, '0') : dec.slice(0, 4)
  return `Bs ${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimals}`
}
