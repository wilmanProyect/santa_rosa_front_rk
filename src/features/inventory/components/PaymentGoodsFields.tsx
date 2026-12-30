import { useState } from 'react'
import { PRODUCT_CATEGORY_LABELS, type ProductCategory } from '@/features/health'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { todayIso } from '@/shared/lib/format'
import { Button, Icon, SelectField, TextField } from '@/shared/ui'
import { useInventoryItems } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, toStockQuantity } from '../lib/inventory'
import { emptyGood, goodItem, goodsTotal, type GoodDraft } from '../lib/payment-goods'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITIONS,
  KG_PURCHASE_UNITS,
  PACKAGES,
  PURCHASE_UNIT_LABELS,
  PURCHASE_UNIT_NAMES,
  SUPPLY_TYPE_LABELS,
  SUPPLY_TYPES,
  UNIT_LABELS,
  UNITS,
  isConsumable,
  isDurable,
  type AssetCondition,
  type InventoryCategory,
  type InventoryItem,
  type InventoryUnit,
  type PurchaseUnit,
  type VetSupplyType,
} from '../types/inventory.types'
import '../pages/inventory.css'

/** Unidad sugerida para un artículo nuevo de cada rubro. */
const DEFAULT_UNIT: Record<InventoryCategory, InventoryUnit> = {
  FEED: 'KG',
  MEDICINE: 'ML',
  VET_SUPPLY: 'UNIT',
  TOOL: 'UNIT',
  EQUIPMENT: 'UNIT',
  OTHER: 'UNIT',
}

const NAME_PLACEHOLDERS: Record<InventoryCategory, string> = {
  FEED: 'Ej. Soya en grano, Sorgo, Silo de maíz, Balanceado',
  MEDICINE: 'Ej. Ivomec 1 %',
  VET_SUPPLY: 'Ej. Jeringa descartable 10 ml',
  TOOL: 'Ej. Tijera de esquila',
  EQUIPMENT: 'Ej. Motobomba',
  OTHER: 'Ej. Terreno en Warnes, lote 12',
}

/**
 * Productos, terrenos u otros bienes que entrega el cliente como pago. Cada uno es un artículo del
 * inventario o uno nuevo (se crea al guardar el pago) y entra al inventario al valor acordado.
 */
export function PaymentGoodsFields({
  value,
  onChange,
  formatValue,
}: {
  value: GoodDraft[]
  onChange(value: GoodDraft[]): void
  /** Monto en la moneda del pago: "Bs 3.000,00". */
  formatValue(amount: number): string
}) {
  const update = (key: string, change: Partial<GoodDraft>) =>
    onChange(value.map((d) => (d.key === key ? { ...d, ...change } : d)))
  const total = goodsTotal(value)

  return (
    <div className="pay-goods span-2">
      <div className="pay-goods__head">
        <strong>Lo que entrega el cliente</strong>
        <span className="muted small">
          Cada producto o bien entra al inventario al valor acordado. Si no está en el inventario, se crea al guardar.
        </span>
      </div>
      {value.map((d, i) => (
        <GoodRow
          key={d.key}
          index={i}
          draft={d}
          onChange={(change) => update(d.key, change)}
          onRemove={value.length > 1 ? () => onChange(value.filter((x) => x.key !== d.key)) : undefined}
        />
      ))}
      <div className="pay-goods__foot">
        <Button size="sm" variant="secondary" icon="plus" onClick={() => onChange([...value, emptyGood()])}>
          Agregar otro
        </Button>
        <span>
          Valor del pago: <strong>{formatValue(total)}</strong>
        </span>
      </div>
    </div>
  )
}

