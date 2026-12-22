import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, nullable, optional, todayIso } from '@/shared/lib/format'
import { openPdf } from '@/shared/lib/open-pdf'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { salesApi } from '../api/sales.api'
import { useAddPayment, useCommissionPayment, useExchangeRateOn, useUpdateSale } from '../hooks/useSales'
import { AMOUNT_ERROR, amountInput, convert, formatMoney, formatRate, parseAmount } from '../lib/sale-money'
import { CURRENCY_LABELS, CURRENCIES, type Currency, type Sale, type SaleDetail, type SalePayment } from '../types/sales.types'
import { MissingRateAlert } from './ExchangeRate'
import { emptyPaymentMeta, PaymentFields } from './PaymentFields'

const receiptName = (payment: SalePayment) => `recibo-${payment.receiptNumber}.pdf`

/** Abre el recibo de un pago en una pestaña nueva. */
export function ReceiptButton({ saleId, payment }: { saleId: string; payment: SalePayment }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  async function open() {
    setBusy(true)
    try {
      await openPdf(() => salesApi.receipt(saleId, payment.id), receiptName(payment))
    } catch (err) {
      toast.show(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant="secondary" icon="file" loading={busy} onClick={() => void open()}>
      Recibo
    </Button>
  )
}

/** Registrar un pago total o parcial; al guardarlo abre su recibo. */
export function PaymentDialog({ open, sale, onClose }: { open: boolean; sale: SaleDetail; onClose(): void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar pago"
      description={sale.amounts && `Saldo pendiente: ${formatMoney(sale.amounts.balance, sale.currency)}`}
      size="sm"
      bare
    >
      <PaymentForm sale={sale} onDone={onClose} />
    </Dialog>
  )
}

function PaymentForm({ sale, onDone }: { sale: SaleDetail; onDone(): void }) {
  const toast = useToast()
  const add = useAddPayment()
  const balance = sale.amounts?.balance ?? 0
  const [currency, setCurrency] = useState<Currency>(sale.currency)
  const [amount, setAmount] = useState(amountInput(balance))
  const [meta, setMeta] = useState(emptyPaymentMeta)
  // En otra moneda se convierte con el tipo de cambio de la fecha del pago.
  const foreign = currency !== sale.currency
  const rateQuery = useExchangeRateOn(meta.paidOn, foreign)
  const rate = foreign ? rateQuery.data?.rate : undefined
  const typed = parseAmount(amount)
  /** El saldo completo en la moneda del pago, redondeado a 2 decimales (la API lo acepta como pago total). */
  const fullAmount = !foreign ? balance : rate ? convert(balance, sale.currency, currency, rate) : null
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (add.isPending) return
    const value = parseAmount(amount)
    const problem =
      foreign && rateQuery.data === null
        ? `Falta el tipo de cambio del ${formatDate(meta.paidOn)}: regístrelo o cobre en ${CURRENCY_LABELS[sale.currency].toLowerCase()}.`
        : value === null
          ? `Escriba ${AMOUNT_ERROR}.`
          : fullAmount !== null && value > fullAmount
            ? `El pago no puede ser mayor que el saldo (${formatMoney(fullAmount, currency)}).`
            : null
    setError(problem)
    if (problem || value === null) return

    let saved = false
    try {
      // El pago se guarda dentro de `openPdf` para que la pestaña se abra con el clic.
      await openPdf(async () => {
        const updated = await add.mutateAsync({
          id: sale.id,
          body: {
            amount: value,
            currency,
            method: meta.method,
            paidOn: meta.paidOn,
            reference: meta.method === 'CASH' ? undefined : optional(meta.reference),
            notes: optional(notes),
          },
        })
        saved = true
        toast.show('Pago registrado')
        onDone()
        // El recién creado es el de número de recibo más alto.
        const payment = updated.payments.reduce((a, b) => (b.receiptNumber > a.receiptNumber ? b : a))
        return salesApi.receipt(sale.id, payment.id)
      }, 'recibo.pdf')
    } catch (err) {
      if (saved) toast.show('El pago se guardó, pero no se pudo abrir el recibo. Ábralo desde la lista de pagos.', 'error')
      else setError(getErrorMessage(err))
    }
  }

  return (
    <form className="dialog__form" onSubmit={(e) => void handleSubmit(e)}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <SelectField
          label="Moneda del pago"
          value={currency}
          onChange={(e) => {
            setCurrency(e.target.value as Currency)
            // El monto escrito era en la otra moneda: se vuelve a cargar con "Pagar todo" o a mano.
            setAmount('')
          }}
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {CURRENCY_LABELS[c]}
            </option>
          ))}
        </SelectField>
        <div className="field">
          <label htmlFor="payment-amount">Monto ({currency === 'BOB' ? 'Bs' : 'USD'}) *</label>
          <div className="price-with-currency">
            <input
              id="payment-amount"
              className="input"
              required
              autoFocus
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Button
              variant="secondary"
              disabled={fullAmount === null}
              onClick={() => fullAmount !== null && setAmount(amountInput(fullAmount))}
            >
              Pagar todo
            </Button>
          </div>
          {foreign && rate && (
            <small className="field__hint">
              Tipo de cambio del {formatDate(meta.paidOn)}: {formatRate(rate)}.
              {typed !== null &&
                ` Descuenta ${formatMoney(Math.min(balance, convert(typed, currency, sale.currency, rate)), sale.currency)} del saldo.`}
            </small>
          )}
        </div>
        {foreign && rateQuery.data === null && <MissingRateAlert date={meta.paidOn} />}
        <PaymentFields value={meta} onChange={setMeta} />
        <TextAreaField label="Notas" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={add.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={add.isPending}>
          Registrar y abrir recibo
        </Button>
      </footer>
    </form>
  )
}

