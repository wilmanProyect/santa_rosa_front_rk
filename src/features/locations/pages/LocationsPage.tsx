import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { Alert, Badge, Button, Icon, SelectField, Spinner } from '@/shared/ui'
import { HerdHeader, PlaceAnimalsLink } from '../components/HerdHeader'
import { LocationFormDialog } from '../components/LocationFormDialog'
import { OccupancyBar, SexSplit } from '../components/Occupancy'
import { useLocations } from '../hooks/useLocations'
import { LOCATIONS_ROUTES } from '../routes'
import { HERD_PURPOSE_LABELS, LOCATION_TYPE_LABELS, type HerdPurpose } from '../types/locations.types'
import './locations.css'

type ActiveFilter = 'true' | 'false' | ''

export function LocationsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [active, setActive] = useState<ActiveFilter>('true')
  const [purpose, setPurpose] = useState<HerdPurpose | ''>('')
  const [formOpen, setFormOpen] = useState(false)
  const { data: locations, isPending, isError, error } = useLocations({
    isActive: active === '' ? undefined : active === 'true',
    purpose: purpose || undefined,
  })

  return (
    <>
      <HerdHeader
        current="ubicaciones"
        actions={
          <>
            <PlaceAnimalsLink />
            {can(PERMISSIONS.LOCATIONS_MANAGE) && (
              <Button icon="plus" onClick={() => setFormOpen(true)}>
                Nueva ubicación
              </Button>
            )}
          </>
        }
      />

      <div className="toolbar">
        <SelectField
          label="Estado"
          className="visually-hidden-label"
          value={active}
          onChange={(e) => setActive(e.target.value as ActiveFilter)}
        >
          <option value="true">Activas</option>
          <option value="false">Inactivas</option>
          <option value="">Activas e inactivas</option>
        </SelectField>
        <SelectField
          label="Uso"
          className="visually-hidden-label"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value as HerdPurpose | '')}
        >
          <option value="">Todos los usos</option>
          {(Object.keys(HERD_PURPOSE_LABELS) as HerdPurpose[]).map((p) => (
            <option key={p} value={p}>
              {HERD_PURPOSE_LABELS[p]}
            </option>
          ))}
        </SelectField>
      </div>

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}

      {locations && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ubicación</th>
                <th>Tipo</th>
                <th>Uso</th>
                <th>Ocupación</th>
                <th>Machos / hembras</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {locations.length === 0 && (
                <tr>
                  <td colSpan={6} className="table__empty">
                    <div className="empty">
                      <Icon name="pin" size={28} />
                      {active === 'true' && !purpose
                        ? 'Todavía no hay ubicaciones. Cree los corrales de la cabaña con «Nueva ubicación».'
                        : 'No hay ubicaciones que coincidan con los filtros.'}
                    </div>
                  </td>
                </tr>
              )}
              {locations.map((l) => (
                <tr key={l.id} className="is-clickable" onClick={() => navigate(LOCATIONS_ROUTES.locationDetail(l.id))}>
                  <td>
                    <Link
                      to={LOCATIONS_ROUTES.locationDetail(l.id)}
                      className="table__primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {l.name}
                    </Link>
                    {l.description && <div className="muted small">{l.description}</div>}
                  </td>
                  <td>{LOCATION_TYPE_LABELS[l.type]}</td>
                  <td>{HERD_PURPOSE_LABELS[l.purpose]}</td>
                  <td style={{ minWidth: 160 }}>
                    <OccupancyBar location={l} />
                  </td>
                  <td>
                    <SexSplit occupancy={l.occupancy} />
                  </td>
                  <td>{l.isActive ? <Badge tone="success">Activa</Badge> : <Badge tone="neutral">Inactiva</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <LocationFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreated={(created) => navigate(LOCATIONS_ROUTES.locationDetail(created.id))}
      />
    </>
  )
}
