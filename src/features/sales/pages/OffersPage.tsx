import { useState } from 'react'
import { useNavigate } from 'react-router'
import { animalLabel, SEX_LABELS, SPECIES_LABELS, type Sex, type Species } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { Alert, Button, ConfirmDialog, Icon, Pagination, SelectField, Spinner, useToast } from '@/shared/ui'
import { OfferCard } from '../components/OfferCard'
import { CatalogDialog, EditOfferDialog, PutOnOfferDialog } from '../components/OfferDialogs'
import { OffersHeader } from '../components/OffersHeader'
import { ReserveDialog } from '../components/ReservationDialogs'
import { useOffers, useWithdrawOffer } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES, type NewSalePreset } from '../routes'
import type { SaleOffer } from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 24

type Action = { kind: 'edit' | 'reserve' | 'withdraw'; offer: SaleOffer }

/** Catálogo de animales en oferta. */
export function OffersPage() {
  const access = useSalesAccess()
  const navigate = useNavigate()
  const toast = useToast()
  const withdraw = useWithdrawOffer()
  const [search, setSearch] = useState('')
  const [species, setSpecies] = useState<Species | ''>('')
  const [sex, setSex] = useState<Sex | ''>('')
  const [reserved, setReserved] = useState<'' | 'true' | 'false'>('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dialog, setDialog] = useState<'add' | 'catalog' | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const debounced = useDebouncedValue(search, 300)
  const { data, isPending, isError, error, isFetching } = useOffers({
    search: debounced || undefined,
    species: species || undefined,
    sex: sex || undefined,
    reserved: reserved === '' ? undefined : reserved === 'true',
    page,
    limit: PAGE_SIZE,
  })

  const filter =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  /** La selección es por animal, y se conserva al cambiar de página. */
  function toggle(animalId: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(animalId)) next.add(animalId)
      return next
    })
  }

  const closeAction = () => setAction(null)
  const actionOffer = (kind: Action['kind']) => (action?.kind === kind ? action.offer : null)
  const withdrawing = actionOffer('withdraw')
  const reserving = actionOffer('reserve')

  return (
    <div className="sales">
      <OffersHeader
        current="oferta"
        actions={
          <>
            <Button variant="secondary" icon="file" onClick={() => setDialog('catalog')}>
              Catálogo PDF
            </Button>
            {access.sell && (
              <Button icon="plus" onClick={() => setDialog('add')}>
                Poner en oferta
              </Button>
            )}
          </>
        }
      />

      <div className="toolbar">
        <div className="input-icon toolbar__search">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Buscar por arete, nombre o ABSID"
            aria-label="Buscar en la oferta"
            value={search}
            onChange={(e) => filter(setSearch)(e.target.value)}
          />
        </div>
        <SelectField
          label="Especie"
          className="visually-hidden-label"
          value={species}
          onChange={(e) => filter(setSpecies)(e.target.value as Species | '')}
        >
          <option value="">Ovinos y caprinos</option>
          {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
            <option key={s} value={s}>
              {SPECIES_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sexo"
          className="visually-hidden-label"
          value={sex}
          onChange={(e) => filter(setSex)(e.target.value as Sex | '')}
        >
          <option value="">Machos y hembras</option>
          {(Object.keys(SEX_LABELS) as Sex[]).map((s) => (
            <option key={s} value={s}>
              {SEX_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Reserva"
          className="visually-hidden-label"
          value={reserved}
          onChange={(e) => filter(setReserved)(e.target.value as typeof reserved)}
        >
          <option value="">Libres y reservados</option>
          <option value="false">Solo libres</option>
          <option value="true">Solo reservados</option>
        </SelectField>
      </div>

      {selected.size > 0 && (
        <div className="selection-bar" role="status">
          <span>
            <strong>{selected.size}</strong> seleccionado(s)
          </span>
          <div className="row">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Quitar selección
            </Button>
            <Button
              size="sm"
              icon="cart"
              onClick={() =>
                navigate(SALES_ROUTES.create, { state: { animalIds: [...selected] } satisfies NewSalePreset })
              }
            >
              Vender ({selected.size})
            </Button>
          </div>
        </div>
      )}

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {data && (
        <>
          {data.items.length === 0 ? (
            <div className="empty">
              <Icon name="tag" size={28} />
              No hay animales en oferta que coincidan con los filtros.
            </div>
          ) : (
            <ul className="offer-grid" aria-busy={isFetching}>
              {data.items.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  selected={selected.has(offer.animal.id)}
                  onToggle={() => toggle(offer.animal.id)}
                  onEdit={() => setAction({ kind: 'edit', offer })}
                  onReserve={() => setAction({ kind: 'reserve', offer })}
                  onWithdraw={() => {
                    withdraw.reset()
                    setAction({ kind: 'withdraw', offer })
                  }}
                />
              ))}
            </ul>
          )}
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="animal(es)" onChange={setPage} />
        </>
      )}

      <PutOnOfferDialog open={dialog === 'add'} onClose={() => setDialog(null)} />
      <CatalogDialog open={dialog === 'catalog'} onClose={() => setDialog(null)} />
      <EditOfferDialog offer={actionOffer('edit')} onClose={closeAction} />
      <ReserveDialog open={!!reserving} animal={reserving?.animal} onClose={closeAction} />
      <ConfirmDialog
        open={!!withdrawing}
        title="Retirar de la oferta"
        message={
          withdrawing && (
            <>
              <strong>{animalLabel(withdrawing.animal)}</strong> dejará de estar en oferta.
              {withdrawing.reservation && ' Su reserva sigue vigente: si corresponde, cancélela aparte.'}
            </>
          )
        }
        confirmLabel="Retirar"
        loading={withdraw.isPending}
        error={withdraw.isError ? getErrorMessage(withdraw.error) : null}
        onClose={closeAction}
        onConfirm={() =>
          withdrawing &&
          withdraw.mutate(withdrawing.id, {
            onSuccess: () => {
              toast.show('Retirado de la oferta')
              setSelected((current) => new Set([...current].filter((id) => id !== withdrawing.animal.id)))
              closeAction()
            },
          })
        }
      />
    </div>
  )
}
