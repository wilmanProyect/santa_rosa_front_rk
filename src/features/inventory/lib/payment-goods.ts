import type { ProductCategory } from '@/features/health'
import { parseQuantity, toStockQuantity } from './inventory'
import {
  PACKAGES,
  PURCHASE_UNIT_NAMES,
  isConsumable,
  isDurable,
  type AssetCondition,
  type InventoryCategory,
  type InventoryItem,
  type InventoryUnit,
  type PaymentGoodInput,
  type PurchaseUnit,
  type VetSupplyType,
} from '../types/inventory.types'

/** Bien de un pago en especie mientras se escribe. */
export interface GoodDraft {
  key: string
  /** Artículo del inventario elegido; null: se crea uno nuevo con los datos de abajo. */
  item: Pick<InventoryItem, 'id' | 'name' | 'category' | 'unit' | 'supplyType' | 'stock'> | null
  isNew: boolean
  category: InventoryCategory
  name: string
  unit: InventoryUnit
  supplyType: VetSupplyType | ''
  productCategory: ProductCategory | ''
  quantity: string
  purchaseUnit: PurchaseUnit
  kgPerUnit: string
  value: string
  expiresOn: string
  condition: AssetCondition
  notes: string
}

let nextKey = 0
export const emptyGood = (): GoodDraft => ({
  key: `good-${++nextKey}`,
  item: null,
  isNew: false,
  category: 'FEED',
  name: '',
  unit: 'KG',
  supplyType: '',
  productCategory: '',
  quantity: '',
  purchaseUnit: 'KG',
  kgPerUnit: '',
  value: '',
  expiresOn: '',
  condition: 'GOOD',
  notes: '',
})

/** Lo que el bien necesita del artículo (elegido o nuevo). */
export function goodItem(d: GoodDraft) {
  return d.item ?? { category: d.category, unit: d.unit, supplyType: d.supplyType || null }
}

const valueOf = (text: string): number | null => {
  const clean = text.trim().replace(',', '.')
  return /^\d+(\.\d{1,2})?$/.test(clean) && Number(clean) > 0 ? Number(clean) : null
}

/** Suma de los valores escritos (los que no son válidos cuentan 0). */
export function goodsTotal(drafts: GoodDraft[]): number {
  return Math.round(drafts.reduce((sum, d) => sum + (valueOf(d.value) ?? 0) * 100, 0)) / 100
}

/** Lo que falta o está mal en los bienes; null si se pueden enviar. */
export function goodsProblem(drafts: GoodDraft[], paidOn: string): string | null {
  if (drafts.length === 0) return 'Agregue los productos o bienes que entrega el cliente.'
  for (const [i, d] of drafts.entries()) {
    const label = drafts.length > 1 ? `Bien ${i + 1}` : 'El bien'
    if (!d.item && !d.isNew) return `${label}: elija un artículo del inventario o cree uno nuevo.`
    const item = goodItem(d)
    if (d.isNew) {
      if (!d.name.trim()) return `${label}: escriba el nombre del artículo nuevo.`
      if (d.category === 'VET_SUPPLY' && !d.supplyType) return `${label}: elija el tipo de insumo veterinario.`
      if (d.category === 'MEDICINE' && !d.productCategory) return `${label}: elija la categoría del medicamento.`
    }
    const name = d.item?.name ?? d.name.trim()
    const byPackage = item.unit === 'KG' && PACKAGES.has(d.purchaseUnit)
    const qty = parseQuantity(d.quantity, byPackage || d.purchaseUnit === item.unit ? (d.purchaseUnit as InventoryUnit) : 'KG')
    if (typeof qty === 'string') return `${name}: cantidad: ${qty}.`
    const perUnit = byPackage ? parseQuantity(d.kgPerUnit, 'KG') : null
    if (typeof perUnit === 'string') return `${name}: kg por ${PURCHASE_UNIT_NAMES[d.purchaseUnit][0]}: ${perUnit}.`
    const stock = toStockQuantity(item.unit, d.purchaseUnit, qty, perUnit)
    if (typeof stock === 'string') return `${name}: ${stock}.`
    if (valueOf(d.value) === null) return `${name}: escriba el valor acordado (mayor a 0, hasta 2 decimales).`
    if (item.category === 'MEDICINE' && !d.expiresOn) return `${name}: indique el vencimiento del medicamento.`
    if (d.expiresOn && d.expiresOn <= paidOn) return `${name}: el vencimiento debe ser posterior a la fecha del pago.`
  }
  const names = drafts.map((d) => d.item?.id ?? `${d.category}:${d.name.trim().toLowerCase()}`)
  if (new Set(names).size !== names.length) return 'Hay un producto o bien repetido: súmelo en una sola línea.'
  return null
}

/** Cuerpo de los bienes para la API (después de `goodsProblem`). */
export function goodsBody(drafts: GoodDraft[]): PaymentGoodInput[] {
  return drafts.map((d) => {
    const item = goodItem(d)
    const byPackage = item.unit === 'KG' && PACKAGES.has(d.purchaseUnit)
    return {
      itemId: d.item?.id,
      item: d.item
        ? undefined
        : {
            category: d.category,
            supplyType: d.category === 'VET_SUPPLY' ? (d.supplyType as VetSupplyType) : null,
            name: d.name.trim(),
            unit: d.unit,
            description: null,
            minStock: null,
            medicine: d.category === 'MEDICINE' ? { category: d.productCategory as ProductCategory } : undefined,
          },
      purchaseQuantity: Number(d.quantity.trim().replace(',', '.')),
      purchaseUnit: d.purchaseUnit,
      kgPerUnit: byPackage ? Number(d.kgPerUnit.trim().replace(',', '.')) : null,
      value: valueOf(d.value)!,
      expiresOn: isConsumable(item) && d.expiresOn ? d.expiresOn : null,
      condition: isDurable(item) ? d.condition : null,
      notes: d.notes.trim() || null,
    }
  })
}

