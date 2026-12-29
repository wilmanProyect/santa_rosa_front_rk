import type { InventoryItem, InventoryUnit } from '../types/inventory.types'
import { formatQuantity, parseQuantity } from './inventory'

// Líneas de insumos de una fórmula o una elaboración (formularios).

export interface IngredientLine {
  key: number
  itemId: string
  quantity: string
}

let nextKey = 1
export const newIngredient = (itemId = '', quantity = ''): IngredientLine => ({
  key: nextKey++,
  itemId,
  quantity,
})

/** "12,5" para un campo de texto. */
export const quantityText = (value: number) => String(Math.round(value * 1000) / 1000).replace('.', ',')

/** Cantidad válida de una línea, o null. */
export function lineQuantity(line: IngredientLine, item: InventoryItem | undefined): number | null {
  if (!item) return null
  const q = parseQuantity(line.quantity, item.unit)
  return typeof q === 'number' ? q : null
}

/** Costo al costo promedio de los insumos; `complete` falso si a alguno le falta dato. */
export function estimateCost(lines: IngredientLine[], items: Map<string, InventoryItem>) {
  return lines.reduce(
    (acc, line) => {
      const item = items.get(line.itemId)
      const q = lineQuantity(line, item)
      if (!item || q === null || item.averageCost == null) return { ...acc, complete: false }
      return { ...acc, total: acc.total + q * item.averageCost }
    },
    { total: 0, complete: true },
  )
}

/** Suma de los insumos si todos van en `unit`; si no, null. */
export function sumInUnit(lines: IngredientLine[], items: Map<string, InventoryItem>, unit: InventoryUnit | undefined) {
  if (!unit) return null
  let total = 0
  for (const line of lines) {
    const item = items.get(line.itemId)
    const q = lineQuantity(line, item)
    if (!item || q === null || item.unit !== unit) return null
    total += q
  }
  return Math.round(total * 1000) / 1000
}

/**
 * Valida las líneas: devuelve el cuerpo para la API o el primer error con el nombre del insumo.
 * `checkStock`: no pedir más de lo que hay (al elaborar).
 */
export function validateIngredients(
  lines: IngredientLine[],
  items: Map<string, InventoryItem>,
  outputItemId: string,
  checkStock: boolean,
): { itemId: string; quantity: number }[] | string {
  const body: { itemId: string; quantity: number }[] = []
  for (const [i, line] of lines.entries()) {
    const item = items.get(line.itemId)
    if (!item) return `Insumo ${i + 1}: elija el insumo.`
    if (item.id === outputItemId) return `${item.name} es lo que se elabora: no puede ser insumo de sí mismo.`
    const q = parseQuantity(line.quantity, item.unit)
    if (typeof q === 'string') return `${item.name}: ${q}.`
    if (checkStock && q > item.stock) return `${item.name}: hay ${formatQuantity(item.stock, item.unit)} en stock.`
    if (body.some((b) => b.itemId === item.id))
      return `${item.name} está repetido: junte sus cantidades en una sola línea.`
    body.push({ itemId: item.id, quantity: q })
  }
  return body
}
