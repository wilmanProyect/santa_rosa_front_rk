import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ANIMALS_ROUTES } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { ApiError, getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDate, formatDateTime, todayIso } from '@/shared/lib/format'
import {
  Alert,
  BackLink,
  Badge,
  Button,
  ConfirmDialog,
  DataItem,
  Dialog,
  PageHeader,
  Spinner,
  TextField,
  useToast,
} from '@/shared/ui'
import { GroupFormDialog } from '../components/GroupFormDialog'
import { MoveDialog } from '../components/MoveDialog'
import { SexSplit } from '../components/Occupancy'
import { PlacedAnimalsTable } from '../components/PlacedAnimalsTable'
import {
  useAnimalGroup,
  useCloseAnimalGroup,
  useDeleteAnimalGroup,
  useReopenAnimalGroup,
} from '../hooks/useLocations'
import { LOCATIONS_ROUTES } from '../routes'
import { GROUP_STATUS_LABELS, HERD_PURPOSE_LABELS, type AnimalGroupDetail } from '../types/locations.types'
import './locations.css'

export function AnimalGroupDetailPage() {
  const { groupId } = useParams()
  const { data: group, isPending, isError, error } = useAnimalGroup(groupId)
  if (isError) {
    return (
      <>
        <BackLink to={LOCATIONS_ROUTES.groups}>Lotes</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    )
  }
  if (isPending) return <Spinner />
  return <GroupView group={group} />
}

