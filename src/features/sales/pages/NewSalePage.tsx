import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { animalLabel, animalsApi, parsePrice } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, optional, todayIso } from '@/shared/lib/format'
import type { EntityRef } from '@/shared/types/api.types'
import { Alert, BackLink, Button, Icon, PageHeader, SelectField, Spinner, TextAreaField, TextField } from '@/shared/ui'
import { CustomerPicker } from '../components/CustomerPicker'
import { MissingRateAlert } from '../components/ExchangeRate'
import { emptyPaymentMeta, PaymentFields } from '../components/PaymentFields'
import { SaleAnimalPicker, type SellableAnimal } from '../components/SaleAnimalPicker'
import { useAvailability, useCreateSale, useExchangeRateOn, useSellers } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import {
  AMOUNT_ERROR,
  amountInput,
  convert,
  formatMoney,
  formatRate,
  parseAmount,
  subtract,
  sumAmounts,
} from '../lib/sale-money'
import { SALES_ROUTES, type NewSalePreset, type SaleCreatedState } from '../routes'
import {
  CURRENCIES,
  CURRENCY_LABELS,
  CURRENCY_SYMBOLS,
  MAX_SALE_ANIMALS,
  SALE_CHANNEL_LABELS,
  type Currency,
  type Reservation,
  type SaleChannel,
  type SaleOffer,
} from '../types/sales.types'
import './sales.css'

/** Registrar una venta. Los animales y el cliente pueden venir elegidos (oferta, reserva, ficha). */
export function NewSalePage() {
  const preset = (useLocation().state as NewSalePreset | null) ?? {}
  const availability = useAvailability()
  const ids = preset.animalIds ?? []
  // Los que no están en oferta traen su precio registrado de la ficha.
  const presetAnimals = useQuery({
    queryKey: ['sales', 'new-sale-animals', ids],
    queryFn: () => Promise.all(ids.map((id) => animalsApi.get(id))),
    enabled: ids.length > 0,
  })

  // Se espera la consulta nueva: con datos viejos se propondrían precios o reservas que ya cambiaron.
  const ready =
    availability.data &&
    availability.isFetchedAfterMount &&
    (ids.length === 0 || (presetAnimals.data && presetAnimals.isFetchedAfterMount))
  const error = availability.error ?? presetAnimals.error

  if (ready) {
    return (
      <NewSaleForm
        offers={availability.data.offers}
        reservations={availability.data.reservations}
        initialAnimals={presetAnimals.data ?? []}
        initialCustomer={preset.customer ?? null}
        refreshAvailability={() => void availability.refetch()}
      />
    )
  }
  return (
    <>
      <PageHeader eyebrow={<BackLink to={SALES_ROUTES.list}>Ventas</BackLink>} title="Nueva venta" />
      {error ? <Alert tone="error">{getErrorMessage(error)}</Alert> : <Spinner />}
    </>
  )
}

interface Line {
  animal: SellableAnimal
  /** Lo escrito por el usuario; null: el precio propuesto (oferta o ficha, en la moneda de la venta). */
  price: string | null
}

type PaymentMode = 'FULL' | 'PART' | 'LATER'

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  FULL: 'Paga todo',
  PART: 'Paga una parte',
  LATER: 'Paga después',
}

