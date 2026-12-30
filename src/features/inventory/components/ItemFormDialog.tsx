import { useEffect, useState, type FormEvent } from 'react'
import {
  DOSAGE_FORM_LABELS,
  DOSE_UNIT_LABELS,
  PRODUCT_CATEGORY_LABELS,
  ROUTE_LABELS,
  useProducts,
  type AdministrationRoute,
  type DosageForm,
  type DoseUnit,
  type ProductCategory,
  type VeterinaryProduct,
} from '@/features/health'
import { getErrorMessage } from '@/shared/api/api-error'
import { nullable } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useInventoryItems, useSaveItem } from '../hooks/useInventory'
import { parseQuantity } from '../lib/inventory'
import {
  CATEGORY_LABELS,
  REVIEW_INTERVAL_DEFAULT,
  REVIEW_INTERVAL_MAX,
  SUPPLY_TYPE_HINTS,
  SUPPLY_TYPE_LABELS,
  SUPPLY_TYPES,
  UNIT_LABELS,
  UNITS,
  type InventoryCategory,
  type InventoryItem,
  type InventoryItemDetail,
  type InventoryItemInput,
  type InventoryMedicine,
  type InventoryMedicineInput,
  type InventoryUnit,
  type VetSupplyType,
} from '../types/inventory.types'

/** Unidad sugerida al elegir el rubro de un artículo nuevo. */
const DEFAULT_UNIT: Record<InventoryCategory, InventoryUnit> = {
  FEED: 'KG',
  MEDICINE: 'ML',
  VET_SUPPLY: 'UNIT',
  TOOL: 'UNIT',
  EQUIPMENT: 'UNIT',
  OTHER: 'UNIT',
}

const PLACEHOLDERS: Record<InventoryCategory, string> = {
  FEED: 'Ej. Balanceado ovino 18 %',
  MEDICINE: 'Ej. Ivomec 1 %',
  VET_SUPPLY: 'Ej. Jeringa descartable 10 ml',
  TOOL: 'Ej. Tijera de esquila',
  EQUIPMENT: 'Ej. Balanza digital',
  OTHER: 'Ej. Terreno en Warnes, lote 12',
}

/** Ejemplos de uso de herramientas y equipos. */
const PURPOSE_PLACEHOLDERS: Partial<Record<InventoryCategory, string>> = {
  VET_SUPPLY: 'Ej. Tomar la temperatura en la revisión sanitaria',
  TOOL: 'Ej. Esquila de ovinos y caprinos',
  EQUIPMENT: 'Ej. Pesaje mensual de corderos y cabritos',
  OTHER: 'Ej. Pastoreo y siembra de forraje',
}

const MAX_WITHDRAWAL_DAYS = 365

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
  // El formulario de un medicamento es más largo: el diálogo se ensancha.
  const [wide, setWide] = useState(false)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={item ? 'Editar artículo' : 'Nuevo artículo'}
      description="Lo que se guarda en el inventario. El stock no se escribe aquí: cambia con las compras, los consumos y las bajas."
      size={wide ? 'lg' : 'sm'}
      bare
    >
      <ItemForm
        key={item?.id ?? `new-${category}`}
        item={item ?? null}
        category={category}
        onWide={setWide}
        onDone={onClose}
        onCreated={onCreated}
      />
    </Dialog>
  )
}

/** Datos del medicamento en el formulario (textos tal como se escriben). */
interface MedicineForm {
  category: ProductCategory | ''
  dosageForm: DosageForm | ''
  activeIngredient: string
  concentration: string
  manufacturer: string
  presentation: string
  doseUnit: DoseUnit | ''
  defaultRoute: AdministrationRoute | ''
  dosageInstructions: string
  forSheep: boolean
  forGoats: boolean
  meatWithdrawalDays: string
  milkWithdrawalDays: string
  requiresPrescription: boolean
  requiresRefrigeration: boolean
}

