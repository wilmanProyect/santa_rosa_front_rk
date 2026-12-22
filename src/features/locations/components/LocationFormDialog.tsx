import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useCreateLocation, useUpdateLocation } from '../hooks/useLocations'
import {
  HERD_PURPOSE_LABELS,
  LOCATION_TYPE_LABELS,
  type HerdPurpose,
  type Location,
  type LocationType,
} from '../types/locations.types'

interface LocationFormDialogProps {
  open: boolean
  /** Ubicación a editar; sin ella, se crea una nueva. */
  location?: Location | null
  onClose(): void
  onCreated?(location: Location): void
}

export function LocationFormDialog({ open, location, onClose, onCreated }: LocationFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={location ? 'Editar ubicación' : 'Nueva ubicación'}
      description="Corral, potrero o galpón donde están los animales."
      size="sm"
      bare
    >
      <LocationForm key={location?.id ?? 'new'} location={location ?? null} onDone={onClose} onCreated={onCreated} />
    </Dialog>
  )
}

function LocationForm({
  location,
  onDone,
  onCreated,
}: {
  location: Location | null
  onDone(): void
  onCreated?(location: Location): void
}) {
  const toast = useToast()
  const create = useCreateLocation()
  const update = useUpdateLocation()
  const mutation = location ? update : create

  const [name, setName] = useState(location?.name ?? '')
  const [type, setType] = useState<LocationType>(location?.type ?? 'CORRAL')
  const [purpose, setPurpose] = useState<HerdPurpose>(location?.purpose ?? 'GENERAL')
  const [capacity, setCapacity] = useState(location?.capacity?.toString() ?? '')
  const [description, setDescription] = useState(location?.description ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const common = {
      name: name.trim(),
      type,
      purpose,
      capacity: capacity === '' ? null : Number(capacity),
    }
    if (location) {
      update.mutate(
        { id: location.id, body: { ...common, description: description.trim() || null } },
        {
          onSuccess: () => {
            toast.show('Ubicación actualizada')
            onDone()
          },
        },
      )
    } else {
      create.mutate(
        { ...common, description: description.trim() || undefined },
        {
          onSuccess: (created) => {
            toast.show(`Ubicación "${created.name}" creada`)
            onCreated?.(created)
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
          placeholder="Ej. Corral 3"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid-2">
          <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value as LocationType)}>
            {(Object.keys(LOCATION_TYPE_LABELS) as LocationType[]).map((t) => (
              <option key={t} value={t}>
                {LOCATION_TYPE_LABELS[t]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Uso" value={purpose} onChange={(e) => setPurpose(e.target.value as HerdPurpose)}>
            {(Object.keys(HERD_PURPOSE_LABELS) as HerdPurpose[]).map((p) => (
              <option key={p} value={p}>
                {HERD_PURPOSE_LABELS[p]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          label="Capacidad (animales)"
          type="number"
          min={1}
          step={1}
          hint="Vacío: sin límite. Superarla no impide mover animales, solo avisa."
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
        />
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
          {location ? 'Guardar cambios' : 'Crear ubicación'}
        </Button>
      </footer>
    </form>
  )
}
