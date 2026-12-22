import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  animalLabel,
  ANIMALS_ROUTES,
  AnimalThumb,
  GeneticCategoryText,
  SEX_LABELS,
  SHOW_CATEGORY_LABELS,
  SPECIES_LABELS,
} from '@/features/animals'
import { useAuth } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatAge, formatBs, formatDate, formatKg } from '@/shared/lib/format'
import { formatMoney } from '../lib/sale-money'
import { Badge, Button } from '@/shared/ui'
import { salesKeys } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import type { SaleOffer } from '../types/sales.types'

interface OfferCardProps {
  offer: SaleOffer
  selected: boolean
  onToggle(): void
  onEdit(): void
  onReserve(): void
  onWithdraw(): void
}

/** Animal en oferta: lo que un comprador pregunta primero, y las acciones. */
export function OfferCard({ offer, selected, onToggle, onEdit, onReserve, onWithdraw }: OfferCardProps) {
  const access = useSalesAccess()
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const { animal, reservation, lastWeight } = offer
  const label = animalLabel(animal)
  const parents = [offer.dam && `Madre: ${animalLabel(offer.dam)}`, offer.sire && `Padre: ${animalLabel(offer.sire)}`]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className={`offer-card${selected ? ' is-selected' : ''}`}>
      <div className="offer-card__top">
        <AnimalThumb
          photo={offer.photo}
          species={animal.species}
          size="lg"
          onExpired={() => void queryClient.invalidateQueries({ queryKey: salesKeys.all })}
        />
        <div className="offer-card__title">
          {can(PERMISSIONS.ANIMALS_READ) ? (
            <Link to={ANIMALS_ROUTES.detail(animal.id)} className="table__primary">
              {label}
            </Link>
          ) : (
            <strong>{label}</strong>
          )}
          <span className="muted small">
            {SPECIES_LABELS[animal.species]} · {animal.breed} · {SEX_LABELS[animal.sex]}
          </span>
          {offer.listPrice !== undefined && (
            <strong className="offer-card__price">
              {formatMoney(offer.listPrice, offer.currency)}
              {offer.currency !== 'BOB' && typeof offer.listPriceBs === 'number' && (
                <span className="money-secondary" title="Con el último tipo de cambio registrado">
                  ≈ {formatBs(offer.listPriceBs)}
                </span>
              )}
            </strong>
          )}
        </div>
        {access.sell && (
          <input
            type="checkbox"
            className="offer-card__check"
            aria-label={`Seleccionar ${label}`}
            checked={selected}
            onChange={onToggle}
          />
        )}
      </div>

      {reservation && (
        <Badge tone="info">
          Reservado para {reservation.customer.name} hasta el {formatDate(reservation.expiresOn)}
        </Badge>
      )}

      <dl className="offer-card__data small">
        <div>
          <dt>Edad</dt>
          <dd>
            {formatAge(animal.birthDate)}
            {offer.age?.showCategory && ` · ${SHOW_CATEGORY_LABELS[offer.age.showCategory]}`}
          </dd>
        </div>
        <div>
          <dt>Categoría</dt>
          <dd>
            <GeneticCategoryText category={animal.geneticCategory} confirmed={animal.geneticCategoryConfirmed} />
          </dd>
        </div>
        <div>
          <dt>Último peso</dt>
          <dd>
            {lastWeight ? (
              <>
                {formatKg(lastWeight.weightKg)}
                {lastWeight.isEstimated && ' (estimado)'}
                <span className="muted"> · {formatDate(lastWeight.weighedAt)}</span>
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>
      {parents && <p className="m-0 small muted">{parents}</p>}
      {offer.notes && <p className="m-0 small">{offer.notes}</p>}

      {access.manage && (
        <div className="offer-card__actions">
          {access.sell && (
            <Button size="sm" variant="ghost" icon="edit" onClick={onEdit}>
              Precio
            </Button>
          )}
          {!reservation && (
            <Button size="sm" variant="ghost" icon="calendar" onClick={onReserve}>
              Reservar
            </Button>
          )}
          <Button size="sm" variant="ghost" icon="close" onClick={onWithdraw}>
            Retirar
          </Button>
        </div>
      )}
    </li>
  )
}
