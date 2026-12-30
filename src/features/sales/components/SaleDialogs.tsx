import { useState, type FormEvent } from "react";
import { animalLabel } from "@/features/animals";
import { getErrorMessage } from "@/shared/api/api-error";
import type { DownloadedFile } from "@/shared/api/http-client";
import {
  formatBs,
  formatDate,
  nullable,
  optional,
  todayIso,
} from "@/shared/lib/format";
import { openPdf } from "@/shared/lib/open-pdf";
import {
  Alert,
  Button,
  Dialog,
  SelectField,
  TextAreaField,
  TextField,
  useToast,
} from "@/shared/ui";
import { salesApi } from "../api/sales.api";
import {
  useAddPayment,
  useAddRefund,
  useCommissionPayment,
  useCreateReturn,
  useExchangeRateOn,
  useUpdateSale,
} from "../hooks/useSales";
import {
  AMOUNT_ERROR,
  amountInput,
  convert,
  formatMoney,
  formatRate,
  netLinePrices,
  parseAmount,
  percentOf,
  subtract,
  sumAmounts,
} from "../lib/sale-money";
import {
  CURRENCY_LABELS,
  CURRENCY_SYMBOLS,
  CURRENCIES,
  type Currency,
  type Sale,
  type SaleDetail,
  type SalePayment,
} from "../types/sales.types";
import {
  parseReturnTerms,
  returnTermsDraft,
  type ReturnTermsDraft,
} from "../lib/return-terms";
import { MissingRateAlert } from "./ExchangeRate";
import {
  emptyPaymentMeta,
  inKindAmount,
  paymentMetaBody,
  paymentMetaProblem,
} from "../lib/payment-meta";
import { PaymentFields } from "./PaymentFields";

const receiptName = (payment: SalePayment) =>
  `recibo-${payment.receiptNumber}.pdf`;

/** El pago recién creado es el de número de recibo más alto. */
const newestPayment = (sale: SaleDetail) =>
  sale.payments.reduce((a, b) => (b.receiptNumber > a.receiptNumber ? b : a));

