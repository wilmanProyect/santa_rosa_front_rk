import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { animalLabel, type AnimalDetail, type AnimalSummary } from '@/features/animals'
import { formatDate } from '@/shared/lib/format'
import { Button, Icon } from '@/shared/ui'
import { LOCATIONS_ROUTES } from '../routes'
import { MoveDialog } from './MoveDialog'

/** Cabecera de la ficha: "Corral 3 · Lote Destetados 2026 · desde 1 dic 2026", con enlaces. */
export function PlacementSummary({ animal }: { animal: AnimalDetail }) {
  if (animal.isExternal) return null
  const placement = animal.placement ?? null
  return (
    <span className="placement-summary small">
      <Icon name="pin" size={14} />
      {!placement ? (
        <span className="muted">Sin ubicar</span>
      ) : (
        <span>
          {placement.location ? (
            <Link to={LOCATIONS_ROUTES.locationDetail(placement.location.id)}>{placement.location.name}</Link>
          ) : (
            <span className="muted">Sin ubicación</span>
          )}
          {' · '}
          {placement.group ? (
            <>
              Lote <Link to={LOCATIONS_ROUTES.groupDetail(placement.group.id)}>{placement.group.name}</Link>
            </>
          ) : (
            <span className="muted">sin lote</span>
          )}
          <span className="muted"> · desde el {formatDate(placement.since)}</span>
        </span>
      )}
    </span>
  )
}

/** Botón "Mover" de la ficha (solo animales vivos de la cabaña). */
export function MoveAnimalButton({ animal }: { animal: AnimalDetail }) {
  const [open, setOpen] = useState(false)
  if (animal.isExternal || animal.status !== 'ALIVE') return null
  return (
    <>
      <Button variant="secondary" icon="move" onClick={() => setOpen(true)}>
        Mover
      </Button>
      <MoveDialog
        open={open}
        source={{ kind: 'animals', ids: [animal.id], label: animalLabel(animal) }}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

/**
 * Acción masiva del listado de animales: mover la selección. `onMoved` se avisa al cerrar el
 * diálogo (no al guardar): si vaciara la selección antes, el botón desaparecería con los avisos.
 */
export function MoveSelectedButton({ animals, onMoved }: { animals: AnimalSummary[]; onMoved(): void }) {
  const [open, setOpen] = useState(false)
  // Ref, no estado: sin avisos, el diálogo llama a onMoved y a onClose en el mismo evento.
  const moved = useRef(false)

  function close() {
    setOpen(false)
    if (moved.current) {
      moved.current = false
      onMoved()
    }
  }

  return (
    <>
      <Button size="sm" icon="move" onClick={() => setOpen(true)} disabled={animals.length === 0}>
        Mover ({animals.length})
      </Button>
      <MoveDialog
        open={open}
        source={
          animals.length > 0
            ? {
                kind: 'animals',
                ids: animals.map((a) => a.id),
                label: animals.length === 1 ? animalLabel(animals[0]) : `${animals.length} animales`,
              }
            : null
        }
        onClose={close}
        onMoved={() => {
          moved.current = true
        }}
      />
    </>
  )
}
