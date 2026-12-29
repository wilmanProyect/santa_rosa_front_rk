import { useState } from 'react'
import { AnimalPicker, animalLabel, type AnimalSummary } from '@/features/animals'
import { formatDate } from '@/shared/lib/format'
import { Alert, Badge, Icon, SelectField } from '@/shared/ui'
import { formatFactor } from '../lib/inventory'
import type { PenAnimal } from '../types/inventory.types'

/** Los animales que el sistema tiene en el corral ese día, con su factor de consumo. */
export function PenAnimalsList({ present }: { present: PenAnimal[] }) {
  if (present.length === 0) return null
  return (
    <details className="pen-animals">
      <summary>
        Ver los {present.length} animal(es) del corral y cuánto come cada uno
      </summary>
      <ul className="pen-animals__list">
        {present.map((a) => (
          <li key={a.id}>
            <span>{animalLabel({ ...a, isExternal: false })}</span>
            <Badge tone={a.factor === 1 ? 'neutral' : 'info'}>{formatFactor(a.factor)}</Badge>
          </li>
        ))}
      </ul>
    </details>
  )
}

/**
 * Cuadre del corral: si comieron más animales de los que cuenta el sistema, se eligen los que
 * faltan (entran al corral); si comieron menos, se marcan los que ya no están (salen).
 */
export function PenReconcile({
  locationId,
  locationName,
  date,
  present,
  diff,
  canMove,
  added,
  onAdd,
  onUnadd,
  removed,
  onToggleRemoved,
  destination,
  onDestination,
  locations,
}: {
  locationId: string
  locationName: string
  date: string
  present: PenAnimal[]
  /** Comieron − cuenta el sistema. */
  diff: number
  canMove: boolean
  added: AnimalSummary[]
  onAdd(animal: AnimalSummary): void
  onUnadd(id: string): void
  removed: Set<string>
  onToggleRemoved(id: string): void
  destination: string
  onDestination(id: string): void
  locations: { id: string; name: string }[]
}) {
  const [pickError, setPickError] = useState<string | null>(null)
  if (diff === 0) return null
  const counted = present.length
  const when = formatDate(date)

  if (!canMove) {
    return (
      <Alert tone="error">
        El sistema cuenta {counted} animal(es) en {locationName} el {when}. Para registrar otra cantidad hay que
        mover los animales, y usted no tiene permiso para hacerlo: deje el número del sistema o pida que los muevan.
      </Alert>
    )
  }

  if (diff > 0) {
    const missing = diff - added.length
    return (
      <div className="pen-reconcile">
        <div className="pen-reconcile__head">
          <Icon name="alert" />
          <div>
            <strong>
              Comieron {counted + diff} y el sistema cuenta {counted}: elija {diff === 1 ? 'el que falta' : `los ${diff} que faltan`}.
            </strong>
            <p className="muted small m-0">
              Entran a {locationName} el {when}. Si estaban en otro corral, salen de aquel ese mismo día.
            </p>
          </div>
        </div>
        {added.length > 0 && (
          <ul className="pen-animals__list">
            {added.map((a) => (
              <li key={a.id}>
                <span>
                  {animalLabel(a)}
                  <span className="muted small">
                    {' '}
                    · {a.placement?.location ? `estaba en ${a.placement.location.name}` : 'sin corral'}
                  </span>
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  aria-label={`Quitar ${animalLabel(a)}`}
                  title="Quitar"
                  onClick={() => onUnadd(a.id)}
                >
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {missing > 0 && (
          <AnimalPicker
            label={`Animal que comió (${added.length + 1} de ${diff})`}
            species=""
            anySpecies
            status="ALIVE"
            value={null}
            hint={pickError ?? undefined}
            onChange={(_ref, animal) => {
              if (!animal) return
              if (present.some((p) => p.id === animal.id) || animal.placement?.location?.id === locationId) {
                return setPickError(`${animalLabel(animal)} ya está en ${locationName}.`)
              }
              if (added.some((a) => a.id === animal.id)) return setPickError('Ya lo eligió.')
              setPickError(null)
              onAdd(animal)
            }}
          />
        )}
      </div>
    )
  }

  const extra = -diff
  return (
    <div className="pen-reconcile">
      <div className="pen-reconcile__head">
        <Icon name="alert" />
        <div>
          <strong>
            Comieron {counted - extra} y el sistema cuenta {counted}: marque{' '}
            {extra === 1 ? 'el que ya no está' : `los ${extra} que ya no están`} ({removed.size} de {extra}).
          </strong>
          <p className="muted small m-0">
            Salen de {locationName} el {when}. Si se vendió o murió, regístrelo en su ficha: eso también lo saca.
          </p>
        </div>
      </div>
      <ul className="pen-animals__list">
        {present.map((a) => {
          const checked = removed.has(a.id)
          return (
            <li key={a.id}>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && removed.size >= extra}
                  onChange={() => onToggleRemoved(a.id)}
                />
                <span>{animalLabel({ ...a, isExternal: false })}</span>
              </label>
              <Badge tone={a.factor === 1 ? 'neutral' : 'info'}>{formatFactor(a.factor)}</Badge>
            </li>
          )
        })}
      </ul>
      <SelectField label="Pasan a" value={destination} onChange={(e) => onDestination(e.target.value)}>
        <option value="">Sin corral</option>
        {locations
          .filter((l) => l.id !== locationId)
          .map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
      </SelectField>
    </div>
  )
}