function GoodRow({
  index,
  draft: d,
  onChange,
  onRemove,
}: {
  index: number
  draft: GoodDraft
  onChange(change: Partial<GoodDraft>): void
  onRemove?: () => void
}) {
  const item = goodItem(d)
  const chosen = !!d.item || d.isNew
  const convertible = item.unit === 'KG'
  const byPackage = convertible && PACKAGES.has(d.purchaseUnit)
  const qty = parseQuantity(d.quantity, byPackage || d.purchaseUnit === item.unit ? (d.purchaseUnit as InventoryUnit) : 'KG')
  const perUnit = byPackage ? parseQuantity(d.kgPerUnit, 'KG') : null
  const stock =
    typeof qty === 'number' && (perUnit === null || typeof perUnit === 'number')
      ? toStockQuantity(item.unit, d.purchaseUnit, qty, perUnit)
      : null

  function changeCategory(category: InventoryCategory) {
    const unit = DEFAULT_UNIT[category]
    onChange({ category, unit, purchaseUnit: unit, kgPerUnit: '', supplyType: '', productCategory: '', expiresOn: '' })
  }

  return (
    <div className="pay-goods__item">
      <div className="pay-goods__item-head">
        <span className="muted small">Bien {index + 1}</span>
        {chosen && (
          <button
            type="button"
            className="link-btn small"
            onClick={() => onChange({ item: null, isNew: false, purchaseUnit: 'KG', kgPerUnit: '' })}
          >
            Cambiar artículo
          </button>
        )}
        {onRemove && (
          <button type="button" className="icon-btn icon-btn--danger" aria-label={`Quitar el bien ${index + 1}`} onClick={onRemove}>
            <Icon name="trash" size={16} />
          </button>
        )}
      </div>

      {!chosen && (
        <ItemSearch
          onPick={(picked) => onChange({ item: picked, isNew: false, purchaseUnit: picked.unit, kgPerUnit: '' })}
          onNew={(name) => {
            onChange({ isNew: true, name, category: 'FEED', unit: 'KG', purchaseUnit: 'KG' })
          }}
        />
      )}

      {d.item && (
        <div className="pay-goods__chosen">
          <strong>{d.item.name}</strong>
          <span className="muted small">
            {CATEGORY_LABELS[d.item.category]} · en stock {formatQuantity(d.item.stock, d.item.unit)}
          </span>
        </div>
      )}

      {d.isNew && (
        <div className="grid-2">
          <SelectField label="Rubro" value={d.category} onChange={(e) => changeCategory(e.target.value as InventoryCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Nombre del artículo nuevo"
            required
            maxLength={150}
            placeholder={NAME_PLACEHOLDERS[d.category]}
            value={d.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          {d.category === 'VET_SUPPLY' && (
            <SelectField
              label="Tipo de insumo"
              required
              value={d.supplyType}
              onChange={(e) => onChange({ supplyType: e.target.value as VetSupplyType })}
            >
              <option value="">Elija…</option>
              {SUPPLY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SUPPLY_TYPE_LABELS[t]}
                </option>
              ))}
            </SelectField>
          )}
          {d.category === 'MEDICINE' && (
            <SelectField
              label="Categoría del medicamento"
              required
              hint="El resto de sus datos se completa luego en su ficha."
              value={d.productCategory}
              onChange={(e) => onChange({ productCategory: e.target.value as ProductCategory })}
            >
              <option value="">Elija…</option>
              {(Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[]).map((c) => (
                <option key={c} value={c}>
                  {PRODUCT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </SelectField>
          )}
          {d.category === 'FEED' ? (
            <TextField label="Unidad del artículo" value="Kilogramos (kg)" disabled hint="Los alimentos se llevan en kg." />
          ) : (
            <SelectField
              label="Unidad del artículo"
              value={d.unit}
              onChange={(e) => {
                const unit = e.target.value as InventoryUnit
                onChange({ unit, purchaseUnit: unit, kgPerUnit: '' })
              }}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </SelectField>
          )}
        </div>
      )}

      {chosen && (
        <div className="grid-2">
          <TextField
            label="Cantidad"
            required
            inputMode="decimal"
            value={d.quantity}
            onChange={(e) => onChange({ quantity: e.target.value })}
            hint={
              typeof stock === 'number' && d.purchaseUnit !== item.unit
                ? `Entran ${formatQuantity(stock, item.unit)} al inventario.`
                : undefined
            }
          />
          {convertible ? (
            <SelectField
              label="Medida"
              value={d.purchaseUnit}
              onChange={(e) => onChange({ purchaseUnit: e.target.value as PurchaseUnit, kgPerUnit: '' })}
            >
              {KG_PURCHASE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {PURCHASE_UNIT_LABELS[u]}
                </option>
              ))}
            </SelectField>
          ) : (
            <TextField label="Medida" value={UNIT_LABELS[item.unit]} disabled />
          )}
          {byPackage && (
            <TextField
              label={`Kg por ${PURCHASE_UNIT_NAMES[d.purchaseUnit][0]}`}
              required
              inputMode="decimal"
              value={d.kgPerUnit}
              onChange={(e) => onChange({ kgPerUnit: e.target.value })}
            />
          )}
          <TextField
            label="Valor acordado"
            required
            inputMode="decimal"
            hint="En la moneda del pago. Es su costo en el inventario."
            value={d.value}
            onChange={(e) => onChange({ value: e.target.value })}
          />
          {isConsumable(item) && (
            <TextField
              label="Vencimiento"
              type="date"
              required={item.category === 'MEDICINE'}
              min={todayIso()}
              value={d.expiresOn}
              onChange={(e) => onChange({ expiresOn: e.target.value })}
            />
          )}
          {isDurable(item) && (
            <SelectField
              label="Estado"
              value={d.condition}
              onChange={(e) => onChange({ condition: e.target.value as AssetCondition })}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </SelectField>
          )}
          <TextField
            label="Detalle"
            className="span-2"
            maxLength={500}
            placeholder={item.category === 'OTHER' ? 'Ej. Ubicación, matrícula, superficie' : 'Opcional'}
            value={d.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
          />
        </div>
      )}
    </div>
  )
}

/** Busca el artículo en el inventario; si no está, ofrece crearlo con lo escrito. */
function ItemSearch({
  onPick,
  onNew,
}: {
  onPick(item: InventoryItem): void
  onNew(name: string): void
}) {
  const [text, setText] = useState('')
  const search = useDebouncedValue(text.trim())
  const results = useInventoryItems({ search, status: 'ACTIVE', limit: 8 }, search.length >= 2)
  const items = search.length >= 2 ? (results.data?.items ?? []) : []

  return (
    <div className="pay-goods__search">
      <TextField
        label="Producto o bien"
        placeholder="Busque en el inventario: soya, sorgo, terreno…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {items.length > 0 && (
        <ul className="pay-goods__results">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onPick(item)}>
                <strong>{item.name}</strong>
                <span className="muted small">
                  {CATEGORY_LABELS[item.category]} · {formatQuantity(item.stock, item.unit)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {search.length >= 2 && results.isSuccess && items.length === 0 && (
        <p className="muted small m-0">No está en el inventario.</p>
      )}
      <div>
        <Button size="sm" variant="ghost" icon="plus" onClick={() => onNew(text.trim())}>
          {text.trim() ? `Crear «${text.trim()}» como artículo nuevo` : 'Crear un artículo nuevo'}
        </Button>
      </div>
    </div>
  )
}
