import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { animalLabel, animalsApi, parsePrice } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, formatDate, optional, todayIso } from '@/shared/lib/format'
import type { EntityRef } from '@/shared/types/api.types'
import { Alert, BackLink, Button, Icon, PageHeader, SelectField, Spinner, TextAreaField, TextField } from '@/shared/ui'
import { CommissionInput } from '../components/CommissionInput'
import { CustomerPicker } from '../components/CustomerPicker'
import { MissingRateAlert } from '../components/ExchangeRate'
import { PaymentFields } from '../components/PaymentFields'
import { SaleAnimalPicker, type SellableAnimal } from '../components/SaleAnimalPicker'
import { ReturnTermsFields } from '../components/SaleDialogs'
import { useAvailability, useCreateSale, useExchangeRateOn, useSellers } from '../hooks/useSales'
import {
  COMMISSION_ERROR,
  commissionText,
  emptyCommission,
  parseCommission,
  type CommissionDraft,
} from '../lib/commission'
import { equalInstallments, MAX_INSTALLMENTS, planDue, planInterest } from '../lib/credit-plan'
import { emptyPaymentMeta, inKindAmount, paymentMetaBody, paymentMetaProblem } from '../lib/payment-meta'
import { useSalesAccess } from '../lib/permissions'
import { parsePercent, parseReturnTerms, returnTermsDraft, type ReturnTermsDraft } from '../lib/return-terms'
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
  INSTALLMENT_FREQUENCY_LABELS,
  MAX_SALE_ANIMALS,
  SALE_CHANNEL_LABELS,
  type Commission,
  type Currency,
  type InstallmentFrequency,
  type PaymentPlanInput,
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
  /** Comisión de este animal; vacía: la de la venta, la de su oferta o el 10 %. */
  commission: CommissionDraft
}

type PaymentMode = 'FULL' | 'PART' | 'LATER' | 'CREDIT'

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  FULL: 'Paga todo',
  PART: 'Paga una parte',
  LATER: 'Paga después',
  CREDIT: 'A crédito (plan de pagos)',
}

type PlanKind = 'EQUAL' | 'MANUAL'

interface ManualInstallment {
  dueOn: string
  amount: string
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
  const { user, can } = useAuth()
  const access = useSalesAccess()
  const create = useCreateSale()
  const { data: sellers } = useSellers(true)
  // Bloqueo inmediato: dos clics seguidos llegan antes de que el botón se deshabilite.
  const submitting = useRef(false)

  const offerByAnimal = new Map(offers.map((o) => [o.animal.id, o]))
  const reservedFor = new Map(reservations.map((r) => [r.animal.id, r.customer]))
  const toLine = (animal: SellableAnimal): Line => ({ animal, price: null, commission: emptyCommission() })

  const [customer, setCustomer] = useState<EntityRef | null>(
    () => initialCustomer ?? initialAnimals.map((a) => reservedFor.get(a.id)).find(Boolean) ?? null,
  )
  const [channel, setChannel] = useState<SaleChannel>('DIRECT')
  const [eventName, setEventName] = useState('')
  const [sellerId, setSellerId] = useState('')
  const [saleCommission, setSaleCommission] = useState(emptyCommission)
  const [soldOn, setSoldOn] = useState(todayIso())
  const [currency, setCurrency] = useState<Currency>('BOB')
  // Tipo de cambio de la fecha de la venta: para vender en dólares, para proponer precios en la otra
  // moneda y, a crédito, como tipo de cambio del contrato.
  const rateQuery = useExchangeRateOn(soldOn)
  const rate = rateQuery.data?.rate
  const rateMissing = rateQuery.data === null
  const [lines, setLines] = useState<Line[]>(() => initialAnimals.map(toLine))
  const [discount, setDiscount] = useState('')
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(access.collect ? 'FULL' : 'LATER')
  const [partial, setPartial] = useState('')
  const [payment, setPayment] = useState(emptyPaymentMeta)
  /** Fecha prevista de pago del saldo (opcional; sin crédito). */
  const [dueOn, setDueOn] = useState('')
  const [planKind, setPlanKind] = useState<PlanKind>('EQUAL')
  const [count, setCount] = useState('6')
  const [frequency, setFrequency] = useState<InstallmentFrequency>('MONTHLY')
  const [firstDueOn, setFirstDueOn] = useState('')
  const [manual, setManual] = useState<ManualInstallment[]>([])
  const [interest, setInterest] = useState('')
  const [lateFee, setLateFee] = useState('')
  const [returnTerms, setReturnTerms] = useState<ReturnTermsDraft>(() => returnTermsDraft(null))
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Un vendedor con usuario vende a su nombre; solo con `sales:override` puede elegir otro.
  const ownSeller = sellers?.find((s) => s.user && s.user.id === user?.id) ?? null
  const sellerFixed = !!ownSeller && !can(PERMISSIONS.SALES_OVERRIDE)
  const effectiveSellerId = sellerFixed ? ownSeller.id : sellerId
  const showCommissions = access.seeCommissions && !!effectiveSellerId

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
  const credit = paymentMode === 'CREDIT'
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
  /** En especie, lo que paga es la suma de los bienes. */
  const goodsValue = paymentMode === 'LATER' ? null : inKindAmount(payment)
  const paid =
    paymentMode === 'LATER' ? 0 : (goodsValue ?? (paymentMode === 'FULL' ? total : (parseAmount(partial) ?? 0)))
  const balance = subtract(total, paid)
  /** Queda saldo sin plan de pagos: se puede anotar cuándo se espera cobrarlo. */
  const showDueOn = (paymentMode === 'PART' || paymentMode === 'LATER') && !credit
  const earliest = lines
    .map((l) => l.animal.birthDate)
    .filter(Boolean)
    .sort()
    .pop()

