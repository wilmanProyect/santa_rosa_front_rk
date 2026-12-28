import { useState } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Button, ConfirmDialog, DataItem, Dialog, Spinner, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useDeletePenConsumption, usePenConsumption, useUpdatePenConsumption } from '../hooks/useInventory'
import { formatQuantity, useInventoryAccess } from '../lib/inventory'
import { CATEGORY_LABELS, type PenConsumptionDetail } from '../types/inventory.types'
import type { PenConsumptionDraft } from './PenConsumptionFormDialog'

/** Un consumo por corral: sus productos, lo que tocó a cada animal y lo que costó. */
export function PenConsumptionDialog({
  id,
  onClose,
  onRepeat,
}: {
  id: string | null
  onClose(): void
  /** «Repetir»: abre el formulario con los mismos productos. */
  onRepeat(draft: PenConsumptionDraft): void
}) {
  const { data, isPending, isError, error } = usePenConsumption(id)
  return (
    <Dialog
      open={!!id}
      onClose={onClose}
      title={data ? `Consumo en ${data.location.name}` : 'Consumo por corral'}
      description={data ? formatDate(data.date) : undefined}
      size="lg"
    >
      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {data && <Detail key={data.id} pen={data} onClose={onClose} onRepeat={onRepeat} />}
    </Dialog>
  )
}

function Detail({
  pen,
  onClose,
  onRepeat,
}: {
  pen: PenConsumptionDetail
  onClose(): void
  onRepeat(draft: PenConsumptionDraft): void
}) {
  const toast = useToast()
  const { seeCosts, move } = useInventoryAccess()
  const update = useUpdatePenConsumption()
  const remove = useDeletePenConsumption()
  const [editing, setEditing] = useState(false)
  const [animals, setAnimals] = useState(String(pen.animalCount))
  const [notes, setNotes] = useState(pen.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  function save() {
    const n = Number(animals)
    if (!Number.isInteger(n) || n < 1) return setFormError('Animales: un número entero mayor a 0.')
    setFormError(null)
    update.mutate(
      { id: pen.id, animalCount: n, notes: notes.trim() || null },
      {
        onSuccess: () => {
          toast.show('Consumo corregido')
          setEditing(false)
        },
      },
    )
  }

  return (
    <div className="stack">
      <dl className="data-list">
        <DataItem label="Corral" value={pen.location.name} />
        <DataItem label="Fecha" value={formatDate(pen.date)} />
        <DataItem
          label="Animales"
          value={
            <>
              <strong>{pen.animalCount}</strong>
              {pen.countedAnimals !== pen.animalCount && (
                <div className="muted small">El sistema contaba {pen.countedAnimals}</div>
              )}
            </>
          }
        />
        {seeCosts && pen.totalCost !== undefined && <DataItem label="Costo total" value={<strong>{formatBs(pen.totalCost)}</strong>} />}
        {seeCosts && pen.costPerAnimal !== undefined && (
          <DataItem label="Costo por animal" value={<strong>{formatBs(pen.costPerAnimal)}</strong>} />
        )}
        <DataItem
          label="Registrado"
          value={`${pen.createdBy ? `${pen.createdBy.name} · ` : ''}${formatDateTime(pen.createdAt)}`}
        />
        {pen.notes && <DataItem label="Observaciones" value={pen.notes} />}
      </dl>

      <div className="table-wrap table-wrap--flush">
        <table className="table">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Cantidad</th>
              <th className="num">Por animal</th>
              {seeCosts && <th className="num">Costo</th>}
              {seeCosts && <th className="num">Costo por animal</th>}
            </tr>
          </thead>
          <tbody>
            {pen.lines.map((l) => (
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
                <td className="num nowrap">{formatQuantity(l.quantityPerAnimal, l.unit)}</td>
                {seeCosts && <td className="num nowrap">{l.cost !== undefined && formatBs(l.cost)}</td>}
                {seeCosts && <td className="num nowrap">{l.costPerAnimal !== undefined && formatBs(l.costPerAnimal)}</td>}
              </tr>
            ))}
          </tbody>
          {seeCosts && pen.totalCost !== undefined && (
            <tfoot>
              <tr className="inv-total">
                <td colSpan={3}>Total</td>
                <td className="num nowrap">{formatBs(pen.totalCost)}</td>
                <td className="num nowrap">{pen.costPerAnimal !== undefined && formatBs(pen.costPerAnimal)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {editing && (
        <div className="stack stack--sm">
          {(formError || update.isError) && <Alert tone="error">{formError ?? getErrorMessage(update.error)}</Alert>}
          <TextField
            label="Animales que comieron"
            inputMode="numeric"
            hint={`El sistema contaba ${pen.countedAnimals}. Cambia el costo por animal; los productos no cambian.`}
            value={animals}
            onChange={(e) => setAnimals(e.target.value.replace(/\D/g, ''))}
          />
          <TextAreaField label="Observaciones" maxLength={500} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="row">
            <Button size="sm" loading={update.isPending} onClick={save}>
              Guardar
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {move && !editing && (
        <div className="row">
          <Button
            variant="secondary"
            icon="undo"
            onClick={() =>
              onRepeat({
                locationId: pen.location.id,
                lines: pen.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
              })
            }
          >
            Repetir
          </Button>
          <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>
            Corregir animales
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
      {move && (
        <p className="muted small">
          Si un producto o una cantidad están mal, anule el registro (el stock vuelve a sus compras) y regístrelo de nuevo.
        </p>
      )}

      <ConfirmDialog
        open={confirm}
        title="Anular consumo por corral"
        message={
          <>
            Se anularán los {pen.lines.length} consumo(s) de <strong>{pen.location.name}</strong> del{' '}
            {formatDate(pen.date)} y el stock volverá a sus compras.
          </>
        }
        confirmLabel="Anular"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(pen.id, {
            onSuccess: () => {
              toast.show('Consumo anulado')
              setConfirm(false)
              onClose()
            },
          })
        }
      />
    </div>
  )
}
