import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader, Tabs } from '@/shared/ui'
import { SALES_ROUTES } from '../routes'

/** Encabezado común de Oferta y Reservas, con las pestañas que llevan de una a otra. */
export function OffersHeader({ current, actions }: { current: 'oferta' | 'reservas'; actions?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <>
      <PageHeader
        eyebrow="Comercialización"
        title="Oferta y reservas"
        description="Animales publicados con su precio de lista y animales apartados para un cliente. Se puede reservar o vender un animal aunque no esté en oferta."
        actions={actions}
      />
      <Tabs
        label="Oferta y reservas"
        tabs={[
          { id: 'oferta', label: 'En oferta', icon: 'tag' },
          { id: 'reservas', label: 'Reservas', icon: 'calendar' },
        ]}
        value={current}
        onChange={(next) => navigate(next === 'reservas' ? SALES_ROUTES.reservations : SALES_ROUTES.offers)}
      />
    </>
  )
}
