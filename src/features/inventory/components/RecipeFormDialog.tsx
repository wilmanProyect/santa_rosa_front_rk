import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useConsumableItems } from '../hooks/useConsumableItems'
import { useCreateRecipe, useUpdateRecipe } from '../hooks/useInventory'
import { formatQuantity, parseQuantity, useInventoryAccess } from '../lib/inventory'
import { CATEGORY_LABELS, UNIT_SHORT, type Recipe } from '../types/inventory.types'
import { IngredientLines } from './IngredientLines'
import {
  estimateCost,
  newIngredient,
  quantityText,
  sumInUnit,
  validateIngredients,
  type IngredientLine,
} from '../lib/ingredients'

/** Crear o editar una fórmula: qué producto da, cuánto y con qué insumos. */
export function RecipeFormDialog({
  open,
  recipe,
  onClose,
}: {
  open: boolean
  /** Para editar; sin ella, se crea. */
  recipe?: Recipe | null
  onClose(): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={recipe ? 'Editar fórmula' : 'Nueva fórmula'}
      description="Cuánto de cada insumo lleva para una cantidad base del producto (p. ej. 100 kg de balanceado). Al elaborar se escala a lo que se quiera producir."
      size="lg"
      bare
    >
      {open && <RecipeForm recipe={recipe ?? null} onDone={onClose} />}
    </Dialog>
  )
}

function RecipeForm({ recipe, onDone }: { recipe: Recipe | null; onDone(): void }) {
  const toast = useToast()
  const { seeCosts } = useInventoryAccess()
  const catalog = useConsumableItems()
  const create = useCreateRecipe()
  const update = useUpdateRecipe()
  const saving = create.isPending || update.isPending
  const failure = create.error ?? update.error
  const [outputItemId, setOutputItemId] = useState(recipe?.output.id ?? '')
  const [name, setName] = useState(recipe?.name ?? '')
  const [base, setBase] = useState(recipe ? quantityText(recipe.baseQuantity) : '100')
  const [notes, setNotes] = useState(recipe?.notes ?? '')
  const [lines, setLines] = useState<IngredientLine[]>(() =>
    recipe?.lines.length
      ? recipe.lines.map((l) => newIngredient(l.itemId, quantityText(l.quantity)))
      : [newIngredient(), newIngredient()],
  )
  const [error, setError] = useState<string | null>(null)

  const output = catalog.items.get(outputItemId)
  const baseQuantity = output ? parseQuantity(base, output.unit) : null
  const validBase = typeof baseQuantity === 'number' ? baseQuantity : null
  const estimate = estimateCost(lines, catalog.items)
  const inputSum = sumInUnit(lines, catalog.items, output?.unit)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!output) return setError('Elija el producto que se elabora.')
    if (!name.trim()) return setError('Indique el nombre de la fórmula.')
    if (typeof baseQuantity === 'string') return setError(`Cantidad base: ${baseQuantity}.`)
    const body = validateIngredients(lines, catalog.items, output.id, false)
    if (typeof body === 'string') return setError(body)
    setError(null)
    const input = {
      outputItemId: output.id,
      name: name.trim(),
      baseQuantity: baseQuantity!,
      notes: notes.trim() || null,
      lines: body,
    }
    const onSuccess = (saved: Recipe) => {
      toast.show(recipe ? `Fórmula «${saved.name}» guardada` : `Fórmula «${saved.name}» creada`)
      onDone()
    }
    if (recipe) update.mutate({ id: recipe.id, ...input }, { onSuccess })
    else create.mutate(input, { onSuccess })
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || failure) && <Alert tone="error">{error ?? getErrorMessage(failure)}</Alert>}
        <div className="grid-2">
          <SelectField
            label="Producto que se elabora"
            required
            value={outputItemId}
            onChange={(e) => setOutputItemId(e.target.value)}
            hint="Créelo antes en Existencias (p. ej. «Balanceado engorde», en kg)."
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
          <TextField
            label="Nombre de la fórmula"
            required
            maxLength={120}
            placeholder="Engorde 16 % proteína"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <TextField
          label={`Cantidad base${output ? ` (${UNIT_SHORT[output.unit]})` : ''}`}
          required
          inputMode="decimal"
          value={base}
          onChange={(e) => setBase(e.target.value)}
          hint={
            output
              ? `Lo que da la fórmula con las cantidades de abajo.${
                  inputSum !== null && validBase !== null && inputSum !== validBase
                    ? ` Los insumos suman ${formatQuantity(inputSum, output.unit)}.`
                    : ''
                }`
              : 'Elija primero el producto.'
          }
        />

        <IngredientLines
          lines={lines}
          setLines={setLines}
          catalog={catalog}
          outputItemId={outputItemId}
          seeCosts={seeCosts}
          checkStock={false}
          hint="Alimentos, medicamentos e insumos consumibles del inventario."
        />

        {seeCosts && estimate.total > 0 && (
          <div className="pen-estimate">
            <span>
              Costo estimado {estimate.complete ? '' : '(parcial) '}
              <strong>{formatBs(estimate.total)}</strong>
            </span>
            {output && validBase !== null && estimate.complete && (
              <span>
                Por {UNIT_SHORT[output.unit]} <strong>{formatBs(estimate.total / validBase)}</strong>
              </span>
            )}
            <span className="muted small">Al costo promedio de hoy; al elaborar se usa el costo de cada compra.</span>
          </div>
        )}

        <TextAreaField
          label="Observaciones"
          maxLength={500}
          rows={2}
          placeholder="Cómo se mezcla, para qué animales…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          {recipe ? 'Guardar fórmula' : 'Crear fórmula'}
        </Button>
      </footer>
    </form>
  )
}