/** Abre el recibo de un pago en una pestaña nueva. */
export function ReceiptButton({
  saleId,
  payment,
}: {
  saleId: string;
  payment: SalePayment;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      await openPdf(
        () => salesApi.receipt(saleId, payment.id),
        receiptName(payment),
      );
    } catch (err) {
      toast.show(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="secondary"
      icon="file"
      loading={busy}
      onClick={() => void open()}
    >
      Recibo
    </Button>
  );
}

/** Abre un estado de cuenta (de una venta o de un cliente) en una pestaña nueva. */
export function StatementButton({
  load,
  fileName,
}: {
  load: () => Promise<DownloadedFile>;
  fileName: string;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      await openPdf(load, fileName);
    } catch (err) {
      toast.show(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="secondary"
      icon="file"
      loading={busy}
      onClick={() => void open()}
    >
      Estado de cuenta
    </Button>
  );
}

/** Abre el comprobante de un pago (foto o PDF) en una pestaña nueva. */
export function ProofButton({
  saleId,
  payment,
}: {
  saleId: string;
  payment: SalePayment;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!payment.proof) return null;
  const fileName = payment.proof.fileName;

  async function open() {
    setBusy(true);
    try {
      await openPdf(() => salesApi.proof(saleId, payment.id), fileName);
    } catch (err) {
      toast.show(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="ghost"
      icon="image"
      loading={busy}
      onClick={() => void open()}
      title={fileName}
    >
      Comprobante
    </Button>
  );
}

/** Guarda un pago o una devolución de dinero dentro de `openPdf` para que el recibo se abra con el clic. */
async function saveAndOpenReceipt(
  save: () => Promise<SaleDetail>,
  { onSaved, onError }: { onSaved(): void; onError(message: string): void },
  toast: ReturnType<typeof useToast>,
) {
  let saved = false;
  try {
    await openPdf(async () => {
      const updated = await save();
      saved = true;
      onSaved();
      return salesApi.receipt(updated.id, newestPayment(updated).id);
    }, "recibo.pdf");
  } catch (err) {
    if (saved)
      toast.show(
        "Se guardó, pero no se pudo abrir el recibo. Ábralo desde la lista de pagos.",
        "error",
      );
    else onError(getErrorMessage(err));
  }
}

/** Registrar un pago total o parcial; al guardarlo abre su recibo. */
export function PaymentDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: SaleDetail;
  onClose(): void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar pago"
      description={
        sale.amounts &&
        `Saldo pendiente: ${formatMoney(sale.amounts.balance, sale.currency)}`
      }
      size="md"
      bare
    >
      <PaymentForm sale={sale} onDone={onClose} />
    </Dialog>
  );
}

function PaymentForm({ sale, onDone }: { sale: SaleDetail; onDone(): void }) {
  const toast = useToast();
  const add = useAddPayment();
  const balance = sale.amounts?.balance ?? 0;
  const symbol = CURRENCY_SYMBOLS[sale.currency];
  const [currency, setCurrency] = useState<Currency>(sale.currency);
  const [amount, setAmount] = useState(amountInput(balance));
  const [discount, setDiscount] = useState("");
  const [meta, setMeta] = useState(emptyPaymentMeta);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  // En otra moneda se convierte con el tipo de cambio de la fecha del pago. En una venta a crédito,
  // sin pasar el del contrato: si el dólar sube se respeta el del contrato; si baja, el del día.
  const foreign = currency !== sale.currency;
  const rateQuery = useExchangeRateOn(meta.paidOn, foreign);
  const dayRate = foreign ? rateQuery.data?.rate : undefined;
  const contractRate = sale.credit ? sale.exchangeRate : null;
  const rate =
    dayRate && contractRate ? Math.min(dayRate, contractRate) : dayRate;
  const usesContract = !!dayRate && !!contractRate && contractRate < dayRate;

  /** Descuento escrito: 0 si está vacío; null si no es válido. */
  const discountValue = discount.trim() ? parseAmount(discount) : 0;
  const toPay = discountValue ? subtract(balance, discountValue) : balance;
  /** En especie el monto es la suma de los bienes. */
  const goodsValue = inKindAmount(meta);
  const typed = goodsValue ?? parseAmount(amount);
  /** Lo que falta (sin el descuento) en la moneda del pago, redondeado a 2 decimales. */
  const fullAmount = !foreign
    ? toPay
    : rate
      ? convert(toPay, sale.currency, currency, rate)
      : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (add.isPending) return;
    const value = goodsValue ?? parseAmount(amount);
    const metaProblem = paymentMetaProblem(meta);
    const problem =
      foreign && rateQuery.data === null
        ? `Falta el tipo de cambio del ${formatDate(meta.paidOn)}: regístrelo o cobre en ${CURRENCY_LABELS[sale.currency].toLowerCase()}.`
        : discountValue === null
          ? `Escriba en el descuento ${AMOUNT_ERROR}, o déjelo vacío.`
          : discountValue >= balance
            ? `El descuento debe ser menor que el saldo (${formatMoney(balance, sale.currency)}).`
            : goodsValue !== null && metaProblem
              ? metaProblem
              : value === null || value <= 0
                ? `Escriba ${AMOUNT_ERROR}.`
                : fullAmount !== null && value > fullAmount
                  ? `${goodsValue !== null ? "Los bienes valen más" : "El pago no puede ser mayor"} que lo que falta (${formatMoney(fullAmount, currency)}${discountValue ? ", ya con el descuento" : ""}).`
                  : metaProblem;
    setError(problem);
    if (problem || value === null || discountValue === null) return;

    await saveAndOpenReceipt(
      () =>
        add.mutateAsync({
          id: sale.id,
          body: {
            amount: value,
            currency,
            ...paymentMetaBody(meta),
            discount: discountValue || undefined,
            notes: optional(notes),
          },
        }),
      {
        onSaved: () => {
          toast.show("Pago registrado");
          onDone();
        },
        onError: setError,
      },
      toast,
    );
  }

  return (
    <form className="dialog__form" onSubmit={(e) => void handleSubmit(e)}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <SelectField
          label="Moneda del pago"
          value={currency}
          onChange={(e) => {
            setCurrency(e.target.value as Currency);
            // El monto escrito era en la otra moneda: se vuelve a cargar con "Pagar todo" o a mano.
            setAmount("");
          }}
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {CURRENCY_LABELS[c]}
            </option>
          ))}
        </SelectField>
        {goodsValue === null && (
        <div className="field">
          <label htmlFor="payment-amount">
            Monto ({CURRENCY_SYMBOLS[currency]}) *
          </label>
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
              disabled={fullAmount === null || fullAmount <= 0}
              onClick={() =>
                fullAmount !== null && setAmount(amountInput(fullAmount))
              }
            >
              Pagar todo
            </Button>
          </div>
          {foreign && rate && (
            <small className="field__hint">
              {usesContract
                ? `Venta a crédito: se usa el tipo de cambio del contrato (${formatRate(contractRate!)}), menor que el del ${formatDate(meta.paidOn)} (${formatRate(dayRate!)}).`
                : `Tipo de cambio del ${formatDate(meta.paidOn)}: ${formatRate(rate)}.`}
              {typed !== null &&
                ` Descuenta ${formatMoney(Math.min(balance, convert(typed, currency, sale.currency, rate)), sale.currency)} del saldo.`}
            </small>
          )}
        </div>
        )}
        {foreign && rateQuery.data === null && (
          <MissingRateAlert date={meta.paidOn} />
        )}
        <TextField
          label={`Descuento (${symbol})`}
          inputMode="decimal"
          placeholder="Sin descuento"
          hint="Opcional, en la moneda de la venta. Baja el saldo y sale en el recibo."
          value={discount}
          onChange={(e) => setDiscount(e.target.value)}
        />
        <PaymentFields value={meta} onChange={setMeta} currency={currency} />
        <TextAreaField
          label="Notas"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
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
  );
}

