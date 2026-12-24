import { useState, type FormEvent } from 'react'
import { useProducts } from '@/features/health'
import { getErrorMessage } from '@/shared/api/api-error'
import { nullable } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextField, useToast } from '@/shared/ui'
import { useSaveItem } from '../hooks/useInventory'
import { parseQuantity } from '../lib/inventory'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  UNIT_LABELS,
  UNITS,
  type InventoryCategory,
  type InventoryItem,
  type InventoryItemDetail,
  type InventoryUnit,
} from '../types/inventory.types'

/** Unidad sugerida al elegir el rubro de un artículo nuevo. */
const DEFAULT_UNIT: Record<InventoryCategory, InventoryUnit> = {
  FEED: 'KG',
  MEDICINE: 'ML',
  TOOL: 'UNIT',
  EQUIPMENT: 'UNIT',
}

const PLACEHOLDERS: Record<InventoryCategory, string> = {
  FEED: 'Ej. Balanceado ovino 18 %',
  MEDICINE: 'Ej. Ivermectina 1 %',
  TOOL: 'Ej. Tijera de esquila',
  EQUIPMENT: 'Ej. Balanza digital',
}

interface ItemFormDialogProps {
  open: boolean
  /** Artículo a editar; sin él, se crea uno nuevo. */
  item?: InventoryItem | null
  /** Rubro preseleccionado al crear. */
  category?: InventoryCategory
  onClose(): void
  onCreated?(item: InventoryItemDetail): void
}

export function ItemFormDialog({ open, item, category, onClose, onCreated }: ItemFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={item ? 'Editar artículo' : 'Nuevo artículo'}
      description="Lo que se guarda en el inventario. El stock no se escribe aquí: cambia con las compras, los consumos y las bajas."
      size="sm"
      bare
    >
      <ItemForm key={item?.id ?? `new-${category}`} item={item ?? null} category={category} onDone={onClose} onCreated={onCreated} />
    </Dialog>
  )
}

function ItemForm({
  item,
  category: initialCategory,
  onDone,
  onCreated,
}: {
  item: InventoryItem | null
  category?: InventoryCategory
  onDone(): void
  onCreated?(item: InventoryItemDetail): void
}) {
  const toast = useToast()
  const save = useSaveItem()
  const locked = !!item && item.batches > 0
  const [category, setCategory] = useState<InventoryCategory>(item?.category ?? initialCategory ?? 'FEED')
  const [unit, setUnit] = useState<InventoryUnit>(item?.unit ?? DEFAULT_UNIT[initialCategory ?? 'FEED'])
  const [name, setName] = useState(item?.name ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [minStock, setMinStock] = useState(item?.minStock?.toString().replace('.', ',') ?? '')
  const [productId, setProductId] = useState(item?.veterinaryProduct?.id ?? '')
  const [error, setError] = useState<string | null>(null)
  const products = useProducts({ isActive: true }, { enabled: category === 'MEDICINE' })

  function changeCategory(next: InventoryCategory) {
    setCategory(next)
    if (!item) setUnit(DEFAULT_UNIT[next])
    if (next !== 'MEDICINE') setProductId('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    let min: number | null = null
    if (minStock.trim() !== '') {
      const parsed = minStock.trim() === '0' ? 0 : parseQuantity(minStock, unit)
      if (typeof parsed === 'string') {
        setError(`Stock mínimo: ${parsed}`)
        return
      }
      min = parsed
    }
    setError(null)
    const body = {
      category,
      unit,
      name: name.trim(),
      description: nullable(description),
      minStock: min,
      veterinaryProductId: category === 'MEDICINE' && productId ? productId : null,
    }
    save.mutate(
      { id: item?.id, body },
      {
        onSuccess: (saved) => {
          toast.show(item ? 'Artículo actualizado' : `Artículo "${saved.name}" creado`)
          if (!item) onCreated?.(saved)
          onDone()
        },
      },
    )
  }

  // Al editar, el producto actual se conserva aunque esté inactivo.
  const productOptions = products.data ?? []
  const currentProduct = item?.veterinaryProduct
  const showCurrent = currentProduct && !productOptions.some((p) => p.id === currentProduct.id)

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <div className="grid-2">
          <SelectField
            label="Rubro"
            value={category}
            disabled={locked}
            hint={locked ? 'Ya tiene compras: no se cambia.' : undefined}
            onChange={(e) => changeCategory(e.target.value as InventoryCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Unidad"
            value={unit}
            disabled={locked || (category === 'FEED' && unit === 'KG')}
            hint={
              locked
                ? 'Ya tiene compras: no se cambia.'
                : category === 'FEED'
                  ? 'Los alimentos se llevan en kg. Al comprar se puede indicar quintales, toneladas, bolsas o fardos.'
                  : undefined
            }
            onChange={(e) => setUnit(e.target.value as InventoryUnit)}
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          label="Nombre"
          required
          maxLength={150}
          autoFocus
          placeholder={PLACEHOLDERS[category]}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Descripción"
          maxLength={300}
          placeholder="Marca, modelo, presentación"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <TextField
          label="Stock mínimo"
          inputMode="decimal"
          hint="Al llegar a esta cantidad o menos, se avisa. Vacío: sin aviso."
          value={minStock}
          onChange={(e) => setMinStock(e.target.value)}
        />
        {category === 'MEDICINE' && (
          <SelectField
            label="Producto veterinario"
            hint="Opcional: el producto del catálogo de Sanidad al que corresponde."
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="">Sin enlazar</option>
            {showCurrent && <option value={currentProduct.id}>{currentProduct.name} (inactivo)</option>}
            {productOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        )}
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!name.trim()}>
          {item ? 'Guardar cambios' : 'Crear artículo'}
        </Button>
      </footer>
    </form>
  )
}