function GroupView({ group }: { group: AnimalGroupDetail }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const reopen = useReopenAnimalGroup()
  const remove = useDeleteAnimalGroup()
  const [dialog, setDialog] = useState<'edit' | 'move' | 'close' | 'occupied' | 'delete' | null>(null)

  const canManage = can(PERMISSIONS.ANIMAL_GROUPS_MANAGE)
  const canMove = can(PERMISSIONS.ANIMALS_MOVE)
  const open = group.status === 'OPEN'
  const count = group.animals.length

  return (
    <>
      <PageHeader
        eyebrow={<BackLink to={LOCATIONS_ROUTES.groups}>Lotes</BackLink>}
        title={
          <span>
            {group.name}
            <span className="row" style={{ marginTop: 8, gap: 6 }}>
              <Badge tone="accent">{HERD_PURPOSE_LABELS[group.purpose]}</Badge>
              <Badge tone={open ? 'success' : 'neutral'}>{GROUP_STATUS_LABELS[group.status]}</Badge>
            </span>
          </span>
        }
        actions={
          <>
            {canMove && count > 0 && (
              <Button icon="move" onClick={() => setDialog('move')}>
                Mover todo el lote
              </Button>
            )}
            {canManage && (
              <>
                <Button variant="secondary" icon="edit" onClick={() => setDialog('edit')}>
                  Editar
                </Button>
                {open ? (
                  <Button variant="secondary" icon="lock" onClick={() => setDialog(count > 0 ? 'occupied' : 'close')}>
                    Cerrar lote
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    icon="undo"
                    loading={reopen.isPending}
                    onClick={() =>
                      reopen.mutate(group.id, {
                        onSuccess: () => toast.show('Lote reabierto'),
                        onError: (err) => toast.show(getErrorMessage(err), 'error'),
                      })
                    }
                  >
                    Reabrir
                  </Button>
                )}
                <Button
                  variant="ghost"
                  icon="trash"
                  aria-label="Eliminar lote"
                  title="Eliminar lote"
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
        {!open && (
          <Alert tone="info">
            Lote cerrado el {formatDate(group.closedOn)}: no admite animales. Reábralo para volver a usarlo.
          </Alert>
        )}

        <section className="card">
          <header className="card__header">
            <h2>Datos</h2>
          </header>
          <div className="card__body">
            <dl className="data-list">
              <DataItem label="Apertura" value={formatDate(group.openedOn)} />
              {!open && <DataItem label="Cierre" value={formatDate(group.closedOn)} />}
              <DataItem label="Animales" value={group.occupancy.animals} />
              <DataItem label="Machos / hembras" value={<SexSplit occupancy={group.occupancy} />} />
              <DataItem label="Descripción" value={group.description} />
              <DataItem label="Última modificación" value={formatDateTime(group.updatedAt)} />
            </dl>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <div>
              <h2>Animales ({count})</h2>
              <p>Los que hoy están en el lote, en cualquier corral.</p>
            </div>
            {count > 0 && (
              <Link to={`${ANIMALS_ROUTES.list}?lote=${group.id}`} className="small">
                Ver en el listado de animales
              </Link>
            )}
          </header>
          <PlacedAnimalsTable
            animals={group.animals}
            show="location"
            canMove={canMove}
            empty={open ? 'El lote no tiene animales. Agréguelos con «Mover».' : 'El lote está cerrado.'}
          />
        </section>
      </div>

      <GroupFormDialog open={dialog === 'edit'} group={group} onClose={() => setDialog(null)} />

      <MoveDialog
        open={dialog === 'move'}
        source={{ kind: 'group', id: group.id, name: group.name, count }}
        onClose={() => setDialog(null)}
      />

      <CloseGroupDialog
        open={dialog === 'close'}
        group={group}
        onClose={() => setDialog(null)}
        onOccupied={() => setDialog('occupied')}
      />

      <ConfirmDialog
        open={dialog === 'occupied'}
        title="El lote tiene animales"
        message={
          <>
            Para cerrar <strong>{group.name}</strong> tiene que estar vacío, y hoy tiene {count}{' '}
            {count === 1 ? 'animal' : 'animales'}. Use «Mover todos» y elija <strong>Sacar del lote</strong> (o
            pasarlos a otro lote).
          </>
        }
        confirmLabel="Mover todos"
        tone="primary"
        onClose={() => setDialog(null)}
        onConfirm={() => setDialog(canMove ? 'move' : null)}
      />

      <ConfirmDialog
        open={dialog === 'delete'}
        title="Eliminar lote"
        message={
          <>
            ¿Eliminar el lote <strong>{group.name}</strong>? Solo se puede si nunca tuvo animales. Si ya tiene
            historial, ciérrelo.
          </>
        }
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          remove.mutate(group.id, {
            onSuccess: () => {
              toast.show(`Lote "${group.name}" eliminado`)
              navigate(LOCATIONS_ROUTES.groups)
            },
          })
        }
      />
    </>
  )
}

function CloseGroupDialog({
  open,
  group,
  onClose,
  onOccupied,
}: {
  open: boolean
  group: AnimalGroupDetail
  onClose(): void
  onOccupied(): void
}) {
  const toast = useToast()
  const close = useCloseAnimalGroup()
  const [date, setDate] = useState(todayIso())

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    close.mutate(
      { id: group.id, date },
      {
        onSuccess: () => {
          toast.show(`Lote "${group.name}" cerrado`)
          onClose()
        },
        onError: (err) => {
          // 409: todavía tiene animales.
          if (err instanceof ApiError && err.status === 409) onOccupied()
        },
      },
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title="Cerrar lote" size="sm" bare>
      <form className="dialog__form" onSubmit={handleSubmit}>
        <div className="dialog__body">
          {close.isError && !(close.error instanceof ApiError && close.error.status === 409) && (
            <Alert tone="error">{getErrorMessage(close.error)}</Alert>
          )}
          <p className="m-0">
            El lote <strong>{group.name}</strong> deja de admitir animales. Se puede reabrir después.
          </p>
          <TextField
            label="Fecha de cierre"
            type="date"
            required
            min={group.openedOn}
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <footer className="dialog__footer">
          <Button variant="secondary" onClick={onClose} disabled={close.isPending}>
            Cancelar
          </Button>
          <Button type="submit" icon="lock" loading={close.isPending}>
            Cerrar lote
          </Button>
        </footer>
      </form>
    </Dialog>
  )
}