/** Entregar al cliente el saldo a su favor (después de una devolución); al guardarlo abre el recibo. */
export function RefundDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: SaleDetail;
  onClose(): void;
}) {
  const owed = -(sale.amounts?.balance ?? 0);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Devolver dinero al cliente"
      description={`Saldo a favor del cliente: ${formatMoney(owed, sale.currency)}`}
      size="sm"
      bare
    >
      <RefundForm sale={sale} owed={owed} onDone={onClose} />
    </Dialog>
  );
}

function RefundForm({
  sale,
  owed,
  onDone,
}: {
  sale: SaleDetail;
  owed: number;
  onDone(): void;
}) {
  const toast = useToast();
  const refund = useAddRefund();
  const [amount, setAmount] = useState(amountInput(owed));
  const [meta, setMeta] = useState(emptyPaymentMeta);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (refund.isPending) return;
    const value = parseAmount(amount);
    const problem =
      value === null
        ? `Escriba ${AMOUNT_ERROR}.`
        : value > owed
          ? `No puede devolver más de lo que está a favor del cliente (${formatMoney(owed, sale.currency)}).`
          : paymentMetaProblem(meta);
    setError(problem);
    if (problem || value === null) return;

    await saveAndOpenReceipt(
      () =>
        refund.mutateAsync({
          id: sale.id,
          body: {
            amount: value,
            currency: sale.currency,
            ...paymentMetaBody(meta),
            notes: optional(notes),
          },
        }),
      {
        onSaved: () => {
          toast.show("Devolución de dinero registrada");
          onDone();
        },
        onError: setError,
      },
      toast,
    );
  }

  return (
    <form className="dialog__form" onSubmit={(e) => void handleSubmit(e)}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label={`Monto entregado (${CURRENCY_SYMBOLS[sale.currency]})`}
          required
          autoFocus
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <PaymentFields
          value={meta}
          onChange={setMeta}
          currency={sale.currency}
          allowInKind={false}
        />
        <TextAreaField
          label="Notas"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button
          variant="secondary"
          onClick={onDone}
          disabled={refund.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" loading={refund.isPending}>
          Registrar y abrir recibo
        </Button>
      </footer>
    </form>
  );
}