  // ---------- Plan de pagos ----------
  const interestPercent = interest.trim() ? parsePercent(interest) : 0
  const lateFeePercent = lateFee.trim() ? parsePercent(lateFee) : 0
  const financed = Math.max(0, balance)
  const due = planDue(financed, interestPercent ?? 0)
  const countValue = /^\d{1,3}$/.test(count.trim()) ? Number(count) : null
  const validCount = countValue !== null && countValue >= 1 && countValue <= MAX_INSTALLMENTS
  const generated =
    credit && validCount && financed > 0
      ? equalInstallments(due, countValue, frequency, soldOn, firstDueOn || undefined)
      : []
  const manualAmounts = manual.map((m) => parseAmount(m.amount))
  const manualSum = sumAmounts(manualAmounts.map((a) => a ?? 0))
  const money = (amount: number) => formatMoney(amount, currency)

  function choosePlanKind(kind: PlanKind) {
    setPlanKind(kind)
    // Al pasar a mano se parte de las cuotas iguales, para corregir solo lo necesario.
    if (kind === 'MANUAL' && manual.length === 0) {
      setManual(generated.map((g) => ({ dueOn: g.dueOn, amount: amountInput(g.amount) })))
    }
  }

  /** Reservado para otro cliente, si no es el de esta venta. */
  const reservedForOther = (animalId: string) => {
    const reserved = reservedFor.get(animalId)
    return reserved && reserved.id !== customer?.id ? reserved : null
  }

  function addAnimal(animal: SellableAnimal) {
    setLines((current) => (current.some((l) => l.animal.id === animal.id) ? current : [...current, toLine(animal)]))
    const reserved = reservedFor.get(animal.id)
    if (!customer && reserved) setCustomer(reserved)
  }

  function updateLine(animalId: string, change: Partial<Line>) {
    setLines((current) => current.map((l) => (l.animal.id === animalId ? { ...l, ...change } : l)))
  }

  function planProblem(): string | null {
    if (rateMissing)
      return `Falta el tipo de cambio del ${formatDate(soldOn)}: la venta a crédito lo fija como el del contrato.`
    if (interestPercent === null) return 'Interés: un porcentaje de 0 a 100, con hasta 2 decimales, o vacío.'
    if (lateFeePercent === null) return 'Recargo por mora: un porcentaje de 0 a 100, con hasta 2 decimales, o vacío.'
    if (planKind === 'EQUAL') {
      if (!validCount) return `La cantidad de cuotas va de 1 a ${MAX_INSTALLMENTS}.`
      if (firstDueOn && firstDueOn <= soldOn) return 'La primera cuota vence después de la fecha de la venta.'
      return null
    }
    if (manual.length === 0) return 'Agregue las cuotas del plan.'
    if (manual.length > MAX_INSTALLMENTS) return `El plan admite hasta ${MAX_INSTALLMENTS} cuotas.`
    let previous = soldOn
    for (const [i, m] of manual.entries()) {
      if (manualAmounts[i] === null) return `Cuota ${i + 1}: escriba ${AMOUNT_ERROR}.`
      if (!m.dueOn || m.dueOn <= previous)
        return i === 0
          ? 'La primera cuota vence después de la fecha de la venta.'
          : `La cuota ${i + 1} debe vencer después de la cuota ${i}.`
      previous = m.dueOn
    }
    if (manualSum !== due) return `Las cuotas suman ${money(manualSum)} y deben sumar ${money(due)}.`
    return null
  }

