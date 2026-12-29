import { useState } from 'react'
import { Link } from 'react-router'
import { ANIMALS_ROUTES, animalLabel } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Button, ConfirmDialog, DataItem, Dialog, Spinner, TextAreaField, useToast } from '@/shared/ui'
import { useDeletePenConsumption, usePenConsumption, useUpdatePenConsumption } from '../hooks/useInventory'
import { formatFactor, formatQuantity, useInventoryAccess } from '../lib/inventory'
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
  const [notes, setNotes] = useState(pen.notes ?? '')
  const [confirm, setConfirm] = useState(false)

  function save() {
    update.mutate(
      { id: pen.id, notes: notes.trim() || null },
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
          label="Cubre"
          value={
            pen.periodFrom === pen.date
              ? 'Ese día'
              : `Del ${formatDate(pen.periodFrom)} al ${formatDate(pen.date)} (desde el consumo anterior del corral)`
          }
        />
        <DataItem
          label="Animales"
          value={
            <>
              <strong>{pen.animalCount}</strong> al registrar
              {pen.countedAnimals !== pen.animalCount && (
                <div className="muted small">El sistema contaba {pen.countedAnimals}; se cuadró moviendo animales</div>
              )}
            </>
          }
        />
        {seeCosts && pen.totalCost !== undefined && <DataItem label="Costo total" value={<strong>{formatBs(pen.totalCost)}</strong>} />}
        {seeCosts && pen.costPerAnimal !== undefined && (
          <DataItem label="Promedio por animal" value={<strong>{formatBs(pen.costPerAnimal)}</strong>} />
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
              <th className="num">Promedio por animal</th>
              {seeCosts && <th className="num">Costo</th>}
              {seeCosts && <th className="num">Costo promedio</th>}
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

      <section className="stack stack--sm">
        <div>
          <strong>Reparto por animal</strong>
          <p className="muted small m-0">
            Cada animal suma su factor por edad por cada día que estuvo en el corral (un adulto, 1 por día). Si se
            corrige un movimiento o una fecha de nacimiento, el reparto se rehace solo.
          </p>
        </div>
        {pen.allocatedShare === 0 ? (
          <Alert tone="error">
            En ese período no había animales registrados en el corral (o solo crías que aún no comen): el costo no se
            cargó a ningún animal. Ubique los animales con la fecha en que entraron y se repartirá solo.
          </Alert>
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table pen-allocations">
              <thead>
                <tr>
                  <th>Animal</th>
                  <th className="num">Días</th>
                  <th className="num">Come</th>
                  <th className="num">Parte</th>
                  {seeCosts && <th className="num">Costo</th>}
                </tr>
              </thead>
              <tbody>
                {pen.allocations.map((a) => (
                  <tr key={a.animal.id}>
                    <td>
                      <Link to={ANIMALS_ROUTES.detail(a.animal.id)}>{animalLabel({ ...a.animal, isExternal: false })}</Link>
                    </td>
                    <td className="num">{a.days}</td>
                    <td className="num nowrap">
                      {a.days > 0 ? formatFactor(Math.round((a.points / a.days) * 1000) / 1000) : '—'}
                    </td>
                    <td className="num">{(a.share * 100).toLocaleString('es-BO', { maximumFractionDigits: 1 })} %</td>
                    {seeCosts && <td className="num nowrap">{a.cost !== undefined && formatBs(a.cost)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div className="stack stack--sm">
          {update.isError && <Alert tone="error">{getErrorMessage(update.error)}</Alert>}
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
      {move && (
        <p className="muted small">
          Si un producto o una cantidad están mal, anule el registro (el stock vuelve a sus compras) y regístrelo de nuevo.
          Si los animales no eran esos, corrija sus movimientos (con fecha) desde su ficha o Ubicaciones.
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
