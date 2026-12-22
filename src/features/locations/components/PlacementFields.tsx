import { useState } from 'react'
import type { AnimalSummary, PlacementFilterValue } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { Button, SelectField, useToast } from '@/shared/ui'
import { fetchPlacedAnimals } from '../api/locations.api'
import { useAnimalGroups, useLocations } from '../hooks/useLocations'

const UNPLACED = '__unplaced__'

/**
 * Filtros del listado de animales por ubicación y lote actuales. "Sin ubicar" (sin ubicación
 * ni lote) es una opción de la ubicación y desactiva el filtro de lote.
 */
export function PlacementFilterFields({
  value,
  onChange,
}: {
  value: PlacementFilterValue
  onChange(value: PlacementFilterValue): void
}) {
  const { data: locations } = useLocations()
  const { data: groups } = useAnimalGroups()
  const openGroups = groups?.filter((g) => g.status === 'OPEN') ?? []
  const closedGroups = groups?.filter((g) => g.status === 'CLOSED') ?? []

  return (
    <>
      <SelectField
        label="Ubicación"
        className="visually-hidden-label"
        value={value.unplaced ? UNPLACED : (value.locationId ?? '')}
        onChange={(e) => {
          const v = e.target.value
          if (v === UNPLACED) onChange({ unplaced: true })
          else onChange({ ...value, unplaced: undefined, locationId: v || undefined })
        }}
      >
        <option value="">Todas las ubicaciones</option>
        <option value={UNPLACED}>Sin ubicar (ni corral ni lote)</option>
        {locations?.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
            {!l.isActive && ' (inactiva)'}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Lote"
        className="visually-hidden-label"
        value={value.groupId ?? ''}
        disabled={value.unplaced}
        onChange={(e) => onChange({ ...value, groupId: e.target.value || undefined })}
      >
        <option value="">Todos los lotes</option>
        {openGroups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
        {closedGroups.length > 0 && (
          <optgroup label="Cerrados">
            {closedGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </optgroup>
        )}
      </SelectField>
    </>
  )
}

/**
 * "Cargar corral" / "Cargar lote" para la jornada de pesaje y la aplicación sanitaria masiva:
 * agrega a la lista los animales vivos que hoy están en la ubicación o el lote elegido.
 */
export function LoadPlacementAnimals({
  onLoad,
  disabled,
}: {
  onLoad(animals: AnimalSummary[], source: string): void
  disabled?: boolean
}) {
  const toast = useToast()
  const { data: locations } = useLocations({ isActive: true })
  const { data: groups } = useAnimalGroups({ status: 'OPEN' })
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const [kind, id] = value.split(':')
    if (!id) return
    const name =
      kind === 'location' ? locations?.find((l) => l.id === id)?.name : groups?.find((g) => g.id === id)?.name
    setLoading(true)
    try {
      const animals = await fetchPlacedAnimals(kind === 'location' ? { locationId: id } : { groupId: id })
      if (animals.length === 0) toast.show(`${name ?? 'La selección'} no tiene animales`, 'info')
      else onLoad(animals, name ?? '')
      setValue('')
    } catch (err) {
      toast.show(getErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }

  const hasOptions = (locations?.length ?? 0) + (groups?.length ?? 0) > 0

  return (
    <div>
      <div className="load-placement">
      <SelectField
        label="Cargar corral o lote"
        value={value}
        disabled={disabled || loading || !hasOptions}
        onChange={(e) => setValue(e.target.value)}
      >
        <option value="">Elegir…</option>
        {locations && locations.length > 0 && (
          <optgroup label="Ubicaciones">
            {locations.map((l) => (
              <option key={l.id} value={`location:${l.id}`}>
                {l.name} ({l.occupancy.animals})
              </option>
            ))}
          </optgroup>
        )}
        {groups && groups.length > 0 && (
          <optgroup label="Lotes abiertos">
            {groups.map((g) => (
              <option key={g.id} value={`group:${g.id}`}>
                {g.name} ({g.occupancy.animals})
              </option>
            ))}
          </optgroup>
        )}
      </SelectField>
      <Button variant="secondary" icon="download" onClick={load} loading={loading} disabled={disabled || !value}>
        Cargar
      </Button>
      </div>
      <small className="field__hint">
        {hasOptions ? 'Agrega los animales vivos que hoy están en ese corral o lote.' : 'Todavía no hay ubicaciones ni lotes.'}
      </small>
    </div>
  )
}