/** Devolver uno o más animales dentro del plazo de la venta, con la multa y los daños. */
export function ReturnDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: SaleDetail;
  onClose(): void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Devolver animales"
      description={
        sale.returnTerms &&
        `Plazo hasta el ${formatDate(sale.returnTerms.deadline)} · multa del ${sale.returnTerms.penaltyPercent.toLocaleString("es-BO")} % del precio de cada animal devuelto.`
      }
      bare
    >
      <ReturnForm sale={sale} onDone={onClose} />
    </Dialog>
  );
}

function ReturnForm({ sale, onDone }: { sale: SaleDetail; onDone(): void }) {
  const toast = useToast();
  const create = useCreateReturn();
  const today = todayIso();
  const deadline = sale.returnTerms?.deadline ?? today;
  const penaltyPercent = sale.returnTerms?.penaltyPercent ?? 0;
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [damages, setDamages] = useState("");
  const [damagesDetail, setDamagesDetail] = useState("");
  const [returnedOn, setReturnedOn] = useState(
    today < deadline ? today : deadline,
  );
  const [error, setError] = useState<string | null>(null);

  // Precio neto de cada animal (con su parte del descuento), sobre todos los de la venta: igual que la API.
  const nets = netLinePrices(
    sale.lines.map((l) => l.price ?? 0),
    sale.amounts?.discount ?? 0,
  );
  const credit = sumAmounts(
    sale.lines.flatMap((l, i) => (selected.includes(l.id) ? [nets[i]] : [])),
  );
  const penalty = percentOf(credit, penaltyPercent);
  const damagesValue = damages.trim() ? parseAmount(damages) : 0;
  const balance = sale.amounts?.balance ?? 0;
  const newBalance = sumAmounts([balance, -credit, penalty, damagesValue ?? 0]);
  const money = (amount: number) => formatMoney(amount, sale.currency);

  function toggle(id: string, checked: boolean) {
    setSelected((list) =>
      checked ? [...list, id] : list.filter((x) => x !== id),
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem =
      selected.length === 0
        ? "Marque los animales que se devuelven."
        : !reason.trim()
          ? "Escriba la justificación de la devolución."
          : damagesValue === null
            ? `Escriba en los daños ${AMOUNT_ERROR}, o déjelo vacío.`
            : null;
    setError(problem);
    if (problem) return;
    create.mutate(
      {
        id: sale.id,
        body: {
          lineIds: selected,
          reason: reason.trim(),
          damages: damagesValue || undefined,
          damagesDetail: damagesValue ? optional(damagesDetail) : undefined,
          returnedOn,
        },
      },
      {
        onSuccess: () => {
          toast.show(
            selected.length === 1
              ? "Animal devuelto"
              : `${selected.length} animales devueltos`,
          );
          onDone();
        },
        onError: (err) => setError(getErrorMessage(err)),
      },
    );
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset className="return-lines">
          <legend>Animales que se devuelven *</legend>
          {sale.lines.map((line, i) => (
            <label
              key={line.id}
              className={`checkbox return-lines__row${line.isActive ? "" : " is-returned"}`}
            >
              <input
                type="checkbox"
                disabled={!line.isActive}
                checked={selected.includes(line.id)}
                onChange={(e) => toggle(line.id, e.target.checked)}
              />
              <span>{animalLabel(line.animal)}</span>
              <span className="num">
                {line.isActive ? money(nets[i]) : "Ya devuelto"}
              </span>
            </label>
          ))}
        </fieldset>
        <TextAreaField
          label="Justificación"
          required
          rows={2}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="grid-2">
          <TextField
            label="Fecha de la devolución"
            type="date"
            required
            min={sale.soldOn}
            max={today < deadline ? today : deadline}
            value={returnedOn}
            onChange={(e) => setReturnedOn(e.target.value)}
          />
          <TextField
            label={`Daños y perjuicios (${CURRENCY_SYMBOLS[sale.currency]})`}
            inputMode="decimal"
            placeholder="Sin daños"
            value={damages}
            onChange={(e) => setDamages(e.target.value)}
          />
        </div>
        {!!damagesValue && (
          <TextField
            label="Detalle de los daños"
            maxLength={500}
            value={damagesDetail}
            onChange={(e) => setDamagesDetail(e.target.value)}
          />
        )}
        {selected.length > 0 && (
          <dl className="sale-totals">
            <div>
              <dt>Se descuenta (precio neto)</dt>
              <dd>− {money(credit)}</dd>
            </div>
            <div>
              <dt>Multa ({penaltyPercent.toLocaleString("es-BO")} %)</dt>
              <dd>+ {money(penalty)}</dd>
            </div>
            {!!damagesValue && (
              <div>
                <dt>Daños y perjuicios</dt>
                <dd>+ {money(damagesValue)}</dd>
              </div>
            )}
            <div className="sale-totals__total">
              <dt>
                {newBalance < 0 ? "Saldo a favor del cliente" : "Saldo después"}
              </dt>
              <dd>{money(Math.abs(newBalance))}</dd>
            </div>
          </dl>
        )}
        {newBalance < 0 && selected.length > 0 && (
          <Alert tone="info">
            El cliente ya pagó más que el nuevo total. Después registre la
            devolución de dinero.
          </Alert>
        )}
        {sale.credit && selected.length > 0 && (
          <small className="field__hint">
            La diferencia se quita de las últimas cuotas impagas.
          </small>
        )}
      </div>
      <footer className="dialog__footer">
        <Button
          variant="secondary"
          onClick={onDone}
          disabled={create.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={create.isPending}>
          Registrar devolución
        </Button>
      </footer>
    </form>
  );
}

/** Notas y plazo de devolución: lo demás se corrige anulando la venta. */
export function EditSaleDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: Sale;
  onClose(): void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Editar venta"
      description="Solo las notas y el plazo de devolución. Los animales, precios, el cliente o el plan de pagos se corrigen anulando la venta y registrando otra."
      size="sm"
      bare
    >
      <EditSaleForm sale={sale} onDone={onClose} />
    </Dialog>
  );
}