function medicineForm(p: InventoryMedicine | VeterinaryProduct | null | undefined): MedicineForm {
  return {
    category: p?.category ?? '',
    dosageForm: p?.dosageForm ?? '',
    activeIngredient: p?.activeIngredient ?? '',
    concentration: p?.concentration ?? '',
    manufacturer: p?.manufacturer ?? '',
    presentation: p?.presentation ?? '',
    doseUnit: p?.doseUnit ?? '',
    defaultRoute: p?.defaultRoute ?? '',
    dosageInstructions: p?.dosageInstructions ?? '',
    forSheep: p?.forSheep ?? true,
    forGoats: p?.forGoats ?? true,
    meatWithdrawalDays: String(p?.meatWithdrawalDays ?? 0),
    milkWithdrawalDays: p?.milkWithdrawalDays != null ? String(p.milkWithdrawalDays) : '',
    requiresPrescription: p?.requiresPrescription ?? false,
    requiresRefrigeration: p?.requiresRefrigeration ?? false,
  }
}

/** Días de retiro: entero de 0 a 365. Devuelve el número o el error. */
function parseDays(value: string, label: string): number | string {
  const days = Number(value)
  if (!/^\d+$/.test(value.trim()) || days > MAX_WITHDRAWAL_DAYS) {
    return `${label}: un número entero de días entre 0 y ${MAX_WITHDRAWAL_DAYS}.`
  }
  return days
}

