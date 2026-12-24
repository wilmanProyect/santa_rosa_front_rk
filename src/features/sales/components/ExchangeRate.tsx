import { useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, TextField, useToast } from '@/shared/ui'
import { useCurrentExchangeRate, useSetExchangeRate } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { formatRate, parseRate } from '../lib/sale-money'
import { SALES_ROUTES } from '../routes'
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency, type ExchangeRate } from '../types/sales.types'
// El aviso y el diálogo también se usan fuera de Comercialización (compras del inventario).
import '../pages/sales.css'

/** Diferencia con el último valor a partir de la cual se pide confirmación (un error de tipeo). */
const SUSPICIOUS_CHANGE = 0.1

/** Selector "Bs | USD" junto a un precio. */
export function CurrencySelect({
  value,
  onChange,
  label,
  className = 'input sale-lines__currency',
}: {
  value: Currency
  onChange(currency: Currency): void
  label: string
  className?: string
}) {
  return (
    <select className={className} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Currency)}>
      {CURRENCIES.map((c) => (
        <option key={c} value={c}>
          {CURRENCY_SYMBOLS[c]}
        </option>
      ))}
    </select>
  )
}

/** Aviso del día en Comercialización: el dólar de hoy, o que falta registrarlo. */
export function ExchangeRateNotice() {
  const { data } = useCurrentExchangeRate()
  if (!data) return null
  if (data.today) {
    return (
      <p className="rate-strip small">
        Dólar hoy: <strong>Bs {formatRate(data.today.rate)}</strong> ·{' '}
        <Link to={SALES_ROUTES.exchangeRates}>Historial</Link>
      </p>
    )
  }
  return (
    <div className="rate-notice">
      <MissingRateAlert date={data.date} latest={data.latest} />
    </div>
  )
}

/**
 * Falta el tipo de cambio de una fecha: dice cómo resolverlo. Con permiso, abre el diálogo para
 * registrarlo ahí mismo (el formulario de la venta o del pago no se pierde).
 */
export function MissingRateAlert({
  date,
  latest,
  children,
}: {
  date: string
  latest?: ExchangeRate | null
  children?: ReactNode
}) {
  const { rates } = useSalesAccess()
  const current = useCurrentExchangeRate().data
  const last = latest === undefined ? current?.latest : latest
  const [open, setOpen] = useState(false)
  const isToday = date === (current?.date ?? todayIso())
  return (
    <Alert tone="warning">
      <div className="rate-missing">
        <span>
          Falta el tipo de cambio {isToday ? 'de hoy' : `del ${formatDate(date)}`}
          {last && ` (último: Bs ${formatRate(last.rate)} del ${formatDate(last.date)})`}. {children}
          {!rates && 'Pida a un encargado que lo registre.'}
        </span>
        {rates && (
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Registrar
          </Button>
        )}
      </div>
      {/* Fuera del formulario de la venta o del pago: no se pueden anidar formularios. */}
      {open && createPortal(<ExchangeRateDialog open date={date} onClose={() => setOpen(false)} />, document.body)}
    </Alert>
  )
}

/** Registrar o corregir el tipo de cambio de una fecha. */
export function ExchangeRateDialog({
  open,
  date,
  rate,
  onClose,
}: {
  open: boolean
  /** Fecha propuesta; por defecto, hoy. */
  date?: string
  /** Valor actual, al corregir. */
  rate?: number
  onClose(): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={rate === undefined ? 'Registrar tipo de cambio' : 'Corregir tipo de cambio'}
      description="Bolivianos por 1 dólar. Corregirlo no cambia las ventas ni los pagos ya registrados."
      size="sm"
      bare
    >
      {open && <ExchangeRateForm initialDate={date ?? todayIso()} initialRate={rate} onDone={onClose} />}
    </Dialog>
  )
}

function ExchangeRateForm({
  initialDate,
  initialRate,
  onDone,
}: {
  initialDate: string
  initialRate?: number
  onDone(): void
}) {
  const toast = useToast()
  const save = useSetExchangeRate()
  const latest = useCurrentExchangeRate().data?.latest
  const [date, setDate] = useState(initialDate)
  const [value, setValue] = useState(initialRate === undefined ? '' : formatRate(initialRate))
  const [error, setError] = useState<string | null>(null)
  /** Valor ya advertido: un segundo envío del mismo valor lo confirma. */
  const [confirmed, setConfirmed] = useState<number | null>(null)

  const rate = parseRate(value)
  const reference = latest && latest.date !== date ? latest : null
  const change = rate && reference ? Math.abs(rate - reference.rate) / reference.rate : 0
  const suspicious = change > SUSPICIOUS_CHANGE

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const problem =
      !date || date > todayIso()
        ? 'La fecha no puede ser futura.'
        : rate === null
          ? 'Escriba un valor mayor a 0 y hasta 100, con 4 decimales como máximo (por ejemplo 6,96).'
          : null
    setError(problem)
    if (problem || rate === null) return
    if (suspicious && confirmed !== rate) {
      setConfirmed(rate)
      return
    }
    save.mutate(
      { date, rate },
      {
        onSuccess: () => {
          toast.show(`Tipo de cambio del ${formatDate(date)} guardado`)
          onDone()
        },
      },
    )
  }

  const warning = suspicious && confirmed === rate && reference

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <TextField
          label="Fecha"
          type="date"
          required
          max={todayIso()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <TextField
          label="Bs por 1 dólar"
          required
          autoFocus
          inputMode="decimal"
          placeholder="6,96"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {warning && (
          <Alert tone="warning">
            El valor difiere un {Math.round(change * 100)} % del último (Bs {formatRate(reference.rate)} del{' '}
            {formatDate(reference.date)}). Revíselo: un error de tipeo queda guardado en las ventas de ese día.
          </Alert>
        )}
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {warning ? 'Sí, es correcto' : 'Guardar'}
        </Button>
      </footer>
    </form>
  )
}
