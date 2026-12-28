import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate, nullable } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextField, useToast } from '@/shared/ui'
import { useResponsibles, useUpdateCustody } from '../hooks/useInventory'
import { formatQuantity } from '../lib/inventory'
import {
  CONDITION_LABELS,
  CONDITIONS,
  type AssetCondition,
  type InventoryBatch,
  type InventoryItem,
} from '../types/inventory.types'

interface CustodyFormDialogProps {
  open: boolean
  item: InventoryItem
  batch: InventoryBatch
  onClose(): void
}

/** Cambia el estado o el responsable de un ingreso de herramientas o equipos, sin tocar la compra. */
export function CustodyFormDialog({ open, item, batch, onClose }: CustodyFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Estado y responsable"
      description={
        <>
          <strong>{item.name}</strong> · ingreso del {formatDate(batch.receivedOn)}
          {batch.batchNumber && ` · serie ${batch.batchNumber}`} · {formatQuantity(batch.remaining, item.unit)}
        </>
      }
      size="sm"
      bare
    >
      <CustodyForm key={batch.id} batch={batch} onDone={onClose} />
    </Dialog>
  )
}

function CustodyForm({ batch, onDone }: { batch: InventoryBatch; onDone(): void }) {
  const toast = useToast()
  const save = useUpdateCustody()
  const responsibles = useResponsibles()
  const [condition, setCondition] = useState<AssetCondition>(batch.condition ?? 'GOOD')
  const [responsible, setResponsible] = useState(batch.responsible ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      { batchId: batch.id, body: { condition, responsible: nullable(responsible) } },
      {
        onSuccess: () => {
          toast.show('Estado actualizado')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {save.isError && <Alert tone="error">{getErrorMessage(save.error)}</Alert>}
        <SelectField
          label="Estado"
          required
          value={condition}
          hint="Si se rompió del todo o se perdió, regístrelo como baja con «Ajuste o baja»."
          onChange={(e) => setCondition(e.target.value as AssetCondition)}
        >
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {CONDITION_LABELS[c]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Responsable"
          maxLength={120}
          list="inv-custody-responsibles"
          placeholder="Quién la tiene a cargo"
          hint="Vacío: sin responsable."
          value={responsible}
          onChange={(e) => setResponsible(e.target.value)}
        />
        <datalist id="inv-custody-responsibles">
          {responsibles.data?.map((r) => <option key={r} value={r} />)}
        </datalist>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  )
}
