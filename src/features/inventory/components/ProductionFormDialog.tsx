import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useConsumableItems } from '../hooks/useConsumableItems'
import { useCreateProduction, useRecipes } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, useInventoryAccess } from '../lib/inventory'
import { CATEGORY_LABELS, UNIT_SHORT, type InventoryUnit, type Recipe } from '../types/inventory.types'
import { IngredientLines } from './IngredientLines'
import {
  estimateCost,
  newIngredient,
  quantityText,
  sumInUnit,
  validateIngredients,
  type IngredientLine,
} from '../lib/ingredients'

/** Para empezar el formulario: con una fórmula o «Repetir» una elaboración. */
export interface ProductionDraft {
  recipeId?: string
  outputItemId?: string
  plannedQuantity?: number
  lines?: { itemId: string; quantity: number }[]
}

/** Insumos de la fórmula para elaborar `target`, con 3 decimales (igual que la API). */
function scaled(recipe: Recipe, target: number | null): IngredientLine[] {
  const factor = target === null ? 1 : target / recipe.baseQuantity
  return recipe.lines.map((l) => newIngredient(l.itemId, quantityText(l.quantity * factor)))
}

/** Elaborar: los insumos salen del stock y lo obtenido entra como un lote nuevo. */
export function ProductionFormDialog({
  open,
  draft,
  onClose,
  onSaved,
}: {
  open: boolean
  draft?: ProductionDraft | null
  onClose(): void
  /** Recibe el id de la elaboración creada. */
  onSaved?(id: string): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Elaborar"
      description="Los insumos salen del stock (primero lo que vence antes) y lo obtenido entra como un lote nuevo, al costo de sus insumos."
      size="lg"
      bare
    >
      {open && <ProductionForm draft={draft ?? null} onDone={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}

function ProductionForm({
  draft,
  onDone,
  onSaved,
}: {
  draft: ProductionDraft | null
  onDone(): void
  onSaved?(id: string): void
}) {
  const toast = useToast()
  const { seeCosts } = useInventoryAccess()
  const catalog = useConsumableItems()
  const recipes = useRecipes({ status: 'ACTIVE' })
  const create = useCreateProduction()
  const [recipeId, setRecipeId] = useState(draft?.recipeId ?? '')
  const [outputItemId, setOutputItemId] = useState(draft?.outputItemId ?? '')
  const [planned, setPlanned] = useState(draft?.plannedQuantity ? quantityText(draft.plannedQuantity) : '')
  const [lines, setLines] = useState<IngredientLine[]>(() =>
    draft?.lines?.length
      ? draft.lines.map((l) => newIngredient(l.itemId, quantityText(l.quantity)))
      : [newIngredient()],
  )
  const [produced, setProduced] = useState('')
  const [date, setDate] = useState(todayIso())
  const [expiresOn, setExpiresOn] = useState('')
  const [batchNumber, setBatchNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const recipe = recipes.data?.find((r) => r.id === recipeId) ?? null
  // Con fórmula, lo elaborado es su producto; sin ella, el que se elija.
  const outputId = recipe ? recipe.output.id : outputItemId
  const outputItem = catalog.items.get(outputId)
  const output: {
    id: string
    name: string
    unit: InventoryUnit
    category: string
  } | null = recipe?.output ?? outputItem ?? null
  const parsedPlanned = output && planned.trim() ? parseQuantity(planned, output.unit) : null
  const plannedQuantity = typeof parsedPlanned === 'number' ? parsedPlanned : null
  const inputSum = sumInUnit(lines, catalog.items, output?.unit)
  /** Si no se escribe lo obtenido: la suma de insumos (misma unidad) o lo que se quiso elaborar. */
  const defaultProduced = inputSum ?? plannedQuantity
  const parsedProduced = output ? (produced.trim() ? parseQuantity(produced, output.unit) : defaultProduced) : null
  const producedQuantity = typeof parsedProduced === 'number' ? parsedProduced : null
  const estimate = estimateCost(lines, catalog.items)
  const shrinkage =
    inputSum !== null && producedQuantity !== null && inputSum > 0
      ? {
          quantity: Math.round((inputSum - producedQuantity) * 1000) / 1000,
          percent: ((inputSum - producedQuantity) / inputSum) * 100,
        }
      : null

  function chooseRecipe(id: string) {
    setRecipeId(id)
    const next = recipes.data?.find((r) => r.id === id)
    if (next) {
      setPlanned(quantityText(next.baseQuantity))
      setLines(scaled(next, null))
      setProduced('')
    }
  }

  function changePlanned(text: string) {
    setPlanned(text)
    if (!recipe) return
    const q = parseQuantity(text, recipe.output.unit)
    if (typeof q === 'number') setLines(scaled(recipe, q))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!output) return setError(recipeId ? 'Cargando la fórmula…' : 'Elija la fórmula o el producto que se elabora.')
    if (!date) return setError('Indique la fecha.')
    if (date > todayIso()) return setError('La fecha no puede ser futura.')
    if (typeof parsedPlanned === 'string') return setError(`Cantidad a elaborar: ${parsedPlanned}.`)
    if (producedQuantity === null) {
      return setError(
        typeof parsedProduced === 'string'
          ? `Cantidad obtenida: ${parsedProduced}.`
          : 'Indique la cantidad obtenida (lo que se pesó).',
      )
    }
    if (output.category === 'MEDICINE' && !expiresOn) return setError('Indique el vencimiento de lo elaborado.')
    if (expiresOn && expiresOn <= date) return setError('El vencimiento debe ser posterior a la fecha de elaboración.')
    const body = validateIngredients(lines, catalog.items, output.id, true)
    if (typeof body === 'string') return setError(body)
    setError(null)
    create.mutate(
      {
        ...(recipe && { recipeId: recipe.id }),
        outputItemId: output.id,
        date,
        ...(plannedQuantity !== null && { plannedQuantity }),
        producedQuantity,
        ...(expiresOn && { expiresOn }),
        ...(batchNumber.trim() && { batchNumber: batchNumber.trim() }),
        ...(notes.trim() && { notes: notes.trim() }),
        lines: body,
      },
      {
        onSuccess: (saved) => {
          toast.show(
            `Elaboración registrada: ${formatQuantity(saved.producedQuantity, saved.output.unit)} de ${saved.output.name}`,
          )
          onDone()
          onSaved?.(saved.id)
        },
      },
    )
  }

  const activeRecipes = recipes.data ?? []

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}
        <div className="grid-2">
          <SelectField
            label="Fórmula"
            value={recipeId}
            onChange={(e) => chooseRecipe(e.target.value)}
            hint={
              recipe
                ? `${formatQuantity(recipe.baseQuantity, recipe.output.unit)} de ${recipe.output.name} con ${recipe.lines.length} insumo(s).`
                : 'Sin fórmula: elija el producto y los insumos a mano.'
            }
          >
            <option value="">Sin fórmula</option>
            {activeRecipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.output.name}
              </option>
            ))}
          </SelectField>
          {recipe ? (
            <TextField
              label={`Cantidad a elaborar (${UNIT_SHORT[recipe.output.unit]})`}
              inputMode="decimal"
              value={planned}
              onChange={(e) => changePlanned(e.target.value)}
              hint="Los insumos se escalan solos; después puede ajustarlos."
            />
          ) : (
            <SelectField
              label="Producto que se elabora"
              required
              value={outputItemId}
              onChange={(e) => setOutputItemId(e.target.value)}
            >
              <option value="">Elija el producto</option>
              {catalog.groups.map((g) => (
                <optgroup key={g.category} label={CATEGORY_LABELS[g.category]}>
                  {g.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({UNIT_SHORT[i.unit]})
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          )}
        </div>

        <IngredientLines
          lines={lines}
          setLines={setLines}
          catalog={catalog}
          outputItemId={outputId}
          seeCosts={seeCosts}
          checkStock
          hint="Lo que realmente se usó: se descuenta del stock."
        />

        <div className="grid-2">
          <TextField
            label={`Cantidad obtenida${output ? ` (${UNIT_SHORT[output.unit]})` : ''}`}
            required
            inputMode="decimal"
            placeholder={defaultProduced !== null ? quantityText(defaultProduced) : undefined}
            value={produced}
            onChange={(e) => setProduced(e.target.value)}
            hint={
              shrinkage && output
                ? shrinkage.quantity > 0
                  ? `Merma: ${formatQuantity(shrinkage.quantity, output.unit)} (${shrinkage.percent.toFixed(1).replace('.', ',')} %) de ${formatQuantity(inputSum!, output.unit)} de insumos.`
                  : shrinkage.quantity < 0
                    ? `Se obtuvo más que la suma de insumos (${formatQuantity(inputSum!, output.unit)}).`
                    : 'Sin merma.'
                : 'Lo que se pesó al terminar. Si lo deja vacío, se toma la suma de los insumos.'
            }
          />
          <TextField
            label="Fecha"
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <TextField
            label="Vencimiento"
            type="date"
            min={date}
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
            hint={output?.category === 'MEDICINE' ? 'Obligatorio para medicamentos.' : 'Opcional.'}
          />
          <TextField
            label="N.º de lote"
            maxLength={60}
            placeholder="Opcional"
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
          />
        </div>

        {seeCosts && estimate.total > 0 && (
          <div className="pen-estimate">
            <span>
              Costo de insumos {estimate.complete ? '' : '(parcial) '}
              <strong>{formatBs(estimate.total)}</strong>
            </span>
            {output && producedQuantity !== null && estimate.complete && (
              <span>
                Costo por {UNIT_SHORT[output.unit]} <strong>{formatBs(estimate.total / producedQuantity)}</strong>
              </span>
            )}
            <span className="muted small">
              Estimado al costo promedio; se registra al costo de cada compra. No incluye mano de obra.
            </span>
          </div>
        )}

        <TextAreaField
          label="Observaciones"
          maxLength={500}
          rows={2}
          placeholder="Quién mezcló, molienda, para qué corral…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={create.isPending}>
          Registrar elaboración
        </Button>
      </footer>
    </form>
  )
}
