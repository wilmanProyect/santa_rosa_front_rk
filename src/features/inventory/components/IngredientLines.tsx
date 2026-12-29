import type { Dispatch, SetStateAction } from 'react'
import { formatBs } from '@/shared/lib/format'
import { Button, Icon, SelectField, TextField } from '@/shared/ui'
import type { useConsumableItems } from '../hooks/useConsumableItems'
import { lineQuantity, newIngredient, type IngredientLine } from '../lib/ingredients'
import { formatQuantity } from '../lib/inventory'
import { CATEGORY_LABELS, PRODUCTION_MAX_LINES, UNIT_SHORT } from '../types/inventory.types'

/** Lista editable de insumos (para fórmulas y elaboraciones). */
export function IngredientLines({
  lines,
  setLines,
  catalog,
  outputItemId,
  seeCosts,
  checkStock,
  hint,
}: {
  lines: IngredientLine[]
  setLines: Dispatch<SetStateAction<IngredientLine[]>>
  catalog: ReturnType<typeof useConsumableItems>
  /** Lo que se elabora: no se ofrece como insumo. */
  outputItemId: string
  seeCosts: boolean
  /** Al elaborar: sin stock no se elige y se muestra lo que hay. */
  checkStock: boolean
  hint: string
}) {
  const chosen = new Set(lines.map((l) => l.itemId))
  const update = (key: number, patch: Partial<IngredientLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  return (
    <div className="pen-lines">
      <div className="pen-lines__head">
        <strong>Insumos</strong>
        <span className="muted small">{hint}</span>
      </div>
      {catalog.pending && <p className="muted small">Cargando insumos…</p>}
      {lines.map((line, index) => {
        const item = catalog.items.get(line.itemId)
        const q = lineQuantity(line, item)
        const short = checkStock && item && q !== null && q > item.stock
        return (
          <div key={line.key} className="pen-line">
            <SelectField
              label={`Insumo ${index + 1}`}
              className="pen-line__item"
              value={line.itemId}
              onChange={(e) => update(line.key, { itemId: e.target.value })}
            >
              <option value="">Elija el insumo</option>
              {catalog.groups.map((g) => (
                <optgroup key={g.category} label={CATEGORY_LABELS[g.category]}>
                  {g.items
                    .filter((i) => i.id !== outputItemId)
                    .map((i) => (
                      <option
                        key={i.id}
                        value={i.id}
                        disabled={(checkStock && i.stock <= 0) || (chosen.has(i.id) && i.id !== line.itemId)}
                      >
                        {i.name} — {formatQuantity(i.stock, i.unit)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </SelectField>
            <TextField
              label={`Cantidad${item ? ` (${UNIT_SHORT[item.unit]})` : ''}`}
              className="pen-line__qty"
              inputMode="decimal"
              value={line.quantity}
              onChange={(e) => update(line.key, { quantity: e.target.value })}
              hint={
                short
                  ? `Solo hay ${formatQuantity(item.stock, item.unit)} en stock`
                  : item && q !== null
                    ? (seeCosts && item.averageCost != null && `≈ ${formatBs(q * item.averageCost)}`) ||
                      (checkStock ? `Stock: ${formatQuantity(item.stock, item.unit)}` : undefined)
                    : item && checkStock
                      ? `Stock: ${formatQuantity(item.stock, item.unit)}`
                      : undefined
              }
            />
            <button
              type="button"
              className="icon-btn icon-btn--danger pen-line__remove"
              aria-label={`Quitar el insumo ${index + 1}`}
              title="Quitar"
              disabled={lines.length === 1}
              onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
            >
              <Icon name="trash" />
            </button>
          </div>
        )
      })}
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        disabled={lines.length >= PRODUCTION_MAX_LINES}
        onClick={() => setLines((ls) => [...ls, newIngredient()])}
      >
        Agregar insumo
      </Button>
    </div>
  )
}
