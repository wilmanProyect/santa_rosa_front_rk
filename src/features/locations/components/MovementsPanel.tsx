import { useState } from 'react'
import { Link } from 'react-router'
import { animalLabel, type AnimalDetail } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDate } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, Icon, Spinner, useToast } from '@/shared/ui'
import { useMovements, useUndoMovement } from '../hooks/useLocations'
import { LOCATIONS_ROUTES } from '../routes'
import type { Movement } from '../types/locations.types'
import { MoveDialog } from './MoveDialog'

/** Pestaña "Movimientos" de la ficha: historial de ubicaciones y lotes, con "Deshacer" en el actual. */
export function MovementsPanel({ animal }: { animal: AnimalDetail }) {
  const { can } = useAuth()
  const toast = useToast()
  const { data: movements, isPending, isError, error } = useMovements(animal.id)
  const undo = useUndoMovement()
  const [moving, setMoving] = useState(false)
  const [undoing, setUndoing] = useState<Movement | null>(null)

  const canMove = can(PERMISSIONS.ANIMALS_MOVE) && animal.status === 'ALIVE' && !animal.isExternal

  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Movimientos</h2>
          <p>Dónde estuvo el animal y en qué lote, del más reciente al más antiguo.</p>
        </div>
        {canMove && (
          <Button icon="move" onClick={() => setMoving(true)}>
            Mover
          </Button>
        )}
      </header>
      <div className="card__body">
        {isPending && <Spinner />}
        {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
        {movements && movements.length === 0 && (
          <div className="empty">
            <Icon name="pin" size={28} />
            Sin movimientos: el animal todavía no tiene ubicación ni lote.
          </div>
        )}
        {movements && movements.length > 0 && (
          <ol className="timeline">
            {movements.map((m) => {
              const current = m.leftOn === null
              return (
                <li key={m.id} className={current ? 'is-positive' : undefined}>
                  <div className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                    <strong>
                      <PlaceText movement={m} />
                    </strong>
                    {current && can(PERMISSIONS.ANIMALS_MOVE) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon="undo"
                        onClick={() => {
                          undo.reset()
                          setUndoing(m)
                        }}
                      >
                        Deshacer
                      </Button>
                    )}
                  </div>
                  <span className="muted small">
                    {current ? (
                      <>
                        Desde el {formatDate(m.enteredOn)} · <Badge tone="success">Actual</Badge>
                      </>
                    ) : (
                      <>
                        Del {formatDate(m.enteredOn)} al {formatDate(m.leftOn)}
                        {m.closedByExit && (
                          <>
                            {' '}
                            · <Badge tone="neutral">Salida</Badge>
                          </>
                        )}
                      </>
                    )}
                  </span>
                  {m.reason && <span className="small">{m.reason}</span>}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <MoveDialog
        open={moving}
        source={{ kind: 'animals', ids: [animal.id], label: animalLabel(animal) }}
        onClose={() => setMoving(false)}
      />

      <ConfirmDialog
        open={undoing !== null}
        title="Deshacer movimiento"
        message={
          <>
            ¿Deshacer el movimiento a <strong>{undoing && placeText(undoing)}</strong> del{' '}
            {undoing && formatDate(undoing.enteredOn)}? Se borra y, si el anterior se había cerrado ese mismo día,
            vuelve a ser el actual. Úselo solo para corregir un error.
          </>
        }
        confirmLabel="Deshacer"
        loading={undo.isPending}
        error={undo.isError ? getErrorMessage(undo.error) : null}
        onClose={() => setUndoing(null)}
        onConfirm={() =>
          undo.mutate(animal.id, {
            onSuccess: () => {
              toast.show('Movimiento deshecho')
              setUndoing(null)
            },
          })
        }
      />
    </section>
  )
}

function placeText(m: Pick<Movement, 'location' | 'group'>) {
  return [m.location?.name, m.group && `lote ${m.group.name}`].filter(Boolean).join(' · ') || 'Sin ubicación'
}

/** "Corral 5 · Lote Destetados 2026", con enlaces. */
function PlaceText({ movement }: { movement: Movement }) {
  const { location, group } = movement
  if (!location && !group) return <span className="muted">Sin ubicación ni lote</span>
  return (
    <>
      {location ? (
        <Link to={LOCATIONS_ROUTES.locationDetail(location.id)}>{location.name}</Link>
      ) : (
        <span className="muted">Sin ubicación</span>
      )}
      {' · '}
      {group ? (
        <>
          Lote <Link to={LOCATIONS_ROUTES.groupDetail(group.id)}>{group.name}</Link>
        </>
      ) : (
        <span className="muted">sin lote</span>
      )}
    </>
  )
}
