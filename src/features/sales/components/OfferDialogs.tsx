import { useState, type FormEvent } from 'react'
import { AnimalPicker, animalLabel, SEX_LABELS, SPECIES_LABELS, type Sex, type Species } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { nullable, optional } from '@/shared/lib/format'
import { openPdf } from '@/shared/lib/open-pdf'
import { Alert, Button, Dialog, Icon, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { offersApi } from '../api/sales.api'
import { useCreateOffers, useUpdateOffer } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { AMOUNT_ERROR, amountInput, parseAmount } from '../lib/sale-money'
import { CURRENCY_SYMBOLS, MAX_SALE_ANIMALS, type Commission, type Currency, type SaleOffer } from '../types/sales.types'
import {
  COMMISSION_ERROR,
  commissionDraft,
  emptyCommission,
  parseCommission,
  type CommissionDraft,
} from '../lib/commission'
import { CommissionInput } from './CommissionInput'
import { CurrencySelect } from './ExchangeRate'

/** Animal que se pone en oferta; `price` es su precio registrado, que se propone. */
export interface OfferableAnimal {
  id: string
  earTag: string | null
  name: string | null
  price?: number | null
}

interface OfferRow {
  animal: OfferableAnimal
  currency: Currency
  price: string
  notes: string
  /** Vacía: la del lote o la del vendedor. */
  commission: CommissionDraft
}

/** Se propone el precio registrado del animal, que está en Bs. */
const toRow = (animal: OfferableAnimal): OfferRow => ({
  animal,
  currency: 'BOB',
  price: amountInput(animal.price),
  notes: '',
  commission: emptyCommission(),
})

/**
 * Al cambiar de moneda: en USD no se propone el precio del animal (está en Bs); de vuelta en Bs,
 * se vuelve a proponer. Lo que el usuario escribió se conserva.
 */
function switchCurrency(row: OfferRow, currency: Currency): OfferRow {
  const proposed = amountInput(row.animal.price)
  const untouched = row.price.trim() === '' || row.price === proposed
  return { ...row, currency, price: untouched ? (currency === 'BOB' ? proposed : '') : row.price }
}

/** Poner uno o varios animales en oferta. Se pueden agregar más en el diálogo. */
export function PutOnOfferDialog({
  open,
  animals = [],
  onClose,
  onDone,
}: {
  open: boolean
  animals?: OfferableAnimal[]
  onClose(): void
  onDone?(): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Poner en oferta"
      description="El precio de lista no cambia el precio registrado del animal."
      size="lg"
      bare
    >
      <OfferForm initial={animals} onClose={onClose} onDone={onDone} />
    </Dialog>
  )
}

function OfferForm({
  initial,
  onClose,
  onDone,
}: {
  initial: OfferableAnimal[]
  onClose(): void
  onDone?(): void
}) {
  const toast = useToast()
  const create = useCreateOffers()
  const { seeCommissions } = useSalesAccess()
  const [rows, setRows] = useState<OfferRow[]>(() => initial.map(toRow))
  const [lotCommission, setLotCommission] = useState(emptyCommission)
  const [error, setError] = useState<string | null>(null)

  const patch = (id: string, changes: Partial<OfferRow>) =>
    setRows((current) => current.map((r) => (r.animal.id === id ? { ...r, ...changes } : r)))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (rows.length > MAX_SALE_ANIMALS) {
      setError(`Se pueden poner en oferta hasta ${MAX_SALE_ANIMALS} animales a la vez.`)
      return
    }
    const bad = rows.find((r) => parseAmount(r.price) === null)
    if (bad) {
      setError(`${animalLabel(bad.animal)}: escriba ${AMOUNT_ERROR}.`)
      return
    }
    const lot = seeCommissions ? parseCommission(lotCommission) : undefined
    if (lot === null) {
      setError(`Comisión del lote: escriba ${COMMISSION_ERROR}, o déjela vacía.`)
      return
    }
    const commissions: (Commission | undefined)[] = []
    for (const r of rows) {
      const value = seeCommissions ? parseCommission(r.commission) : undefined
      if (value === null) {
        setError(`Comisión de ${animalLabel(r.animal)}: escriba ${COMMISSION_ERROR}, o déjela vacía.`)
        return
      }
      commissions.push(value)
    }
    create.mutate(
      {
        items: rows.map((r, i) => ({
          animalId: r.animal.id,
          currency: r.currency,
          listPrice: parseAmount(r.price)!,
          notes: optional(r.notes),
          commission: commissions[i],
        })),
        commission: lot,
      },
      {
        onSuccess: (offers) => {
          toast.show(offers.length === 1 ? 'Animal puesto en oferta' : `${offers.length} animales puestos en oferta`)
          onDone?.()
          onClose()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}
        <AnimalPicker
          label="Agregar animal"
          species=""
          anySpecies
          status="ALIVE"
          value={null}
          onChange={(_, animal) => {
            if (!animal) return
            if (rows.some((r) => r.animal.id === animal.id)) {
              toast.show(`${animalLabel(animal)} ya está en la lista`, 'info')
              return
            }
            setRows((current) => [...current, toRow(animal)])
          }}
        />
        {seeCommissions && (
          <div className="field">
            <label>Comisión del vendedor para este lote</label>
            <CommissionInput
              label="Comisión del lote"
              placeholder="La del vendedor"
              value={lotCommission}
              onChange={setLotCommission}
            />
            <small className="field__hint">
              Se aplica al vender estos animales. Cada animal puede tener la suya en su fila.
            </small>
          </div>
        )}
        {rows.length === 0 ? (
          <p className="m-0 muted">Busque los animales que quiere ofrecer.</p>
        ) : (
          <ul className="sale-lines">
            {rows.map((r) => {
              const label = animalLabel(r.animal)
              return (
                <li key={r.animal.id} className="sale-lines__row">
                  <strong className="sale-lines__name">{label}</strong>
                  <CurrencySelect
                    label={`Moneda de ${label}`}
                    value={r.currency}
                    onChange={(currency) =>
                      setRows((current) => current.map((x) => (x.animal.id === r.animal.id ? switchCurrency(x, currency) : x)))
                    }
                  />
                  <input
                    className="input sale-lines__price"
                    inputMode="decimal"
                    placeholder={`Precio ${CURRENCY_SYMBOLS[r.currency]}`}
                    aria-label={`Precio de lista de ${label} (${CURRENCY_SYMBOLS[r.currency]})`}
                    value={r.price}
                    onChange={(e) => patch(r.animal.id, { price: e.target.value })}
                  />
                  <input
                    className="input sale-lines__notes"
                    placeholder="Nota (opcional)"
                    maxLength={500}
                    aria-label={`Nota de ${label}`}
                    value={r.notes}
                    onChange={(e) => patch(r.animal.id, { notes: e.target.value })}
                  />
                  {seeCommissions && (
                    <CommissionInput
                      label={`Comisión de ${label}`}
                      placeholder={lotCommission.value.trim() ? 'La del lote' : 'La del vendedor'}
                      value={r.commission}
                      onChange={(commission) => patch(r.animal.id, { commission })}
                    />
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Quitar ${label}`}
                    title="Quitar"
                    onClick={() => setRows((current) => current.filter((x) => x.animal.id !== r.animal.id))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onClose} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={create.isPending} disabled={rows.length === 0}>
          Poner en oferta{rows.length > 1 && ` (${rows.length})`}
        </Button>
      </footer>
    </form>
  )
}

/** Cambiar el precio de lista o la nota de una oferta abierta. */
export function EditOfferDialog({ offer, onClose }: { offer: SaleOffer | null; onClose(): void }) {
  return (
    <Dialog
      open={!!offer}
      onClose={onClose}
      title="Editar oferta"
      description={offer && animalLabel(offer.animal)}
      size="sm"
      bare
    >
      {offer && <EditOfferForm offer={offer} onDone={onClose} />}
    </Dialog>
  )
}

function EditOfferForm({ offer, onDone }: { offer: SaleOffer; onDone(): void }) {
  const toast = useToast()
  const update = useUpdateOffer()
  const { seeCommissions } = useSalesAccess()
  const [commission, setCommission] = useState(() => commissionDraft(offer.commission))
  const [currency, setCurrency] = useState<Currency>(offer.currency)
  const [price, setPrice] = useState(amountInput(offer.listPrice))
  const [notes, setNotes] = useState(offer.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const listPrice = parseAmount(price)
    const parsed = seeCommissions ? parseCommission(commission) : undefined
    const problem =
      listPrice === null
        ? `Escriba ${AMOUNT_ERROR}.`
        : parsed === null
          ? `Comisión: escriba ${COMMISSION_ERROR}, o déjela vacía.`
          : null
    setError(problem)
    if (problem || listPrice === null || parsed === null) return
    update.mutate(
      // Con la moneda va siempre el precio: la API lo exige al cambiarla. Comisión vacía: se quita.
      {
        id: offer.id,
        body: {
          currency,
          listPrice,
          notes: nullable(notes),
          ...(seeCommissions ? { commission: parsed ?? null } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.show('Oferta actualizada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {(error || update.isError) && <Alert tone="error">{error ?? getErrorMessage(update.error)}</Alert>}
        <div className="field">
          <label htmlFor="offer-price">Precio de lista *</label>
          <div className="price-with-currency">
            <CurrencySelect
              label="Moneda"
              className="input sale-lines__currency"
              value={currency}
              onChange={(next) => {
                setCurrency(next)
                // El mismo número en otra moneda sería otro precio: se escribe de nuevo.
                setPrice(next === offer.currency ? amountInput(offer.listPrice) : '')
              }}
            />
            <input
              id="offer-price"
              className="input"
              required
              autoFocus
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </div>
        {seeCommissions && (
          <div className="field">
            <label>Comisión del vendedor</label>
            <CommissionInput label="Comisión" value={commission} onChange={setCommission} />
            <small className="field__hint">Vacía: la del vendedor.</small>
          </div>
        )}
        <TextAreaField label="Nota" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={update.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={update.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  )
}

/** Catálogo en PDF para ferias y remates (4 animales por página). */
export function CatalogDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Catálogo PDF"
      description="Los animales en oferta, con foto, edad, categoría, pesos y padres."
      size="sm"
      bare
    >
      <CatalogForm onDone={onClose} />
    </Dialog>
  )
}

function CatalogForm({ onDone }: { onDone(): void }) {
  const { seePrices } = useSalesAccess()
  const [title, setTitle] = useState('')
  const [species, setSpecies] = useState<Species | ''>('')
  const [sex, setSex] = useState<Sex | ''>('')
  const [prices, setPrices] = useState(seePrices)
  const [includeReserved, setIncludeReserved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await openPdf(
        () =>
          offersApi.catalog({
            title: optional(title),
            species: species || undefined,
            sex: sex || undefined,
            // Sin permiso para ver precios, pedirlos responde 403.
            prices: seePrices && prices,
            includeReserved,
          }),
        'catalogo.pdf',
      )
      onDone()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form className="dialog__form" onSubmit={(e) => void handleSubmit(e)}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label="Título"
          maxLength={100}
          placeholder="Catálogo de reproductores"
          hint="Por ejemplo, el nombre de la feria o del remate."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid-2">
          <SelectField label="Especie" value={species} onChange={(e) => setSpecies(e.target.value as Species | '')}>
            <option value="">Todas</option>
            {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
              <option key={s} value={s}>
                {SPECIES_LABELS[s]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Sexo" value={sex} onChange={(e) => setSex(e.target.value as Sex | '')}>
            <option value="">Todos</option>
            {(Object.keys(SEX_LABELS) as Sex[]).map((s) => (
              <option key={s} value={s}>
                {SEX_LABELS[s]}
              </option>
            ))}
          </SelectField>
        </div>
        {seePrices && (
          <label className="checkbox">
            <input type="checkbox" checked={prices} onChange={(e) => setPrices(e.target.checked)} />
            <span>Incluir precios (en un remate, conviene quitarlos)</span>
          </label>
        )}
        <label className="checkbox">
          <input type="checkbox" checked={includeReserved} onChange={(e) => setIncludeReserved(e.target.checked)} />
          <span>Incluir los reservados</span>
        </label>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="file" loading={busy}>
          Generar catálogo
        </Button>
      </footer>
    </form>
  )
}
