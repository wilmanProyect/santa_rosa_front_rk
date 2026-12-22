import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { animalLabel, type AnimalDetail, type AnimalSummary } from '@/features/animals'
import { formatDate } from '@/shared/lib/format'
import { formatMoney } from '../lib/sale-money'
import { Button, Icon } from '@/shared/ui'
import { useAnimalCommercial } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES, type NewSalePreset } from '../routes'
import { PutOnOfferDialog } from './OfferDialogs'
import { ReserveDialog } from './ReservationDialogs'

/** Cabecera de la ficha: "En oferta (Bs …)", "Reservado para …" o "Vendido: venta N.º …". */
export function AnimalCommercialSummary({ animal }: { animal: AnimalDetail }) {
  const access = useSalesAccess()
  const { data } = useAnimalCommercial(animal.id, access.read && !animal.isExternal)
  if (!data || (!data.offer && !data.reservation && !data.sale)) return null
  const { offer, reservation, sale } = data
  return (
    <span className="placement-summary small">
      <Icon name="cart" size={14} />
      {sale ? (
        <span>
          Vendido: <Link to={SALES_ROUTES.detail(sale.id)}>venta N.º {sale.number}</Link> a {sale.customer.name}
        </span>
      ) : (
        <span>
          {offer && (
            <Link to={SALES_ROUTES.offers}>
              En oferta{offer.listPrice !== undefined && ` (${formatMoney(offer.listPrice, offer.currency)})`}
            </Link>
          )}
          {offer && reservation && ' · '}
          {reservation && (
            <Link to={SALES_ROUTES.reservations}>
              Reservado para {reservation.customer.name} hasta el {formatDate(reservation.expiresOn)}
            </Link>
          )}
        </span>
      )}
    </span>
  )
}

/** Botones de la ficha para un animal vivo: poner en oferta, reservar y vender. */
export function AnimalCommercialActions({ animal }: { animal: AnimalDetail }) {
  const access = useSalesAccess()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'offer' | 'reserve' | null>(null)
  const sellable = !animal.isExternal && animal.status === 'ALIVE' && access.read && access.manage
  const { data } = useAnimalCommercial(animal.id, sellable)
  if (!sellable) return null

  return (
    <>
      {access.sell && data && !data.offer && (
        <Button variant="secondary" icon="tag" onClick={() => setDialog('offer')}>
          Poner en oferta
        </Button>
      )}
      {data && !data.reservation && (
        <Button variant="secondary" icon="calendar" onClick={() => setDialog('reserve')}>
          Reservar
        </Button>
      )}
      {access.sell && (
        <Button
          variant="secondary"
          icon="cart"
          onClick={() =>
            navigate(SALES_ROUTES.create, { state: { animalIds: [animal.id] } satisfies NewSalePreset })
          }
        >
          Vender
        </Button>
      )}
      <PutOnOfferDialog open={dialog === 'offer'} animals={[animal]} onClose={() => setDialog(null)} />
      <ReserveDialog open={dialog === 'reserve'} animal={animal} onClose={() => setDialog(null)} />
    </>
  )
}

/** Acción masiva del listado de animales: poner en oferta la selección. */
export function OfferSelectedButton({ animals, onOffered }: { animals: AnimalSummary[]; onOffered(): void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        icon="tag"
        disabled={animals.length === 0}
        title={animals.length === 1 ? animalLabel(animals[0]) : undefined}
        onClick={() => setOpen(true)}
      >
        Poner en oferta ({animals.length})
      </Button>
      <PutOnOfferDialog open={open} animals={animals} onClose={() => setOpen(false)} onDone={onOffered} />
    </>
  )
}
