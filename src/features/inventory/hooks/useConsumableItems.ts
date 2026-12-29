import { useMemo } from 'react'
import { isConsumable, type InventoryCategory, type InventoryItem } from '../types/inventory.types'
import { useInventoryItems } from './useInventory'

export const CONSUMABLE_CATEGORIES: InventoryCategory[] = ['FEED', 'MEDICINE', 'VET_SUPPLY']

/**
 * Artículos activos que se consumen (alimentos, medicamentos e insumos veterinarios
 * consumibles), por id y agrupados por rubro para un `<select>`.
 */
export function useConsumableItems() {
  const feed = useInventoryItems({
    category: 'FEED',
    status: 'ACTIVE',
    limit: 100,
  })
  const medicine = useInventoryItems({
    category: 'MEDICINE',
    status: 'ACTIVE',
    limit: 100,
  })
  const supplies = useInventoryItems({
    category: 'VET_SUPPLY',
    supplyType: 'CONSUMABLE',
    status: 'ACTIVE',
    limit: 100,
  })
  const pending = feed.isPending || medicine.isPending || supplies.isPending
  const items = useMemo(() => {
    const all = [...(feed.data?.items ?? []), ...(medicine.data?.items ?? []), ...(supplies.data?.items ?? [])]
    return new Map(all.filter((i) => isConsumable(i)).map((i) => [i.id, i]))
  }, [feed.data, medicine.data, supplies.data])
  const groups = useMemo(
    () =>
      CONSUMABLE_CATEGORIES.map((category) => ({
        category,
        items: [...items.values()].filter((i) => i.category === category).sort((a, b) => a.name.localeCompare(b.name)),
      })).filter((g) => g.items.length > 0),
    [items],
  )
  return { items, groups, pending } as {
    items: Map<string, InventoryItem>
    groups: typeof groups
    pending: boolean
  }
}
