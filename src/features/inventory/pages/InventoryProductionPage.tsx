import { useState } from 'react'
import { DateRange, StatTiles, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, Icon, Pagination, SelectField, Spinner, useToast } from '@/shared/ui'
import { InventoryHeader } from '../components/InventoryHeader'
import { ProductionDialog } from '../components/ProductionDialog'
import { ProductionFormDialog, type ProductionDraft } from '../components/ProductionFormDialog'
import { RecipeFormDialog } from '../components/RecipeFormDialog'
import { useDeleteRecipe, useProductions, useRecipes, useUpdateRecipe } from '../hooks/useInventory'
import { formatQuantity, useInventoryAccess } from '../lib/inventory'
import { UNIT_SHORT, type InventoryStatusFilter, type Recipe } from '../types/inventory.types'
import './inventory.css'

const PAGE_SIZE = 30

/** Elaboración: fórmulas guardadas (balanceado y otras mezclas) y lo que se elaboró con ellas. */
export function InventoryProductionPage() {
  const access = useInventoryAccess()
  const toast = useToast()
  const [status, setStatus] = useState<InventoryStatusFilter>('ACTIVE')
  const recipes = useRecipes({ status })
  const updateRecipe = useUpdateRecipe()
  const deleteRecipe = useDeleteRecipe()
  /** undefined: cerrado; null: nueva. */
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null | undefined>(undefined)
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null)

  const [outputItemId, setOutputItemId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const invalid = validateDateRange(from, to)
  const productions = useProductions(
    {
      outputItemId: outputItemId || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      limit: PAGE_SIZE,
    },
    !invalid,
  )
  const [viewing, setViewing] = useState<string | null>(null)
  /** null: cerrado. */
  const [form, setForm] = useState<ProductionDraft | null>(null)
  const reset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  // Productos que se elaboran: los de las fórmulas (todas, para filtrar también lo viejo).
  const allRecipes = useRecipes({ status: 'ALL' })
  const outputs = [...new Map((allRecipes.data ?? []).map((r) => [r.output.id, r.output])).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  const totals = productions.data?.totals
  const recipeCols = 4 + (access.seeCosts ? 1 : 0) + 1
  const prodCols = 4 + (access.seeCosts ? 2 : 0)

  function toggleActive(recipe: Recipe) {
    updateRecipe.mutate(
      { id: recipe.id, isActive: !recipe.isActive },
      {
        onSuccess: (saved) => toast.show(`Fórmula «${saved.name}» ${saved.isActive ? 'activada' : 'desactivada'}`),
        onError: (e) => toast.show(getErrorMessage(e)),
      },
    )
  }

  return (
    <div className="inventory">
      <InventoryHeader
        current="elaboracion"
        description="Balanceado y otras mezclas hechas en la cabaña: los insumos salen del stock y lo obtenido entra como un lote nuevo, al costo de sus insumos (sin mano de obra)."
        actions={
          <>
            {access.manage && (
              <Button variant="secondary" icon="plus" onClick={() => setEditingRecipe(null)}>
                Nueva fórmula
              </Button>
            )}
            {access.produce && (
              <Button icon="flask" onClick={() => setForm({})}>
                Elaborar
              </Button>
            )}
          </>
        }
      />

      <section className="card">
        <header className="card__header">
          <div>
            <h2>Fórmulas</h2>
            <p>
              Cuánto de cada insumo lleva una cantidad base del producto. El costo estimado usa el costo promedio de
              hoy.
            </p>
          </div>
          <SelectField
            label="Estado"
            className="visually-hidden-label"
            value={status}
            onChange={(e) => setStatus(e.target.value as InventoryStatusFilter)}
          >
            <option value="ACTIVE">Activas</option>
            <option value="INACTIVE">Desactivadas</option>
            <option value="ALL">Todas</option>
          </SelectField>
        </header>
        {recipes.isPending && <Spinner />}
        {recipes.isError && <Alert tone="error">{getErrorMessage(recipes.error)}</Alert>}
        {recipes.data && (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Fórmula</th>
                  <th className="num">Rinde</th>
                  <th>Insumos</th>
                  <th>Última vez</th>
                  {access.seeCosts && <th className="num">Costo estimado</th>}
                  <th className="table__actions" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {recipes.data.length === 0 && (
                  <tr>
                    <td colSpan={recipeCols} className="table__empty">
                      <div className="empty">
                        <Icon name="flask" size={28} />
                        {status === 'ACTIVE' ? 'Todavía no hay fórmulas.' : 'No hay fórmulas con este estado.'}
                        {access.manage && status === 'ACTIVE' && ' Cree una con «Nueva fórmula».'}
                      </div>
                    </td>
                  </tr>
                )}
                {recipes.data.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      {!r.isActive && (
                        <>
                          {' '}
                          <Badge tone="neutral">Desactivada</Badge>
                        </>
                      )}
                      <div className="small">{r.output.name}</div>
                      {r.notes && <div className="muted small">{r.notes}</div>}
                    </td>
                    <td className="num nowrap">{formatQuantity(r.baseQuantity, r.output.unit)}</td>
                    <td>
                      {r.lines.map((l) => `${l.name} ${formatQuantity(l.quantity, l.unit)}`).join(' · ')}
                      {r.lines.some((l) => l.stock < l.quantity) && (
                        <div className="muted small">
                          Falta stock de{' '}
                          {r.lines
                            .filter((l) => l.stock < l.quantity)
                            .map((l) => l.name)
                            .join(', ')}{' '}
                          para una tanda
                        </div>
                      )}
                    </td>
                    <td className="nowrap">
                      {r.lastProduction ? formatDate(r.lastProduction) : <span className="muted">Nunca</span>}
                      {r.productions > 0 && <div className="muted small">{r.productions} elaboración(es)</div>}
                    </td>
                    {access.seeCosts && (
                      <td className="num nowrap">
                        {r.estimatedCost != null ? (
                          <>
                            <strong>{formatBs(r.estimatedCost)}</strong>
                            {r.estimatedUnitCost != null && (
                              <div className="muted small">
                                {formatBs(r.estimatedUnitCost)} por {UNIT_SHORT[r.output.unit]}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="muted" title="Algún insumo no tiene stock con costo">
                            —
                          </span>
                        )}
                      </td>
                    )}
                    <td className="table__actions nowrap">
                      {access.produce && r.isActive && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Elaborar con ${r.name}`}
                          title="Elaborar"
                          onClick={() =>
                            setForm({
                              recipeId: r.id,
                              plannedQuantity: r.baseQuantity,
                              lines: r.lines.map((l) => ({
                                itemId: l.itemId,
                                quantity: l.quantity,
                              })),
                            })
                          }
                        >
                          <Icon name="flask" />
                        </button>
                      )}
                      {access.manage && (
                        <>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Editar ${r.name}`}
                            title="Editar"
                            onClick={() => setEditingRecipe(r)}
                          >
                            <Icon name="edit" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`${r.isActive ? 'Desactivar' : 'Activar'} ${r.name}`}
                            title={r.isActive ? 'Desactivar' : 'Activar'}
                            disabled={updateRecipe.isPending}
                            onClick={() => toggleActive(r)}
                          >
                            <Icon name={r.isActive ? 'power' : 'check'} />
                          </button>
                          {r.productions === 0 && (
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              aria-label={`Borrar ${r.name}`}
                              title="Borrar"
                              onClick={() => {
                                deleteRecipe.reset()
                                setDeletingRecipe(r)
                              }}
                            >
                              <Icon name="trash" />
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <header className="card__header">
          <div>
            <h2>Elaboraciones</h2>
            <p>Cada una descontó sus insumos y dio de alta lo obtenido. Ábrala para ver la merma y el costo.</p>
          </div>
        </header>
        <div className="card__body stack">
          <div className="toolbar">
            <SelectField
              label="Producto"
              className="visually-hidden-label"
              value={outputItemId}
              onChange={(e) => reset(setOutputItemId)(e.target.value)}
            >
              <option value="">Todos los productos</option>
              {outputs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </SelectField>
            <DateRange from={from} to={to} onFromChange={reset(setFrom)} onToChange={reset(setTo)} />
          </div>
          {totals && totals.productions > 0 && (
            <StatTiles
              tiles={[
                {
                  label: 'Elaboraciones',
                  value: String(totals.productions),
                  detail: outputItemId ? 'De este producto' : 'Todos los productos',
                },
                ...(outputItemId
                  ? [
                      {
                        label: 'Obtenido',
                        value: formatQuantity(
                          totals.producedQuantity,
                          outputs.find((o) => o.id === outputItemId)?.unit ?? 'KG',
                        ),
                        detail: 'En el período',
                      },
                    ]
                  : []),
                ...(access.seeCosts && totals.inputCost !== undefined
                  ? [
                      {
                        label: 'Costo de insumos',
                        value: formatBs(totals.inputCost),
                        detail: 'Sin mano de obra',
                      },
                    ]
                  : []),
                ...(access.seeCosts && outputItemId && totals.inputCost !== undefined && totals.producedQuantity > 0
                  ? [
                      {
                        label: 'Costo promedio',
                        value: formatBs(totals.inputCost / totals.producedQuantity),
                        detail: `Por ${UNIT_SHORT[outputs.find((o) => o.id === outputItemId)?.unit ?? 'KG']}`,
                      },
                    ]
                  : []),
              ]}
            />
          )}
        </div>
        {invalid && <Alert tone="error">{invalid}</Alert>}
        {!invalid && productions.isPending && <Spinner />}
        {!invalid && productions.isError && <Alert tone="error">{getErrorMessage(productions.error)}</Alert>}
        {!invalid && productions.data && (
          <div aria-busy={productions.isFetching}>
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha y producto</th>
                    <th className="num">Obtenido</th>
                    <th>Insumos</th>
                    {access.seeCosts && <th className="num">Costo</th>}
                    {access.seeCosts && <th className="num">Por unidad</th>}
                    <th className="table__actions" aria-label="Acciones" />
                  </tr>
                </thead>
                <tbody>
                  {productions.data.items.length === 0 && (
                    <tr>
                      <td colSpan={prodCols} className="table__empty">
                        <div className="empty">
                          <Icon name="flask" size={28} />
                          Todavía no hay elaboraciones
                          {outputItemId || from || to ? ' con estos filtros' : ''}.
                          {access.produce && ' Regístrelas con «Elaborar».'}
                        </div>
                      </td>
                    </tr>
                  )}
                  {productions.data.items.map((p) => (
                    <tr key={p.id} className="is-clickable" onClick={() => setViewing(p.id)}>
                      <td className="nowrap">
                        <strong>{formatDate(p.date)}</strong>
                        <div className="small">{p.output.name}</div>
                        <div className="muted small">
                          {p.recipe ? p.recipe.name : 'Sin fórmula'}
                          {p.createdBy && ` · por ${p.createdBy.name}`}
                        </div>
                      </td>
                      <td className="num nowrap">
                        {formatQuantity(p.producedQuantity, p.output.unit)}
                        {p.plannedQuantity !== null && p.plannedQuantity !== p.producedQuantity && (
                          <div className="muted small">de {formatQuantity(p.plannedQuantity, p.output.unit)}</div>
                        )}
                      </td>
                      <td>
                        {p.inputNames.slice(0, 3).join(', ')}
                        {p.inputs > 3 && <span className="muted"> y {p.inputs - 3} más</span>}
                        {p.notes && <div className="muted small">{p.notes}</div>}
                      </td>
                      {access.seeCosts && (
                        <td className="num nowrap">{p.inputCost !== undefined && formatBs(p.inputCost)}</td>
                      )}
                      {access.seeCosts && (
                        <td className="num nowrap">
                          <strong>{p.unitCost !== undefined && formatBs(p.unitCost)}</strong>
                          <div className="muted small">por {UNIT_SHORT[p.output.unit]}</div>
                        </td>
                      )}
                      <td className="table__actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Ver la elaboración de ${p.output.name} del ${formatDate(p.date)}`}
                          title="Ver"
                          onClick={(e) => {
                            e.stopPropagation()
                            setViewing(p.id)
                          }}
                        >
                          <Icon name="search" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {productions.data.total > productions.data.limit && (
              <div className="card__body">
                <Pagination
                  page={productions.data.page}
                  limit={productions.data.limit}
                  total={productions.data.total}
                  noun="elaboración(es)"
                  onChange={setPage}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <RecipeFormDialog
        open={editingRecipe !== undefined}
        recipe={editingRecipe}
        onClose={() => setEditingRecipe(undefined)}
      />
      <ConfirmDialog
        open={!!deletingRecipe}
        title="Borrar fórmula"
        message={
          deletingRecipe && (
            <>
              Se borrará la fórmula <strong>{deletingRecipe.name}</strong>. Nunca se usó.
            </>
          )
        }
        confirmLabel="Borrar"
        loading={deleteRecipe.isPending}
        error={deleteRecipe.isError ? getErrorMessage(deleteRecipe.error) : null}
        onClose={() => setDeletingRecipe(null)}
        onConfirm={() =>
          deletingRecipe &&
          deleteRecipe.mutate(deletingRecipe.id, {
            onSuccess: () => {
              toast.show('Fórmula borrada')
              setDeletingRecipe(null)
            },
          })
        }
      />
      <ProductionDialog
        id={viewing}
        onClose={() => setViewing(null)}
        onRepeat={(draft) => {
          setViewing(null)
          setForm(draft)
        }}
      />
      <ProductionFormDialog
        open={form !== null}
        draft={form}
        onClose={() => setForm(null)}
        onSaved={(id) => setViewing(id)}
      />
    </div>
  )
}