  /** Comisiones escritas; un mensaje si alguna no es válida. */
  function commissions(): { sale?: Commission; lines: (Commission | undefined)[] } | string {
    if (!showCommissions) return { lines: lines.map(() => undefined) }
    const sale = parseCommission(saleCommission)
    if (sale === null) return `Comisión de la venta: escriba ${COMMISSION_ERROR}, o déjela vacía.`
    const perLine: (Commission | undefined)[] = []
    for (const line of lines) {
      const value = parseCommission(line.commission)
      if (value === null) return `Comisión de ${animalLabel(line.animal)}: escriba ${COMMISSION_ERROR}, o déjela vacía.`
      perLine.push(value)
    }
    return { sale, lines: perLine }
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
    if (discountValue === null) return 'Descuento: escriba un monto con hasta 2 decimales, o déjelo vacío.'
    if (total <= 0) return 'El descuento debe ser menor que el subtotal.'
    if (paymentMode !== 'LATER') {
      const problem = paymentMetaProblem(payment)
      if (problem) return problem
    }
    if (goodsValue !== null && paymentMode === 'FULL' && goodsValue !== total)
      return `Los bienes suman ${money(goodsValue)} y el total es ${money(total)}: ${goodsValue < total ? 'si el resto lo paga después, elija «Paga una parte»' : 'el pago no puede ser mayor que el total'}.`
    if (paymentMode === 'PART' || credit) {
      const what = credit ? 'Pago inicial' : 'Pago'
      const amount = goodsValue ?? parseAmount(partial)
      if (amount === null) return `${what}: escriba ${AMOUNT_ERROR}.`
      if (amount >= total)
        return credit
          ? 'El pago inicial debe ser menor que el total: si paga todo, no hace falta un plan de pagos.'
          : 'El pago parcial debe ser menor que el total. Si paga todo, elija «Paga todo».'
    }
    if (showDueOn && dueOn && dueOn < soldOn) return 'La fecha prevista de pago no puede ser anterior a la venta.'
    if (credit) {
      const problem = planProblem()
      if (problem) return problem
    }
    const terms = parseReturnTerms(returnTerms)
    if (typeof terms === 'string') return terms
    const chosen = commissions()
    if (typeof chosen === 'string') return chosen
    return null
  }