function ItemForm({
  item,
  category: initialCategory,
  onWide,
  onDone,
  onCreated,
}: {
  item: InventoryItem | null
  category?: InventoryCategory
  onWide(wide: boolean): void
  onDone(): void
  onCreated?(item: InventoryItemDetail): void
}) {
  const toast = useToast()
  const save = useSaveItem()
  const locked = !!item && item.batches > 0
  const [category, setCategory] = useState<InventoryCategory>(item?.category ?? initialCategory ?? 'FEED')
  const [supplyType, setSupplyType] = useState<VetSupplyType | ''>(item?.supplyType ?? '')
  const [unit, setUnit] = useState<InventoryUnit>(item?.unit ?? DEFAULT_UNIT[initialCategory ?? 'FEED'])
  const [name, setName] = useState(item?.name ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [purpose, setPurpose] = useState(item?.purpose ?? '')
  /** Cada cuántos meses se revisa; '' = sin revisión periódica. */
  const [reviewEvery, setReviewEvery] = useState(
    item ? (item.reviewIntervalMonths?.toString() ?? '') : String(REVIEW_INTERVAL_DEFAULT),
  )
  const [minStock, setMinStock] = useState(item?.minStock?.toString().replace('.', ',') ?? '')
  /** Producto del catálogo: '' = nuevo. */
  const [productId, setProductId] = useState(item?.veterinaryProduct?.id ?? '')
  const [medicine, setMedicine] = useState<MedicineForm>(() => medicineForm(item?.veterinaryProduct))
  const [error, setError] = useState<string | null>(null)

  const isMedicine = category === 'MEDICINE'
  /** Herramientas, equipos e insumos veterinarios no consumibles: llevan uso. */
  const durable =
    category === 'TOOL' ||
    category === 'EQUIPMENT' ||
    category === 'OTHER' ||
    (category === 'VET_SUPPLY' && !!supplyType && supplyType !== 'CONSUMABLE')
  const linked = item?.veterinaryProduct ?? null
  useEffect(() => onWide(isMedicine), [isMedicine, onWide])

  const products = useProducts({ isActive: true }, { enabled: isMedicine && !linked })
  // Productos que ya tienen su artículo no se ofrecen (uno por producto).
  const medicines = useInventoryItems({ category: 'MEDICINE', status: 'ALL', limit: 100 }, isMedicine && !linked)
  const taken = new Set(medicines.data?.items.map((i) => i.veterinaryProduct?.id).filter(Boolean))
  const productOptions = (products.data ?? []).filter((p) => !taken.has(p.id))

  const setMed = <K extends keyof MedicineForm>(key: K, value: MedicineForm[K]) =>
    setMedicine((m) => ({ ...m, [key]: value }))

  function changeCategory(next: InventoryCategory) {
    setCategory(next)
    if (!item) setUnit(DEFAULT_UNIT[next])
    if (next !== 'VET_SUPPLY') setSupplyType('')
    // Un terreno u otro bien no se revisa cada tantos meses (se puede indicar igual).
    if (!item) setReviewEvery(next === 'OTHER' ? '' : String(REVIEW_INTERVAL_DEFAULT))
  }

  function chooseProduct(id: string) {
    setProductId(id)
    const product = productOptions.find((p) => p.id === id)
    setMedicine(medicineForm(product))
    if (product) setName(product.name)
  }

  function buildMedicine(): InventoryMedicineInput | string {
    const m = medicine
    if (!m.category) return 'Indique la categoría del medicamento (desparasitante, vitaminas, vacuna...).'
    if (!m.forSheep && !m.forGoats) return 'Marque al menos una especie: ovinos o caprinos.'
    const meat = parseDays(m.meatWithdrawalDays || '0', 'Retiro de carne')
    if (typeof meat === 'string') return meat
    let milk: number | null = null
    if (m.milkWithdrawalDays.trim() !== '') {
      const parsed = parseDays(m.milkWithdrawalDays, 'Retiro de leche')
      if (typeof parsed === 'string') return parsed
      milk = parsed
    }
    return {
      category: m.category,
      dosageForm: m.dosageForm || null,
      activeIngredient: nullable(m.activeIngredient),
      concentration: nullable(m.concentration),
      manufacturer: nullable(m.manufacturer),
      presentation: nullable(m.presentation),
      doseUnit: m.doseUnit || null,
      defaultRoute: m.defaultRoute || null,
      dosageInstructions: nullable(m.dosageInstructions),
      forSheep: m.forSheep,
      forGoats: m.forGoats,
      meatWithdrawalDays: meat,
      milkWithdrawalDays: milk,
      requiresPrescription: m.requiresPrescription,
      requiresRefrigeration: m.requiresRefrigeration,
    }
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
    let months: number | null = null
    if (durable && reviewEvery.trim() !== '') {
      months = Number(reviewEvery)
      if (!/^\d+$/.test(reviewEvery.trim()) || months < 1 || months > REVIEW_INTERVAL_MAX) {
        setError(`Revisión: un número entero de meses entre 1 y ${REVIEW_INTERVAL_MAX}, o vacío para no revisarla.`)
        return
      }
    }
    if (category === 'VET_SUPPLY' && !supplyType) {
      setError('Indique el tipo de insumo: equipo veterinario, instrumental, accesorio o consumible.')
      return
    }
    const body: InventoryItemInput = {
      category,
      supplyType: category === 'VET_SUPPLY' ? supplyType || null : null,
      unit,
      name: name.trim(),
      description: nullable(description),
      purpose: durable ? nullable(purpose) : null,
      reviewIntervalMonths: durable ? months : null,
      minStock: min,
    }
    if (isMedicine) {
      const data = buildMedicine()
      if (typeof data === 'string') {
        setError(data)
        return
      }
      body.medicine = data
      // Un medicamento ya enlazado conserva su producto; uno nuevo puede tomar uno existente.
      if (!linked) body.veterinaryProductId = productId || null
    }
    setError(null)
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

  const unitField = (
    <SelectField
      label="Unidad"
      value={unit}
      disabled={locked || (category === 'FEED' && unit === 'KG')}
      hint={
        locked
          ? 'Ya tiene compras: no se cambia.'
          : category === 'FEED'
            ? 'Los alimentos se llevan en kg. Al comprar se puede indicar quintales, toneladas, bolsas o fardos.'
            : isMedicine
              ? 'En qué se cuenta el stock: ml, dosis, comprimidos, frascos (unidades).'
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
  )

  const minStockField = (
    <TextField
      label="Stock mínimo"
      inputMode="decimal"
      hint="Al llegar a esta cantidad o menos, se avisa. Vacío: sin aviso."
      value={minStock}
      onChange={(e) => setMinStock(e.target.value)}
    />
  )

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        {isMedicine && <h3 className="form-section-title">Artículo</h3>}
        <div className="grid-2">
          <SelectField
            label="Rubro"
            value={category}
            disabled={locked}
            hint={locked ? 'Ya tiene compras: no se cambia.' : undefined}
            onChange={(e) => changeCategory(e.target.value as InventoryCategory)}
          >
            <option value="FEED">{CATEGORY_LABELS.FEED}</option>
            <optgroup label="Sanidad">
              <option value="MEDICINE">{CATEGORY_LABELS.MEDICINE}</option>
              <option value="VET_SUPPLY">{CATEGORY_LABELS.VET_SUPPLY}</option>
            </optgroup>
            <option value="TOOL">{CATEGORY_LABELS.TOOL}</option>
            <option value="EQUIPMENT">{CATEGORY_LABELS.EQUIPMENT}</option>
            <option value="OTHER">{CATEGORY_LABELS.OTHER}</option>
          </SelectField>
          {category === 'VET_SUPPLY' ? (
            <SelectField
              label="Tipo de insumo"
              required
              value={supplyType}
              hint={supplyType ? SUPPLY_TYPE_HINTS[supplyType] : 'Equipos, instrumental, accesorios o consumibles.'}
              onChange={(e) => setSupplyType(e.target.value as VetSupplyType)}
            >
              <option value="" disabled>
                Seleccione el tipo
              </option>
              {SUPPLY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SUPPLY_TYPE_LABELS[t]}
                </option>
              ))}
            </SelectField>
          ) : isMedicine && !linked ? (
            <SelectField
              label="Producto del catálogo"
              hint="Nuevo, o uno ya cargado en Sanidad › Productos veterinarios que aún no está en el inventario."
              value={productId}
              onChange={(e) => chooseProduct(e.target.value)}
            >
              <option value="">Nuevo producto</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          ) : (
            unitField
          )}
        </div>
        <TextField
          label={isMedicine ? 'Nombre comercial' : 'Nombre'}
          required
          maxLength={150}
          autoFocus
          placeholder={PLACEHOLDERS[category]}
          hint={isMedicine ? 'Es también el nombre del producto en el catálogo de Sanidad.' : undefined}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {category === 'VET_SUPPLY' || (isMedicine && !linked) ? (
          <div className="grid-2">
            {unitField}
            {minStockField}
          </div>
        ) : (
          minStockField
        )}
        {!isMedicine && (
          <TextField
            label={durable ? 'Marca y modelo' : 'Descripción'}
            maxLength={300}
            placeholder={durable ? 'Ej. Heiniger Xpert, 320 W' : 'Marca, modelo, presentación'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
        {durable && (
          <TextAreaField
            label="Uso / para qué se utiliza"
            maxLength={300}
            rows={2}
            placeholder={PURPOSE_PLACEHOLDERS[category]}
            hint="El estado, el responsable y el n.º de serie se indican en cada ingreso (compra)."
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        )}
        {durable && (
          <TextField
            label="Revisar el estado cada (meses)"
            inputMode="numeric"
            placeholder="Sin revisión periódica"
            hint="Se avisa cuando toca revisar cada ingreso. Vacío: sin revisión periódica."
            value={reviewEvery}
            onChange={(e) => setReviewEvery(e.target.value)}
          />
        )}

        {isMedicine && (
          <>
            <h3 className="form-section-title">Medicamento</h3>
            <div className="grid-2">
              <SelectField
                label="Categoría"
                required
                value={medicine.category}
                onChange={(e) => setMed('category', e.target.value as ProductCategory)}
              >
                <option value="" disabled>
                  Seleccione la categoría
                </option>
                {(Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {PRODUCT_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Tipo de medicamento"
                value={medicine.dosageForm}
                onChange={(e) => setMed('dosageForm', e.target.value as DosageForm | '')}
              >
                <option value="">Sin indicar</option>
                {(Object.keys(DOSAGE_FORM_LABELS) as DosageForm[]).map((f) => (
                  <option key={f} value={f}>
                    {DOSAGE_FORM_LABELS[f]}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Principio activo"
                placeholder="Ivermectina"
                maxLength={150}
                value={medicine.activeIngredient}
                onChange={(e) => setMed('activeIngredient', e.target.value)}
              />
              <TextField
                label="Concentración"
                placeholder="1 %"
                maxLength={50}
                value={medicine.concentration}
                onChange={(e) => setMed('concentration', e.target.value)}
              />
              <TextField
                label="Laboratorio"
                maxLength={100}
                value={medicine.manufacturer}
                onChange={(e) => setMed('manufacturer', e.target.value)}
              />
              <TextField
                label="Presentación"
                placeholder="Frasco 500 ml"
                maxLength={100}
                value={medicine.presentation}
                onChange={(e) => setMed('presentation', e.target.value)}
              />
            </div>

            <h3 className="form-section-title">Aplicación</h3>
            <div className="grid-2">
              <SelectField
                label="Vía habitual"
                value={medicine.defaultRoute}
                onChange={(e) => setMed('defaultRoute', e.target.value as AdministrationRoute | '')}
              >
                <option value="">Sin indicar</option>
                {(Object.keys(ROUTE_LABELS) as AdministrationRoute[]).map((r) => (
                  <option key={r} value={r}>
                    {ROUTE_LABELS[r]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Unidad de dosis"
                hint="Se usa por defecto al registrar una aplicación."
                value={medicine.doseUnit}
                onChange={(e) => setMed('doseUnit', e.target.value as DoseUnit | '')}
              >
                <option value="">Sin indicar</option>
                {(Object.keys(DOSE_UNIT_LABELS) as DoseUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {DOSE_UNIT_LABELS[u]}
                  </option>
                ))}
              </SelectField>
              <TextAreaField
                className="span-2"
                label="Dosis"
                placeholder="1 ml cada 50 kg de peso vivo"
                maxLength={500}
                rows={2}
                value={medicine.dosageInstructions}
                onChange={(e) => setMed('dosageInstructions', e.target.value)}
              />
              <div className="field span-2">
                <span className="field__label-text">Especies</span>
                <div className="row" style={{ gap: 18 }}>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={medicine.forSheep}
                      onChange={(e) => setMed('forSheep', e.target.checked)}
                    />
                    <span>Ovinos</span>
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={medicine.forGoats}
                      onChange={(e) => setMed('forGoats', e.target.checked)}
                    />
                    <span>Caprinos</span>
                  </label>
                </div>
              </div>
            </div>

            <h3 className="form-section-title">Retiro y cuidados</h3>
            <div className="grid-2">
              <TextField
                label="Retiro de carne (días)"
                hint="Tras la aplicación, no se puede faenar durante este período."
                type="number"
                min={0}
                max={MAX_WITHDRAWAL_DAYS}
                step={1}
                value={medicine.meatWithdrawalDays}
                onChange={(e) => setMed('meatWithdrawalDays', e.target.value)}
              />
              <TextField
                label="Retiro de leche (días)"
                hint="Opcional (caprinos)."
                type="number"
                min={0}
                max={MAX_WITHDRAWAL_DAYS}
                step={1}
                value={medicine.milkWithdrawalDays}
                onChange={(e) => setMed('milkWithdrawalDays', e.target.value)}
              />
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={medicine.requiresPrescription}
                  onChange={(e) => setMed('requiresPrescription', e.target.checked)}
                />
                <span>Requiere receta veterinaria</span>
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={medicine.requiresRefrigeration}
                  onChange={(e) => setMed('requiresRefrigeration', e.target.checked)}
                />
                <span>Requiere refrigeración</span>
              </label>
              <TextField
                className="span-2"
                label="Observaciones"
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </>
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
