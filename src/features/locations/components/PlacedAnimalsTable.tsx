import { useState } from 'react'
import { Link } from 'react-router'
import { ANIMALS_ROUTES, SEX_LABELS, animalLabel } from '@/features/animals'
import { formatAge, formatDate } from '@/shared/lib/format'
import { Button, Icon } from '@/shared/ui'
import { LOCATIONS_ROUTES } from '../routes'
import type { PlacedAnimal } from '../types/locations.types'
import { MoveDialog } from './MoveDialog'

interface PlacedAnimalsTableProps {
  animals: PlacedAnimal[]
  /** Columna extra: el lote (en una ubicación) o el corral (en un lote). */
  show: 'group' | 'location'
  /** Con `animals:move`: selección múltiple y "Mover". */
  canMove: boolean
  empty: string
}

/** Animales que hoy están en una ubicación o un lote, con selección para moverlos. */
export function PlacedAnimalsTable({ animals, show, canMove, empty }: PlacedAnimalsTableProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [moving, setMoving] = useState(false)

  // Si un animal ya no está (se movió), sale de la selección.
  const present = animals.filter((a) => selected.has(a.id))
  const allSelected = animals.length > 0 && present.length === animals.length

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <>
      {canMove && present.length > 0 && (
        <div className="selection-bar" role="status">
          <span>
            <strong>{present.length}</strong> seleccionado(s)
          </span>
          <div className="row">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Quitar selección
            </Button>
            <Button size="sm" icon="move" onClick={() => setMoving(true)}>
              Mover seleccionados ({present.length})
            </Button>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {canMove && (
                <th className="table__check">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    checked={allSelected}
                    disabled={animals.length === 0}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(animals.map((a) => a.id)))}
                  />
                </th>
              )}
              <th>Animal</th>
              <th>Sexo</th>
              <th>Edad</th>
              <th>{show === 'group' ? 'Lote' : 'Corral'}</th>
              <th>Desde</th>
            </tr>
          </thead>
          <tbody>
            {animals.length === 0 && (
              <tr>
                <td colSpan={canMove ? 6 : 5} className="table__empty">
                  <div className="empty">
                    <Icon name="animal" size={28} />
                    {empty}
                  </div>
                </td>
              </tr>
            )}
            {animals.map((a) => {
              const ref = show === 'group' ? a.group : a.location
              const isSelected = selected.has(a.id)
              return (
                <tr key={a.id} className={isSelected ? 'is-selected' : undefined}>
                  {canMove && (
                    <td className="table__check">
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${animalLabel(a)}`}
                        checked={isSelected}
                        onChange={() => toggle(a.id)}
                      />
                    </td>
                  )}
                  <td>
                    <Link to={ANIMALS_ROUTES.detail(a.id)} className="table__primary">
                      {a.earTag ?? <span className="muted">Sin arete</span>}
                    </Link>
                    {a.name && <div className="muted small">{a.name}</div>}
                  </td>
                  <td>{SEX_LABELS[a.sex]}</td>
                  <td className="nowrap">{formatAge(a.birthDate)}</td>
                  <td>
                    {ref ? (
                      <Link
                        to={
                          show === 'group'
                            ? LOCATIONS_ROUTES.groupDetail(ref.id)
                            : LOCATIONS_ROUTES.locationDetail(ref.id)
                        }
                      >
                        {ref.name}
                      </Link>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="nowrap">{formatDate(a.since)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <MoveDialog
        open={moving}
        source={
          present.length > 0
            ? {
                kind: 'animals',
                ids: present.map((a) => a.id),
                label: present.length === 1 ? animalLabel(present[0]) : `${present.length} animales`,
              }
            : null
        }
        onClose={() => setMoving(false)}
        onMoved={() => setSelected(new Set())}
      />
    </>
  )
}