  function paymentPlan(): PaymentPlanInput | undefined {
    if (!credit) return undefined
    const rates = {
      interestPercent: interestPercent || undefined,
      lateFeePercent: lateFeePercent || undefined,
    }
    return planKind === 'EQUAL'
      ? { count: countValue!, frequency, firstDueOn: firstDueOn || undefined, ...rates }
      : { installments: manual.map((m, i) => ({ dueOn: m.dueOn, amount: manualAmounts[i]! })), ...rates }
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
    const chosen = commissions() as Exclude<ReturnType<typeof commissions>, string>
    const terms = parseReturnTerms(returnTerms) as Exclude<ReturnType<typeof parseReturnTerms>, string>
    submitting.current = true
    create.mutate(
      {
        channel,
        eventName: channel === 'DIRECT' ? undefined : eventName.trim(),
        customerId: customer!.id,
        sellerId: effectiveSellerId || undefined,
        soldOn,
        currency,
        lines: lines.map((l, i) => ({ animalId: l.animal.id, price: prices[i]!, commission: chosen.lines[i] })),
        discount: discountValue || undefined,
        notes: optional(notes),
        commission: chosen.sale,
        payment: paymentMode === 'LATER' ? undefined : { amount: paid, currency, ...paymentMetaBody(payment) },
        paymentPlan: paymentPlan(),
        returnTerms: terms ?? undefined,
        dueOn: showDueOn && dueOn ? dueOn : undefined,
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

  /** Lo que se aplica a un animal sin comisión propia (para el texto de ayuda). */
  function inheritedCommission(line: Line): string {
    if (saleCommission.value.trim()) return 'La de la venta'
    const offer = offerByAnimal.get(line.animal.id)?.commission
    return offer ? `Oferta: ${commissionText(offer)}` : '10 %'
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
            {sellerFixed ? (
              <TextField label="Vendedor" value={ownSeller.name} disabled hint="La venta queda a su nombre." />
            ) : (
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
            )}
            {showCommissions && (
              <div className="field">
                <label>Comisión de la venta</label>
                <CommissionInput
                  label="Comisión de la venta"
                  placeholder="La de cada oferta o 10 %"
                  value={saleCommission}
                  onChange={setSaleCommission}
                />
                <small className="field__hint">Para todos los animales. Cada animal puede tener la suya abajo.</small>
              </div>
            )}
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
                setManual([])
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
                      {showCommissions && (
                        <CommissionInput
                          label={`Comisión de ${label}`}
                          placeholder={inheritedCommission(line)}
                          value={line.commission}
                          onChange={(commission) => updateLine(line.animal.id, { commission })}
                        />
                      )}
                      <input
                        className="input sale-lines__price"
                        inputMode="decimal"
                        placeholder={`Precio ${CURRENCY_SYMBOLS[currency]}`}
                        aria-label={`Precio de ${label} (${CURRENCY_SYMBOLS[currency]})`}
                        value={priceText(line)}
                        onChange={(e) => updateLine(line.animal.id, { price: e.target.value })}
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
                <span>{money(subtotal)}</span>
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
                <span>{money(total)}</span>
              </div>
              {currency !== 'BOB' && rate && (
                <div className="muted small">
                  <span>
                    Tipo de cambio del {formatDate(soldOn)}: {formatRate(rate)}
                  </span>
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
              <p className="m-0 muted">
                La venta queda por cobrar: usted no tiene permiso para registrar pagos (ni ventas a crédito, que piden
                un pago inicial).
              </p>
            )}
            <div className="grid-2">
              {(paymentMode === 'PART' || credit) && goodsValue === null && (
                <TextField
                  label={`${credit ? 'Pago inicial' : 'Monto que paga'} (${CURRENCY_SYMBOLS[currency]})`}
                  required
                  inputMode="decimal"
                  hint={balance > 0 && paid > 0 ? `Saldo: ${money(balance)}` : undefined}
                  value={partial}
                  onChange={(e) => setPartial(e.target.value)}
                />
              )}
              {paymentMode !== 'LATER' && <PaymentFields value={payment} onChange={setPayment} currency={currency} />}
              {goodsValue !== null && paymentMode !== 'FULL' && balance > 0 && (
                <p className="m-0 muted small span-2">Saldo después de los bienes: {money(balance)}</p>
              )}
              {showDueOn && (
                <TextField
                  label="Fecha prevista de pago"
                  type="date"
                  min={soldOn}
                  hint="Opcional: si no hay una fecha definida, déjela vacía. Se puede indicar o cambiar después."
                  value={dueOn}
                  onChange={(e) => setDueOn(e.target.value)}
                />
              )}
            </div>
          </div>
        </section>

        {credit && (
          <section className="card">
            <header className="card__header">
              <h2>Plan de pagos</h2>
            </header>
            <div className="card__body stack">
              {rate ? (
                <p className="m-0 muted small">
                  Tipo de cambio del contrato: {formatRate(rate)}. En los pagos en otra moneda se usa el del día, pero
                  nunca uno mayor que este.
                </p>
              ) : (
                rateMissing && (
                  <MissingRateAlert date={soldOn}>La venta a crédito lo fija como el del contrato. </MissingRateAlert>
                )
              )}
              <div className="grid-2">
                <TextField
                  label="Interés (%)"
                  inputMode="decimal"
                  placeholder="Sin interés"
                  hint="Simple, una sola vez, sobre lo financiado."
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                />
                <TextField
                  label="Recargo por mora (%)"
                  inputMode="decimal"
                  placeholder="Sin recargo"
                  hint="De la cuota, una vez por cada cuota vencida sin pagar."
                  value={lateFee}
                  onChange={(e) => setLateFee(e.target.value)}
                />
              </div>
              <div className="segmented-choice" role="radiogroup" aria-label="Cuotas">
                <label className="choice checkbox">
                  <input
                    type="radio"
                    name="plan-kind"
                    checked={planKind === 'EQUAL'}
                    onChange={() => choosePlanKind('EQUAL')}
                  />
                  <span>Cuotas iguales</span>
                </label>
                <label className="choice checkbox">
                  <input
                    type="radio"
                    name="plan-kind"
                    checked={planKind === 'MANUAL'}
                    onChange={() => choosePlanKind('MANUAL')}
                  />
                  <span>Escribirlas a mano</span>
                </label>
              </div>
              {planKind === 'EQUAL' ? (
                <div className="grid-2">
                  <TextField
                    label="Cantidad de cuotas"
                    required
                    inputMode="numeric"
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                  />
                  <SelectField
                    label="Frecuencia"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as InstallmentFrequency)}
                  >
                    {(Object.keys(INSTALLMENT_FREQUENCY_LABELS) as InstallmentFrequency[]).map((f) => (
                      <option key={f} value={f}>
                        {INSTALLMENT_FREQUENCY_LABELS[f]}
                      </option>
                    ))}
                  </SelectField>
                  <TextField
                    label="Vencimiento de la primera cuota"
                    type="date"
                    min={soldOn}
                    hint="Vacía: un período después de la venta."
                    value={firstDueOn}
                    onChange={(e) => setFirstDueOn(e.target.value)}
                  />
                </div>
              ) : (
                <ul className="sale-lines">
                  {manual.map((m, i) => (
                    <li key={i} className="sale-lines__row">
                      <span className="sale-lines__name">
                        <strong>Cuota {i + 1}</strong>
                      </span>
                      <input
                        className="input"
                        type="date"
                        aria-label={`Vencimiento de la cuota ${i + 1}`}
                        min={soldOn}
                        value={m.dueOn}
                        onChange={(e) =>
                          setManual((list) => list.map((x, j) => (j === i ? { ...x, dueOn: e.target.value } : x)))
                        }
                      />
                      <input
                        className="input sale-lines__price"
                        inputMode="decimal"
                        aria-label={`Monto de la cuota ${i + 1} (${CURRENCY_SYMBOLS[currency]})`}
                        placeholder={`Monto ${CURRENCY_SYMBOLS[currency]}`}
                        value={m.amount}
                        onChange={(e) =>
                          setManual((list) => list.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))
                        }
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Quitar la cuota ${i + 1}`}
                        title="Quitar"
                        onClick={() => setManual((list) => list.filter((_, j) => j !== i))}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                  <li className="sale-lines__row">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="plus"
                      onClick={() => setManual((list) => [...list, { dueOn: '', amount: '' }])}
                    >
                      Agregar cuota
                    </Button>
                  </li>
                </ul>
              )}
              <div className="sale-totals">
                <div>
                  <span>Financiado (total − pago inicial)</span>
                  <span>{money(financed)}</span>
                </div>
                {!!interestPercent && (
                  <div>
                    <span>Interés ({interestPercent.toLocaleString('es-BO')} %)</span>
                    <span>{money(planInterest(financed, interestPercent))}</span>
                  </div>
                )}
                <div className="sale-totals__total">
                  <span>Suma de las cuotas</span>
                  <span>{money(due)}</span>
                </div>
                {planKind === 'MANUAL' && manualSum !== due && (
                  <div className="sale-lines__warning">
                    <span>Escritas</span>
                    <span>{money(manualSum)}</span>
                  </div>
                )}
              </div>
              {planKind === 'EQUAL' && generated.length > 0 && (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Cuota</th>
                        <th>Vence</th>
                        <th className="num">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generated.map((g, i) => (
                        <tr key={g.dueOn}>
                          <td>Cuota {i + 1}</td>
                          <td className="nowrap">{formatDate(g.dueOn)}</td>
                          <td className="num nowrap">{money(g.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="card">
          <header className="card__header">
            <h2>Condiciones</h2>
          </header>
          <div className="card__body stack">
            <div className="grid-2">
              <ReturnTermsFields value={returnTerms} onChange={setReturnTerms} />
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
