import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDate } from '@/shared/lib/format'
import { Alert, Button, Icon, SelectField, Spinner, Tabs } from '@/shared/ui'
import { GroupFormDialog } from '../components/GroupFormDialog'
import { HerdHeader, PlaceAnimalsLink } from '../components/HerdHeader'
import { SexSplit } from '../components/Occupancy'
import { useAnimalGroups } from '../hooks/useLocations'
import { LOCATIONS_ROUTES } from '../routes'
import { HERD_PURPOSE_LABELS, type GroupStatus, type HerdPurpose } from '../types/locations.types'
import './locations.css'

export function AnimalGroupsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState<GroupStatus>('OPEN')
  const [purpose, setPurpose] = useState<HerdPurpose | ''>('')
  const [formOpen, setFormOpen] = useState(false)
  const { data: groups, isPending, isError, error } = useAnimalGroups({ status, purpose: purpose || undefined })
  const closed = status === 'CLOSED'

  return (
    <>
      <HerdHeader
        current="lotes"
        actions={
          <>
            <PlaceAnimalsLink />
            {can(PERMISSIONS.ANIMAL_GROUPS_MANAGE) && (
              <Button icon="plus" onClick={() => setFormOpen(true)}>
                Nuevo lote
              </Button>
            )}
          </>
        }
      />

      <div className="toolbar">
        <Tabs<GroupStatus>
          label="Estado del lote"
          tabs={[
            { id: 'OPEN', label: 'Abiertos' },
            { id: 'CLOSED', label: 'Cerrados' },
          ]}
          value={status}
          onChange={setStatus}
        />
        <SelectField
          label="Propósito"
          className="visually-hidden-label"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value as HerdPurpose | '')}
        >
          <option value="">Todos los propósitos</option>
          {(Object.keys(HERD_PURPOSE_LABELS) as HerdPurpose[]).map((p) => (
            <option key={p} value={p}>
              {HERD_PURPOSE_LABELS[p]}
            </option>
          ))}
        </SelectField>
      </div>

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}

      {groups && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Lote</th>
                <th>Propósito</th>
                <th>Apertura</th>
                {closed && <th>Cierre</th>}
                <th className="num">Animales</th>
                <th>Machos / hembras</th>
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 && (
                <tr>
                  <td colSpan={closed ? 6 : 5} className="table__empty">
                    <div className="empty">
                      <Icon name="layers" size={28} />
                      {closed ? 'No hay lotes cerrados.' : 'No hay lotes abiertos.'}
                    </div>
                  </td>
                </tr>
              )}
              {groups.map((g) => (
                <tr key={g.id} className="is-clickable" onClick={() => navigate(LOCATIONS_ROUTES.groupDetail(g.id))}>
                  <td>
                    <Link
                      to={LOCATIONS_ROUTES.groupDetail(g.id)}
                      className="table__primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {g.name}
                    </Link>
                    {g.description && <div className="muted small">{g.description}</div>}
                  </td>
                  <td>{HERD_PURPOSE_LABELS[g.purpose]}</td>
                  <td className="nowrap">{formatDate(g.openedOn)}</td>
                  {closed && <td className="nowrap">{formatDate(g.closedOn)}</td>}
                  <td className="num">{g.occupancy.animals}</td>
                  <td>
                    <SexSplit occupancy={g.occupancy} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <GroupFormDialog open={formOpen} onClose={() => setFormOpen(false)} />
    </>
  )
}
