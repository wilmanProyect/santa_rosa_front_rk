import { useState, type FormEvent, type ReactNode } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Button, Dialog, TextAreaField } from '@/shared/ui'

interface ReasonDialogProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  loading: boolean
  error: unknown
  onConfirm(reason: string): void
  onClose(): void
}

/** Confirmación con motivo obligatorio: anular una venta o un pago, cancelar una reserva. */
export function ReasonDialog({ open, title, onClose, ...form }: ReasonDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm" bare>
      <ReasonForm {...form} onClose={onClose} />
    </Dialog>
  )
}

function ReasonForm({
  message,
  confirmLabel,
  loading,
  error,
  onConfirm,
  onClose,
}: Omit<ReasonDialogProps, 'open' | 'title'>) {
  const [reason, setReason] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (reason.trim()) onConfirm(reason.trim())
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {!!error && <Alert tone="error">{getErrorMessage(error)}</Alert>}
        <p className="m-0">{message}</p>
        <TextAreaField
          label="Motivo"
          required
          autoFocus
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Volver
        </Button>
        <Button type="submit" variant="danger" loading={loading} disabled={!reason.trim()}>
          {confirmLabel}
        </Button>
      </footer>
    </form>
  )
}
