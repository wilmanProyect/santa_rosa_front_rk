import { useState } from 'react'
import { Link } from 'react-router'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Button, ConfirmDialog, DataItem, Dialog, Spinner, TextAreaField, useToast } from '@/shared/ui'
import { useDeleteProduction, useProduction, useUpdateProduction } from '../hooks/useInventory'
import { formatQuantity, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import { CATEGORY_LABELS, UNIT_SHORT, type ProductionDetail } from '../types/inventory.types'
import type { ProductionDraft } from './ProductionFormDialog'

/** Una elaboración: insumos que salieron, lo obtenido, la merma y el costo. */
export function ProductionDialog({
  id,
  onClose,
  onRepeat,
}: {
  id: string | null
  onClose(): void
  /** «Repetir»: abre el formulario con los mismos insumos. */
  onRepeat(draft: ProductionDraft): void
}) {
  const { data, isPending, isError, error } = useProduction(id)
  return (
    <Dialog
      open={!!id}
      onClose={onClose}
      title={data ? `Elaboración de ${data.output.name}` : 'Elaboración'}
      description={data ? formatDate(data.date) : undefined}
      size="lg"
    >
      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {data && <Detail key={data.id} production={data} onClose={onClose} onRepeat={onRepeat} />}
    </Dialog>
  )
}

function Detail({
  production: p,
  onClose,
  onRepeat,
}: {
  production: ProductionDetail
  onClose(): void
  onRepeat(draft: ProductionDraft): void
}) {
  const toast = useToast()
  const { seeCosts, produce } = useInventoryAccess()
  const update = useUpdateProduction()
  const remove = useDeleteProduction()
  const [editing, setEditing] = useState(false)
  const [notes, setNotes] = useState(p.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const unit = UNIT_SHORT[p.output.unit]
  const used = p.batch.movements > 0

  return (
    <div className="stack">
      <dl className="data-list">
        <DataItem
          label="Producto"
          value={
            <Link to={INVENTORY_ROUTES.detail(p.output.id)} className="table__primary">
              {p.output.name}
            </Link>
          }
        />
        <DataItem label="Fórmula" value={p.recipe?.name ?? <span className="muted">Sin fórmula</span>} />
        {p.plannedQuantity !== null && (
          <DataItem label="Se quiso elaborar" value={formatQuantity(p.plannedQuantity, p.output.unit)} />
        )}
        <DataItem label="Obtenido" value={<strong>{formatQuantity(p.producedQuantity, p.output.unit)}</strong>} />
        {p.shrinkage && (
          <DataItem
            label="Merma"
            value={
              <>
                {formatQuantity(
                  Math.round((p.shrinkage.inputQuantity - p.producedQuantity) * 1000) / 1000,
                  p.output.unit,
                )}{' '}
                ({String(p.shrinkage.percent).replace('.', ',')} %)
                <div className="muted small">
                  De {formatQuantity(p.shrinkage.inputQuantity, p.output.unit)} de insumos
                </div>
              </>
            }
          />
        )}
        {seeCosts && p.inputCost !== undefined && (
          <DataItem label="Costo de insumos" value={<strong>{formatBs(p.inputCost)}</strong>} />
        )}
        {seeCosts && p.unitCost !== undefined && (
          <DataItem label={`Costo por ${unit}`} value={<strong>{formatBs(p.unitCost)}</strong>} />
        )}
        <DataItem
          label="Lote elaborado"
          value={
            <>
              {p.batch.batchNumber ? `Lote ${p.batch.batchNumber}` : 'Sin n.º de lote'}
              {p.batch.expiresOn && ` · vence ${formatDate(p.batch.expiresOn)}`}
              <div className="muted small">Saldo: {formatQuantity(p.batch.remaining, p.output.unit)}</div>
            </>
          }
        />
        <DataItem
          label="Registrado"
          value={`${p.createdBy ? `${p.createdBy.name} · ` : ''}${formatDateTime(p.createdAt)}`}
        />
        {p.notes && <DataItem label="Observaciones" value={p.notes} />}
      </dl>

      <div className="table-wrap table-wrap--flush">
        <table className="table">
          <thead>
            <tr>
              <th>Insumo</th>
              <th className="num">Cantidad</th>
              {seeCosts && <th className="num">Costo</th>}
              {seeCosts && <th className="num">Parte del costo</th>}
            </tr>
          </thead>
          <tbody>
            {p.lines.map((l) => (
              <tr key={l.itemId}>
                <td>
                  <strong>{l.name}</strong>
                  <div className="muted small">
                    {CATEGORY_LABELS[l.category]}
                    {l.batches.length > 1 && ` · de ${l.batches.length} compras`}
                    {l.batches.some((b) => b.batchNumber) &&
                      ` · lote ${l.batches
                        .map((b) => b.batchNumber)
                        .filter(Boolean)
                        .join(', ')}`}
                  </div>
                </td>
                <td className="num nowrap">{formatQuantity(l.quantity, l.unit)}</td>
                {seeCosts && <td className="num nowrap">{l.cost !== undefined && formatBs(l.cost)}</td>}
                {seeCosts && (
                  <td className="num nowrap">
                    {l.cost !== undefined && p.inputCost ? `${Math.round((l.cost / p.inputCost) * 100)} %` : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {seeCosts && p.inputCost !== undefined && (
            <tfoot>
              <tr className="inv-total">
                <td colSpan={2}>Total</td>
                <td className="num nowrap">{formatBs(p.inputCost)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {editing && (
        <div className="stack stack--sm">
          {update.isError && <Alert tone="error">{getErrorMessage(update.error)}</Alert>}
          <TextAreaField
            label="Observaciones"
            maxLength={500}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="row">
            <Button
              size="sm"
              loading={update.isPending}
              onClick={() =>
                update.mutate(
                  { id: p.id, notes: notes.trim() || null },
                  {
                    onSuccess: () => {
                      toast.show('Observaciones guardadas')
                      setEditing(false)
                    },
                  },
                )
              }
            >
              Guardar
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {produce && !editing && (
        <div className="row">
          <Button
            variant="secondary"
            icon="undo"
            onClick={() =>
              onRepeat({
                recipeId: p.recipe?.id,
                outputItemId: p.output.id,
                plannedQuantity: p.plannedQuantity ?? undefined,
                lines: p.lines.map((l) => ({
                  itemId: l.itemId,
                  quantity: l.quantity,
                })),
              })
            }
          >
            Repetir
          </Button>
          <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>
            Observaciones
          </Button>
          <Button
            variant="ghost"
            icon="trash"
            onClick={() => {
              remove.reset()
              setConfirm(true)
            }}
          >
            Anular
          </Button>
        </div>
      )}
      {produce && (
        <p className="muted small">
          {used
            ? `Ya hay ${p.batch.movements} movimiento(s) con lo elaborado: para anular la elaboración, anúlelos primero.`
            : 'Si un insumo o una cantidad están mal, anule la elaboración (los insumos vuelven a sus compras) y regístrela de nuevo.'}
        </p>
      )}

      <ConfirmDialog
        open={confirm}
        title="Anular elaboración"
        message={
          <>
            Los {p.lines.length} insumo(s) vuelven al stock y se borra el lote de{' '}
            <strong>{formatQuantity(p.producedQuantity, p.output.unit)}</strong> de {p.output.name} del{' '}
            {formatDate(p.date)}.
          </>
        }
        confirmLabel="Anular"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(p.id, {
            onSuccess: () => {
              toast.show('Elaboración anulada')
              setConfirm(false)
              onClose()
            },
          })
        }
      />
    </div>
  )
}
