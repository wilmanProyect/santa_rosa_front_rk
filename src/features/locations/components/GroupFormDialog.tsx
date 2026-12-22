import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useCreateAnimalGroup, useUpdateAnimalGroup } from '../hooks/useLocations'
import { HERD_PURPOSE_LABELS, type AnimalGroup, type HerdPurpose } from '../types/locations.types'

interface GroupFormDialogProps {
  open: boolean
  /** Lote a editar; sin él, se abre uno nuevo. */
  group?: AnimalGroup | null
  onClose(): void
}

export function GroupFormDialog({ open, group, onClose }: GroupFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={group ? 'Editar lote' : 'Nuevo lote'}
      description="Grupo de manejo con un propósito. Puede estar en un corral o repartido en varios."
      size="sm"
      bare
    >
      <GroupForm key={group?.id ?? 'new'} group={group ?? null} onDone={onClose} />
    </Dialog>
  )
}

function GroupForm({ group, onDone }: { group: AnimalGroup | null; onDone(): void }) {
  const toast = useToast()
  const create = useCreateAnimalGroup()
  const update = useUpdateAnimalGroup()
  const mutation = group ? update : create

  const [name, setName] = useState(group?.name ?? '')
  const [purpose, setPurpose] = useState<HerdPurpose>(group?.purpose ?? 'REARING')
  const [openedOn, setOpenedOn] = useState(group?.openedOn ?? todayIso())
  const [description, setDescription] = useState(group?.description ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (group) {
      update.mutate(
        { id: group.id, body: { name: name.trim(), purpose, openedOn, description: description.trim() || null } },
        {
          onSuccess: () => {
            toast.show('Lote actualizado')
            onDone()
          },
        },
      )
    } else {
      create.mutate(
        { name: name.trim(), purpose, openedOn, description: description.trim() || undefined },
        {
          onSuccess: (created) => {
            toast.show(`Lote "${created.name}" abierto`)
            onDone()
          },
        },
      )
    }
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {mutation.isError && <Alert tone="error">{getErrorMessage(mutation.error)}</Alert>}
        <TextField
          label="Nombre"
          required
          maxLength={100}
          autoFocus
          placeholder="Ej. Destetados 2026"
          hint="No puede repetirse entre los lotes abiertos."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid-2">
          <SelectField
            label="Propósito"
            required
            value={purpose}
            onChange={(e) => setPurpose(e.target.value as HerdPurpose)}
          >
            {(Object.keys(HERD_PURPOSE_LABELS) as HerdPurpose[]).map((p) => (
              <option key={p} value={p}>
                {HERD_PURPOSE_LABELS[p]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Apertura"
            type="date"
            required
            max={todayIso()}
            value={openedOn}
            onChange={(e) => setOpenedOn(e.target.value)}
          />
        </div>
        <TextAreaField
          label="Descripción"
          maxLength={255}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          {group ? 'Guardar cambios' : 'Abrir lote'}
        </Button>
      </footer>
    </form>
  )
}