/**
 * Fecha prevista de pago del saldo de una venta sin plan de pagos. Opcional: al vender muchas veces
 * no está definida; se indica o se cambia cuando se acuerda.
 */
export function DueDateDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: Sale;
  onClose(): void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Fecha prevista de pago"
      description="Cuándo se espera cobrar el saldo. Si pasa sin pagarse, la venta figura como vencida."
      size="sm"
      bare
    >
      <DueDateForm key={String(open)} sale={sale} onDone={onClose} />
    </Dialog>
  );
}

function DueDateForm({ sale, onDone }: { sale: Sale; onDone(): void }) {
  const toast = useToast();
  const update = useUpdateSale();
  const [dueOn, setDueOn] = useState(sale.dueOn ?? "");
  const [error, setError] = useState<string | null>(null);

  function save(value: string | null) {
    if (value && value < sale.soldOn) {
      setError("La fecha prevista de pago no puede ser anterior a la venta.");
      return;
    }
    setError(null);
    update.mutate(
      // Solo la fecha: lo puede cambiar quien cobra, aunque haya pasado el plazo para editar.
      { id: sale.id, body: { dueOn: value } },
      {
        onSuccess: () => {
          toast.show(value ? "Fecha prevista guardada" : "Fecha prevista quitada");
          onDone();
        },
        onError: (err) => setError(getErrorMessage(err)),
      },
    );
  }

  return (
    <form
      className="dialog__form"
      onSubmit={(e) => {
        e.preventDefault();
        save(dueOn || null);
      }}
    >
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label="Fecha prevista de pago"
          type="date"
          min={sale.soldOn}
          hint="Déjela vacía si todavía no hay una fecha definida."
          value={dueOn}
          onChange={(e) => setDueOn(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        {sale.dueOn && (
          <Button
            variant="ghost"
            onClick={() => save(null)}
            disabled={update.isPending}
          >
            Quitar fecha
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={onDone}
          disabled={update.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" loading={update.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  );
}

/** Campos del plazo de devolución, para Nueva venta y Editar venta. */
export function ReturnTermsFields({
  value,
  onChange,
}: {
  value: ReturnTermsDraft;
  onChange(v: ReturnTermsDraft): void;
}) {
  return (
    <>
      <label className="checkbox span-2">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
        />
        <span>Admite devolución de animales</span>
      </label>
      {value.enabled && (
        <>
          <TextField
            label="Días para devolver"
            required
            inputMode="numeric"
            hint="Desde la fecha de la venta."
            value={value.days}
            onChange={(e) => onChange({ ...value, days: e.target.value })}
          />
          <TextField
            label="Multa por devolución (%)"
            inputMode="decimal"
            placeholder="0"
            hint="Del precio de cada animal devuelto."
            value={value.penaltyPercent}
            onChange={(e) =>
              onChange({ ...value, penaltyPercent: e.target.value })
            }
          />
        </>
      )}
    </>
  );
}

function EditSaleForm({ sale, onDone }: { sale: Sale; onDone(): void }) {
  const toast = useToast();
  const update = useUpdateSale();
  const [notes, setNotes] = useState(sale.notes ?? "");
  const [terms, setTerms] = useState(() => returnTermsDraft(sale.returnTerms));
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const returnTerms = parseReturnTerms(terms);
    if (typeof returnTerms === "string") {
      setError(returnTerms);
      return;
    }
    setError(null);
    update.mutate(
      { id: sale.id, body: { notes: nullable(notes), returnTerms } },
      {
        onSuccess: () => {
          toast.show("Venta actualizada");
          onDone();
        },
        onError: (err) => setError(getErrorMessage(err)),
      },
    );
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid-2">
          <ReturnTermsFields value={terms} onChange={setTerms} />
        </div>
        <TextAreaField
          label="Notas"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button
          variant="secondary"
          onClick={onDone}
          disabled={update.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" loading={update.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  );
}

/** Marcar como pagada la comisión de una venta. */
export function PayCommissionDialog({
  sale,
  onClose,
}: {
  sale: Sale | null;
  onClose(): void;
}) {
  return (
    <Dialog
      open={!!sale}
      onClose={onClose}
      title="Comisión pagada"
      description={
        sale?.commission &&
        `Venta N.º ${sale.number} · ${sale.seller?.name ?? ""} · ${formatBs(sale.commission.amount)}`
      }
      size="sm"
      bare
    >
      {sale && <PayCommissionForm sale={sale} onDone={onClose} />}
    </Dialog>
  );
}

function PayCommissionForm({ sale, onDone }: { sale: Sale; onDone(): void }) {
  const toast = useToast();
  const pay = useCommissionPayment();
  const [paidOn, setPaidOn] = useState(todayIso());

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    pay.mutate(
      { id: sale.id, paidOn },
      {
        onSuccess: () => {
          toast.show("Comisión marcada como pagada");
          onDone();
        },
      },
    );
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {pay.isError && (
          <Alert tone="error">{getErrorMessage(pay.error)}</Alert>
        )}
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
  );
}
