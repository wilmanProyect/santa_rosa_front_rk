import { useId, useState } from 'react'
import { animalLabel, SPECIES_LABELS, useAnimals, type AnimalSummary } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import type { EntityRef } from '@/shared/types/api.types'
import { Badge, Icon } from '@/shared/ui'
import { formatMoney } from '../lib/sale-money'
import type { SaleOffer } from '../types/sales.types'

export type SellableAnimal = Pick<AnimalSummary, 'id' | 'earTag' | 'name' | 'species' | 'birthDate' | 'price'>

interface SaleAnimalPickerProps {
  offers: SaleOffer[]
  /** Cliente que tiene reservado cada animal. */
  reservedFor: Map<string, EntityRef>
  customer: EntityRef | null
  excludeIds: Set<string>
  onPick(animal: SellableAnimal): void
}

const MAX_OPTIONS = 10

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Buscador de animales vivos para vender: primero los que están en oferta. */
export function SaleAnimalPicker({ offers, reservedFor, customer, excludeIds, onPick }: SaleAnimalPickerProps) {
  const inputId = useId()
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const debounced = useDebouncedValue(search, 300)
  const { data, isFetching } = useAnimals(
    { isExternal: false, status: 'ALIVE', search: debounced || undefined, limit: MAX_OPTIONS },
    { enabled: open && can(PERMISSIONS.ANIMALS_READ) },
  )

  const term = fold(search.trim())
  const offered = offers.filter(
    ({ animal }) =>
      !excludeIds.has(animal.id) &&
      (!term || [animal.earTag, animal.name, animal.absidRegistry].some((t) => t && fold(t).includes(term))),
  )
  const offeredIds = new Set(offers.map((o) => o.animal.id))
  const options: { animal: SellableAnimal; offer?: SaleOffer }[] = [
    ...offered.slice(0, MAX_OPTIONS).map((offer) => ({ animal: offer.animal, offer })),
    ...(data?.items ?? [])
      .filter((a) => !offeredIds.has(a.id) && !excludeIds.has(a.id))
      .map((animal) => ({ animal })),
  ]

  return (
    <div className="field">
      <label htmlFor={inputId}>Agregar animal</label>
      <div className="picker">
        <div className="input-icon">
          <Icon name="search" />
          <input
            id={inputId}
            className="input"
            type="search"
            autoComplete="off"
            placeholder="Buscar por arete o nombre (primero, los que están en oferta)"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
              // Enter en el buscador no debe guardar la venta.
              if (e.key === 'Enter') e.preventDefault()
            }}
          />
        </div>
        {open && (
          <ul className="picker__list" role="listbox" aria-label="Animales">
            {options.length === 0 && (
              <li className="picker__empty">{isFetching ? 'Buscando…' : 'No hay coincidencias.'}</li>
            )}
            {options.map(({ animal, offer }) => {
              const reserved = reservedFor.get(animal.id)
              // Sin cliente elegido se permite: se toma el de la reserva.
              const blocked = !!reserved && !!customer && reserved.id !== customer.id
              return (
                <li key={animal.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="picker__option"
                    disabled={blocked}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onPick(animal)
                      setSearch('')
                    }}
                  >
                    <span>
                      {animalLabel(animal)}
                      <span className="muted small"> · {SPECIES_LABELS[animal.species]}</span>
                    </span>
                    <span className="row" style={{ gap: 4 }}>
                      {reserved && (
                        <Badge tone={blocked ? 'warning' : 'info'}>Reservado para {reserved.name}</Badge>
                      )}
                      {offer && (
                        <Badge tone="accent">
                          En oferta{offer.listPrice !== undefined && ` · ${formatMoney(offer.listPrice, offer.currency)}`}
                        </Badge>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
