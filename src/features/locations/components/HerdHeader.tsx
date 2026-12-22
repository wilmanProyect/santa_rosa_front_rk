import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ANIMALS_ROUTES } from '@/features/animals'
import { Can } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { Icon, PageHeader, Tabs } from '@/shared/ui'
import { LOCATIONS_ROUTES } from '../routes'

/** Encabezado común de Ubicaciones y Lotes, con las pestañas que llevan de una a otra. */
export function HerdHeader({ current, actions }: { current: 'ubicaciones' | 'lotes'; actions?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <>
      <PageHeader
        eyebrow="Ganado"
        title="Ubicaciones y lotes"
        description="Dónde está cada animal (corral, potrero, galpón) y con qué grupo se trabaja. La ubicación se cambia siempre con «Mover»."
        actions={actions}
      />
      <Tabs
        label="Ubicaciones y lotes"
        tabs={[
          { id: 'ubicaciones', label: 'Ubicaciones', icon: 'pin' },
          { id: 'lotes', label: 'Lotes', icon: 'layers' },
        ]}
        value={current}
        onChange={(next) => navigate(next === 'lotes' ? LOCATIONS_ROUTES.groups : LOCATIONS_ROUTES.locations)}
      />
    </>
  )
}

/** Acceso "Ubicar animales": el listado de animales vivos sin ubicación ni lote, para moverlos por grupos. */
export function PlaceAnimalsLink() {
  return (
    <Can permissions={[PERMISSIONS.ANIMALS_MOVE]}>
      <Link to={`${ANIMALS_ROUTES.list}?sinUbicar=1`} className="btn btn--secondary">
        <Icon name="animal" />
        Ubicar animales
      </Link>
    </Can>
  )
}
