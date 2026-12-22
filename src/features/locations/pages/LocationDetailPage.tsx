import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ANIMALS_ROUTES } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { ApiError, getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDateTime } from '@/shared/lib/format'
import { Alert, BackLink, Badge, Button, ConfirmDialog, DataItem, PageHeader, Spinner, useToast } from '@/shared/ui'
import { LocationFormDialog } from '../components/LocationFormDialog'
import { MoveDialog } from '../components/MoveDialog'
import { OccupancyBar, SexSplit } from '../components/Occupancy'
import { PlacedAnimalsTable } from '../components/PlacedAnimalsTable'
import { useDeleteLocation, useLocation, useUpdateLocation } from '../hooks/useLocations'
import { LOCATIONS_ROUTES } from '../routes'
import { HERD_PURPOSE_LABELS, LOCATION_TYPE_LABELS, type LocationDetail } from '../types/locations.types'
import './locations.css'

export function LocationDetailPage() {
  const { locationId } = useParams()
  const { data: location, isPending, isError, error } = useLocation(locationId)
  if (isError) {
    return (
      <>
        <BackLink to={LOCATIONS_ROUTES.locations}>Ubicaciones</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    )
  }
  if (isPending) return <Spinner />
  return <LocationView location={location} />
}

function LocationView({ location }: { location: LocationDetail }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const update = useUpdateLocation()
  const remove = useDeleteLocation()
  const [dialog, setDialog] = useState<'edit' | 'move' | 'delete' | 'occupied' | null>(null)

  const canManage = can(PERMISSIONS.LOCATIONS_MANAGE)
  const canMove = can(PERMISSIONS.ANIMALS_MOVE)
  const count = location.animals.length

  function setActive(isActive: boolean) {
    // Desactivar exige que esté vacía: con animales, se ofrece moverlos antes.
    if (!isActive && count > 0) {
      setDialog('occupied')
      return
    }
    update.mutate(
      { id: location.id, body: { isActive } },
      {
        onSuccess: () => toast.show(isActive ? 'Ubicación activada' : 'Ubicación desactivada'),
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) setDialog('occupied')
          else toast.show(getErrorMessage(err), 'error')
        },
      },
    )
  }

  return (
    <>
      <PageHeader
        eyebrow={<BackLink to={LOCATIONS_ROUTES.locations}>Ubicaciones</BackLink>}
        title={
          <span>
            {location.name}
            <span className="row" style={{ marginTop: 8, gap: 6 }}>
              <Badge tone="info">{LOCATION_TYPE_LABELS[location.type]}</Badge>
              <Badge tone="accent">{HERD_PURPOSE_LABELS[location.purpose]}</Badge>
              {!location.isActive && <Badge tone="neutral">Inactiva</Badge>}
            </span>
          </span>
        }
        actions={
          <>
            {canMove && count > 0 && (
              <Button icon="move" onClick={() => setDialog('move')}>
                Mover todo el corral
              </Button>
            )}
            {canManage && (
              <>
                <Button variant="secondary" icon="edit" onClick={() => setDialog('edit')}>
                  Editar
                </Button>
                <Button
                  variant="secondary"
                  icon="power"
                  loading={update.isPending}
                  onClick={() => setActive(!location.isActive)}
                >
                  {location.isActive ? 'Desactivar' : 'Activar'}
                </Button>
                <Button
                  variant="ghost"
                  icon="trash"
                  aria-label="Eliminar ubicación"
                  title="Eliminar ubicación"
                  onClick={() => {
                    remove.reset()
                    setDialog('delete')
                  }}
                />
              </>
            )}
          </>
        }
      />

      <div className="stack">
        {!location.isActive && (
          <Alert tone="info">Ubicación desactivada: no admite animales nuevos. Actívela para volver a usarla.</Alert>
        )}

        <section className="card">
          <header className="card__header">
            <h2>Datos</h2>
          </header>
          <div className="card__body">
            <dl className="data-list">
              <DataItem label="Ocupación" value={<OccupancyBar location={location} />} />
              <DataItem label="Machos / hembras" value={<SexSplit occupancy={location.occupancy} />} />
              <DataItem
                label="Capacidad"
                value={location.capacity === null ? 'Sin límite definido' : `${location.capacity} animales`}
              />
              <DataItem label="Descripción" value={location.description} />
              <DataItem label="Última modificación" value={formatDateTime(location.updatedAt)} />
            </dl>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <div>
              <h2>Animales ({count})</h2>
              <p>Los que hoy están en {location.name}. Seleccione varios para moverlos juntos.</p>
            </div>
            {count > 0 && (
              <Link to={`${ANIMALS_ROUTES.list}?ubicacion=${location.id}`} className="small">
                Ver en el listado de animales
              </Link>
            )}
          </header>
          <PlacedAnimalsTable
            animals={location.animals}
            show="group"
            canMove={canMove}
            empty="No hay animales en esta ubicación."
          />
        </section>
      </div>

      <LocationFormDialog open={dialog === 'edit'} location={location} onClose={() => setDialog(null)} />

      <MoveDialog
        open={dialog === 'move'}
        source={{ kind: 'location', id: location.id, name: location.name, count }}
        onClose={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog === 'occupied'}
        title="La ubicación tiene animales"
        message={
          <>
            Para desactivar <strong>{location.name}</strong> tiene que estar vacía, y hoy hay {count}{' '}
            {count === 1 ? 'animal' : 'animales'}. Muévalos a otra ubicación (o sáquelos) y vuelva a intentarlo.
          </>
        }
        confirmLabel="Mover todos"
        tone="primary"
        onClose={() => setDialog(null)}
        onConfirm={() => setDialog(canMove ? 'move' : null)}
      />

      <ConfirmDialog
        open={dialog === 'delete'}
        title="Eliminar ubicación"
        message={
          <>
            ¿Eliminar <strong>{location.name}</strong>? Solo se puede si nunca tuvo animales. Si ya tiene historial,
            desactívela.
          </>
        }
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          remove.mutate(location.id, {
            onSuccess: () => {
              toast.show(`Ubicación "${location.name}" eliminada`)
              navigate(LOCATIONS_ROUTES.locations)
            },
          })
        }
      />
    </>
  )
}