function NewSaleForm({
  offers,
  reservations,
  initialAnimals,
  initialCustomer,
  refreshAvailability,
}: {
  offers: SaleOffer[]
  reservations: Reservation[]
  initialAnimals: SellableAnimal[]
  initialCustomer: EntityRef | null
  refreshAvailability(): void
}) {
  const navigate = useNavigate()
  const access = useSalesAccess()
  const create = useCreateSale()
  const { data: sellers } = useSellers(true)
  // Bloqueo inmediato: dos clics seguidos llegan antes de que el botón se deshabilite.
  const submitting = useRef(false)

  const offerByAnimal = new Map(offers.map((o) => [o.animal.id, o]))
  const reservedFor = new Map(reservations.map((r) => [r.animal.id, r.customer]))
  const toLine = (animal: SellableAnimal): Line => ({ animal, price: null })

  const [customer, setCustomer] = useState<EntityRef | null>(
    () => initialCustomer ?? initialAnimals.map((a) => reservedFor.get(a.id)).find(Boolean) ?? null,
  )
  const [channel, setChannel] = useState<SaleChannel>('DIRECT')
  const [eventName, setEventName] = useState('')
  const [sellerId, setSellerId] = useState('')
  const [soldOn, setSoldOn] = useState(todayIso())
  const [currency, setCurrency] = useState<Currency>('BOB')
  // Tipo de cambio de la fecha de la venta: para vender en dólares y para proponer precios en la otra moneda.
  const rateQuery = useExchangeRateOn(soldOn)
  const rate = rateQuery.data?.rate
  const rateMissing = rateQuery.data === null
  const [lines, setLines] = useState<Line[]>(() => initialAnimals.map(toLine))
  const [discount, setDiscount] = useState('')
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(access.collect ? 'FULL' : 'LATER')
  const [partial, setPartial] = useState('')
  const [payment, setPayment] = useState(emptyPaymentMeta)
  const [dueOn, setDueOn] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  /** Precio propuesto: el de la oferta y si no el de la ficha (en Bs), convertido si hace falta. */
  function proposedPrice(animal: SellableAnimal): string {
    const offer = offerByAnimal.get(animal.id)
    const source =
      offer?.listPrice !== undefined
        ? { value: offer.listPrice, currency: offer.currency }
        : animal.price
          ? { value: animal.price, currency: 'BOB' as Currency }
          : null
    if (!source) return ''
    if (source.currency === currency) return amountInput(source.value)
    return rate ? amountInput(convert(source.value, source.currency, currency, rate)) : ''
  }
  const priceText = (line: Line) => line.price ?? proposedPrice(line.animal)
  const needsRate =
    currency !== 'BOB' ||
    lines.some((l) => {
      const offer = offerByAnimal.get(l.animal.id)
      return l.price === null && (offer ? offer.currency : 'BOB') !== currency
    })

  const prices = lines.map((l) => parseAmount(priceText(l)))
  const subtotal = sumAmounts(prices.map((p) => p ?? 0))
  const discountValue = discount.trim() ? parsePrice(discount) : 0
  const total = subtract(subtotal, discountValue ?? 0)
  const paid = paymentMode === 'FULL' ? total : paymentMode === 'PART' ? (parseAmount(partial) ?? 0) : 0
  const balance = subtract(total, paid)
  const earliest = lines
    .map((l) => l.animal.birthDate)
    .filter(Boolean)
    .sort()
    .pop()

  /** Cliente que lo tiene reservado, si no es el de esta venta. */
  const reservedForOther = (animalId: string) => {
    const reserved = reservedFor.get(animalId)
    return reserved && reserved.id !== customer?.id ? reserved : null
  }

  function addAnimal(animal: SellableAnimal) {
    setLines((current) => (current.some((l) => l.animal.id === animal.id) ? current : [...current, toLine(animal)]))
    const reserved = reservedFor.get(animal.id)
    if (!customer && reserved) setCustomer(reserved)
  }

  function validate(): string | null {
    if (!customer) return 'Elija el cliente.'
    if (channel !== 'DIRECT' && !eventName.trim()) return 'Escriba el nombre de la feria o del remate.'
    if (currency !== 'BOB' && rateMissing)
      return `Falta el tipo de cambio del ${formatDate(soldOn)}: sin él no se puede vender en dólares.`
    if (lines.length === 0) return 'Agregue al menos un animal.'
    if (lines.length > MAX_SALE_ANIMALS) return `Una venta admite hasta ${MAX_SALE_ANIMALS} animales.`
    for (const [i, line] of lines.entries()) {
      const other = reservedForOther(line.animal.id)
      if (other) return `${animalLabel(line.animal)} está reservado para ${other.name}: quítelo de la venta.`
      if (prices[i] === null) return `${animalLabel(line.animal)}: escriba ${AMOUNT_ERROR}.`
    }
    if (discountValue === null) return 'Descuento: escriba un monto en Bs con hasta 2 decimales, o déjelo vacío.'
    if (total <= 0) return 'El descuento debe ser menor que el subtotal.'
    if (paymentMode === 'PART') {
      const amount = parseAmount(partial)
      if (amount === null) return `Pago: escriba ${AMOUNT_ERROR}.`
      if (amount >= total) return 'El pago parcial debe ser menor que el total. Si paga todo, elija «Paga todo».'
    }
    if (balance > 0 && dueOn && dueOn < soldOn) return 'La fecha límite no puede ser anterior a la venta.'
    return null
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    const problem = validate()
    setError(problem)
    if (problem) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    submitting.current = true
    create.mutate(
      {
        channel,
        eventName: channel === 'DIRECT' ? undefined : eventName.trim(),
        customerId: customer!.id,
        sellerId: sellerId || undefined,
        soldOn,
        currency,
        dueOn: balance > 0 ? optional(dueOn) : undefined,
        lines: lines.map((l, i) => ({ animalId: l.animal.id, price: prices[i]! })),
        discount: discountValue || undefined,
        notes: optional(notes),
        payment:
          paymentMode === 'LATER'
            ? undefined
            : {
                amount: paid,
                currency,
                method: payment.method,
                paidOn: payment.paidOn,
                reference: payment.method === 'CASH' ? undefined : optional(payment.reference),
              },
      },
      {
        onSuccess: ({ sale, warnings }) =>
          // Reemplaza el formulario: "atrás" no debe volver a una venta ya guardada.
          navigate(SALES_ROUTES.detail(sale.id), {
            replace: true,
            state: { created: true, warnings } satisfies SaleCreatedState,
          }),
        onError: () => {
          // No se guardó nada: se conserva el formulario y se actualizan las reservas y ofertas.
          submitting.current = false
          refreshAvailability()
          window.scrollTo({ top: 0, behavior: 'smooth' })
        },
      },
    )
  }

  return (
    <form className="sales" onSubmit={handleSubmit}>
      <PageHeader
        eyebrow={<BackLink to={SALES_ROUTES.list}>Ventas</BackLink>}
        title="Nueva venta"
        description="Al guardarla, los animales pasan a «Vendido» y salen del inventario."
      />
      <div className="form-sections">
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}

        <section className="card">
          <header className="card__header">
            <h2>Datos de la venta</h2>
          </header>
          <div className="card__body grid-2">
            <div className="span-2">
              <CustomerPicker value={customer} onChange={setCustomer} />
            </div>
            <SelectField label="Canal" value={channel} onChange={(e) => setChannel(e.target.value as SaleChannel)}>
              {(Object.keys(SALE_CHANNEL_LABELS) as SaleChannel[]).map((c) => (
                <option key={c} value={c}>
                  {SALE_CHANNEL_LABELS[c]}
                </option>
              ))}
            </SelectField>
            {channel !== 'DIRECT' && (
              <TextField
                label={channel === 'FAIR' ? 'Nombre de la feria' : 'Nombre del remate'}
                required
                maxLength={150}
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
              />
            )}
            <SelectField
              label="Vendedor"
              hint="Define la comisión de la venta."
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
            >
              <option value="">Sin vendedor</option>
              {sellers?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Moneda"
              hint="De los precios, el descuento y el saldo."
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as Currency)
                // Los precios propuestos se recalculan en la moneda nueva; los montos escritos no valen.
                setLines((current) => current.map((l) => ({ ...l, price: null })))
                setDiscount('')
                setPartial('')
              }}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {CURRENCY_LABELS[c]}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Fecha de la venta"
              type="date"
              required
              min={earliest ?? undefined}
              max={todayIso()}
              value={soldOn}
              onChange={(e) => setSoldOn(e.target.value)}
            />
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <h2>Animales{lines.length > 0 && ` (${lines.length})`}</h2>
          </header>
          <div className="card__body stack">
            {needsRate && rateMissing && (
              <MissingRateAlert date={soldOn}>
                {currency !== 'BOB'
                  ? 'Hace falta para vender en dólares.'
                  : 'Escriba a mano el precio de los animales ofrecidos en dólares, o regístrelo.'}{' '}
              </MissingRateAlert>
            )}
            <SaleAnimalPicker
              offers={offers}
              reservedFor={reservedFor}
              customer={customer}
              excludeIds={new Set(lines.map((l) => l.animal.id))}
              onPick={addAnimal}
            />
            {lines.length > 0 && (
              <ul className="sale-lines">
                {lines.map((line) => {
                  const label = animalLabel(line.animal)
                  const other = reservedForOther(line.animal.id)
                  return (
                    <li key={line.animal.id} className={`sale-lines__row${other ? ' is-blocked' : ''}`}>
                      <span className="sale-lines__name">
                        <strong>{label}</strong>
                        {other && <span className="small sale-lines__warning">Reservado para {other.name}</span>}
                      </span>
                      <input
                        className="input sale-lines__price"
                        inputMode="decimal"
                        placeholder={`Precio ${CURRENCY_SYMBOLS[currency]}`}
                        aria-label={`Precio de ${label} (${CURRENCY_SYMBOLS[currency]})`}
                        value={priceText(line)}
                        onChange={(e) =>
                          setLines((current) =>
                            current.map((l) => (l.animal.id === line.animal.id ? { ...l, price: e.target.value } : l)),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Quitar ${label}`}
                        title="Quitar"
                        onClick={() => setLines((current) => current.filter((l) => l.animal.id !== line.animal.id))}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="sale-totals">
              <div>
                <span>Subtotal</span>
                <span>{formatMoney(subtotal, currency)}</span>
              </div>
              <div>
                <label htmlFor="sale-discount">Descuento ({CURRENCY_SYMBOLS[currency]})</label>
                <input
                  id="sale-discount"
                  className="input sale-lines__price"
                  inputMode="decimal"
                  placeholder="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
              <div className="sale-totals__total">
                <span>Total</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
              {currency !== 'BOB' && rate && (
                <div className="muted small">
                  <span>Tipo de cambio del {formatDate(soldOn)}: {formatRate(rate)}</span>
                  <span>≈ {formatBs(convert(total, currency, 'BOB', rate))}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <h2>Pago</h2>
          </header>
          <div className="card__body stack">
            {access.collect ? (
              <div className="segmented-choice" role="radiogroup" aria-label="Pago">
                {(Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[]).map((mode) => (
                  <label key={mode} className="choice checkbox">
                    <input
                      type="radio"
                      name="payment-mode"
                      checked={paymentMode === mode}
                      onChange={() => setPaymentMode(mode)}
                    />
                    <span>{PAYMENT_MODE_LABELS[mode]}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="m-0 muted">La venta queda por cobrar: usted no tiene permiso para registrar pagos.</p>
            )}
            <div className="grid-2">
              {paymentMode === 'PART' && (
                <TextField
                  label={`Monto que paga (${CURRENCY_SYMBOLS[currency]})`}
                  required
                  inputMode="decimal"
                  value={partial}
                  onChange={(e) => setPartial(e.target.value)}
                />
              )}
              {paymentMode !== 'LATER' && <PaymentFields value={payment} onChange={setPayment} />}
              {paymentMode !== 'FULL' && (
                <TextField
                  label="Fecha límite para pagar el saldo"
                  type="date"
                  min={soldOn}
                  hint={`Saldo: ${formatMoney(Math.max(0, balance), currency)}. Vacía: sin plazo.`}
                  value={dueOn}
                  onChange={(e) => setDueOn(e.target.value)}
                />
              )}
            </div>
            <TextAreaField
              label="Notas"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <footer className="card__footer">
            <Button type="submit" icon="check" loading={create.isPending}>
              Guardar venta
            </Button>
          </footer>
        </section>
      </div>
    </form>
  )
}