/** Plazo y notas: lo demás se corrige anulando la venta. */
export function EditSaleDialog({ open, sale, onClose }: { open: boolean; sale: Sale; onClose(): void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Editar venta"
      description="Solo el plazo y las notas. Los animales, precios o el cliente se corrigen anulando la venta y registrando otra."
      size="sm"
      bare
    >
      <EditSaleForm sale={sale} onDone={onClose} />
    </Dialog>
  )
}

function EditSaleForm({ sale, onDone }: { sale: Sale; onDone(): void }) {
  const toast = useToast()
  const update = useUpdateSale()
  const [dueOn, setDueOn] = useState(sale.dueOn ?? '')
  const [notes, setNotes] = useState(sale.notes ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    update.mutate(
      { id: sale.id, body: { dueOn: nullable(dueOn), notes: nullable(notes) } },
      {
        onSuccess: () => {
          toast.show('Venta actualizada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {update.isError && <Alert tone="error">{getErrorMessage(update.error)}</Alert>}
        <TextField
          label="Fecha límite de pago"
          type="date"
          min={sale.soldOn}
          hint="Vacía: sin plazo."
          value={dueOn}
          onChange={(e) => setDueOn(e.target.value)}
        />
        <TextAreaField label="Notas" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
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

/** Marcar como pagada la comisión de una venta. */
export function PayCommissionDialog({ sale, onClose }: { sale: Sale | null; onClose(): void }) {
  return (
    <Dialog
      open={!!sale}
      onClose={onClose}
      title="Comisión pagada"
      description={
        sale?.commission &&
        `Venta N.º ${sale.number} · ${sale.seller?.name ?? ''} · ${formatBs(sale.commission.amount)}`
      }
      size="sm"
      bare
    >
      {sale && <PayCommissionForm sale={sale} onDone={onClose} />}
    </Dialog>
  )
}

function PayCommissionForm({ sale, onDone }: { sale: Sale; onDone(): void }) {
  const toast = useToast()
  const pay = useCommissionPayment()
  const [paidOn, setPaidOn] = useState(todayIso())

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    pay.mutate(
      { id: sale.id, paidOn },
      {
        onSuccess: () => {
          toast.show('Comisión marcada como pagada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {pay.isError && <Alert tone="error">{getErrorMessage(pay.error)}</Alert>}
        <TextField
          label="Fecha en que se pagó"
          type="date"
          required
          min={sale.soldOn}
          max={todayIso()}
          value={paidOn}
          onChange={(e) => setPaidOn(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={pay.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={pay.isPending}>
          Marcar como pagada
        </Button>
      </footer>
    </form>
  )
}
