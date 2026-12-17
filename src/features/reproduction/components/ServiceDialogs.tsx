import { useState, type FormEvent } from 'react'
import { DEATH_CAUSE_LABELS, DEATH_CAUSES, type DeathCause } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { nullable, optional, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import {
  useAddPregnancyCheck,
  useRecordAbortion,
  useRecordDamDeath,
  useUpdateBreedingService,
} from '../hooks/useReproduction'
import { maxExitDate } from '../lib/reproduction-format'
import {
  MAX_LITTER_SIZE,
  PREGNANCY_CHECK_METHOD_LABELS,
  PREGNANCY_CHECK_RESULT_LABELS,
  SERVICE_STATUS_LABELS,
  type BreedingService,
  type PregnancyCheckMethod,
  type PregnancyCheckResult,
  type UpdateBreedingServiceRequest,
} from '../types/reproduction.types'

interface ServiceDialogProps {
  open: boolean
  service: BreedingService
  onClose(): void
}

// ---------- Diagnóstico de preñez ----------
export function PregnancyCheckDialog({ open, service, onClose }: ServiceDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar diagnóstico de preñez" bare>
      <PregnancyCheckForm service={service} onDone={onClose} />
    </Dialog>
  )
}

function PregnancyCheckForm({ service, onDone }: { service: BreedingService; onDone(): void }) {
  const toast = useToast()
  const add = useAddPregnancyCheck()
  const [checkedAt, setCheckedAt] = useState(todayIso())
  const [method, setMethod] = useState<PregnancyCheckMethod>('ULTRASOUND')
  const [result, setResult] = useState<PregnancyCheckResult>('PREGNANT')
  const [fetusCount, setFetusCount] = useState('')
  const [notes, setNotes] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    add.mutate(
      {
        serviceId: service.id,
        body: {
          checkedAt,
          method,
          result,
          fetusCount: result === 'PREGNANT' && fetusCount ? Number(fetusCount) : undefined,
          notes: optional(notes),
        },
      },
      {
        onSuccess: ({ service: updated }) => {
          toast.show(`Diagnóstico registrado: ${SERVICE_STATUS_LABELS[updated.status]}`)
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {add.isError && <Alert tone="error">{getErrorMessage(add.error)}</Alert>}
        <div className="grid-2">
          <TextField
            label="Fecha"
            type="date"
            required
            min={service.serviceDate}
            max={todayIso()}
            value={checkedAt}
            onChange={(e) => setCheckedAt(e.target.value)}
          />
          <SelectField
            label="Método"
            value={method}
            onChange={(e) => setMethod(e.target.value as PregnancyCheckMethod)}
          >
            {(Object.keys(PREGNANCY_CHECK_METHOD_LABELS) as PregnancyCheckMethod[]).map((m) => (
              <option key={m} value={m}>
                {PREGNANCY_CHECK_METHOD_LABELS[m]}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="segmented-choice" role="radiogroup" aria-label="Resultado">
          {(Object.keys(PREGNANCY_CHECK_RESULT_LABELS) as PregnancyCheckResult[]).map((r) => (
            <label key={r} className="choice">
              <input type="radio" name="result" checked={result === r} onChange={() => setResult(r)} />{' '}
              <strong>{PREGNANCY_CHECK_RESULT_LABELS[r]}</strong>
            </label>
          ))}
        </div>
        {result === 'PREGNANT' && (
          <SelectField
            label="Número de fetos"
            hint="Opcional: si la ecografía los contó. Se usa para precargar las crías del parto."
            value={fetusCount}
            onChange={(e) => setFetusCount(e.target.value)}
          >
            <option value="">Sin contar</option>
            {Array.from({ length: MAX_LITTER_SIZE }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </SelectField>
        )}
        <TextAreaField label="Observaciones" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={add.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={add.isPending}>
          Registrar diagnóstico
        </Button>
      </footer>
    </form>
  )
}

// ---------- Aborto ----------
export function AbortionDialog({ open, service, onClose }: ServiceDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar aborto" size="sm" bare>
      <AbortionForm service={service} onDone={onClose} />
    </Dialog>
  )
}

function AbortionForm({ service, onDone }: { service: BreedingService; onDone(): void }) {
  const toast = useToast()
  const record = useRecordAbortion()
  const [date, setDate] = useState(todayIso())
  const [cause, setCause] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    record.mutate(
      { serviceId: service.id, body: { date, cause: optional(cause) } },
      {
        onSuccess: () => {
          toast.show('Aborto registrado')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {record.isError && <Alert tone="error">{getErrorMessage(record.error)}</Alert>}
        <TextField
          label="Fecha"
          type="date"
          required
          min={service.serviceDate}
          max={todayIso()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <TextAreaField label="Causa" maxLength={500} value={cause} onChange={(e) => setCause(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={record.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={record.isPending}>
          Registrar aborto
        </Button>
      </footer>
    </form>
  )
}

// ---------- Muerte de la madre ----------
export function DamDeathDialog({ open, service, onClose }: ServiceDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar muerte de la madre" size="sm" bare>
      <DamDeathForm service={service} onDone={onClose} />
    </Dialog>
  )
}

function DamDeathForm({ service, onDone }: { service: BreedingService; onDone(): void }) {
  const toast = useToast()
  const record = useRecordDamDeath()
  const [date, setDate] = useState(todayIso())
  const [cause, setCause] = useState('')
  const [deathCause, setDeathCause] = useState<DeathCause | ''>('')
  // No puede ser anterior a la monta ni a su último diagnóstico (la API responde 400).
  const minDate = service.checks.reduce(
    (min, c) => (c.checkedAt > min ? c.checkedAt : min),
    service.serviceDate,
  )
  const fetuses = service.expectedFetusCount

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    record.mutate(
      { serviceId: service.id, body: { date, cause: optional(cause), deathCause: deathCause || undefined } },
      {
        onSuccess: () => {
          toast.show('Muerte de la madre registrada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {record.isError && <Alert tone="error">{getErrorMessage(record.error)}</Alert>}
        <Alert tone="warning">
          La hembra pasará a <strong>Muerto</strong> en el inventario.
          {fetuses !== null && (
            <>
              {' '}
              Se registrarán {fetuses} {fetuses === 1 ? 'feto perdido' : 'fetos perdidos'}.
            </>
          )}
        </Alert>
        <TextField
          label="Fecha de la muerte"
          type="date"
          required
          min={minDate}
          max={todayIso()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <SelectField
          label="Causa de muerte"
          required
          hint="Queda en el inventario. Si no se sabe, elija «Desconocida»."
          value={deathCause}
          onChange={(e) => setDeathCause(e.target.value as DeathCause | '')}
        >
          <option value="">Seleccione…</option>
          {DEATH_CAUSES.map((c) => (
            <option key={c} value={c}>
              {DEATH_CAUSE_LABELS[c]}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label="Detalle"
          hint="Síntomas, circunstancias u otros datos (opcional)."
          maxLength={500}
          value={cause}
          onChange={(e) => setCause(e.target.value)}
        />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={record.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={record.isPending}>
          Registrar muerte
        </Button>
      </footer>
    </form>
  )
}

// ---------- Editar ----------
export function EditServiceDialog({ open, service, onClose }: ServiceDialogProps) {
  const closed = service.status === 'BIRTHED' || service.status === 'ABORTED' || service.status === 'DAM_DIED'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={closed ? 'Editar observaciones' : 'Editar monta'}
      description="La pareja y el tipo no cambian: si están mal, elimine la monta y regístrela de nuevo."
      bare
    >
      <EditServiceForm service={service} closed={closed} onDone={onClose} />
    </Dialog>
  )
}

function EditServiceForm({ service, closed, onDone }: { service: BreedingService; closed: boolean; onDone(): void }) {
  const toast = useToast()
  const update = useUpdateBreedingService()
  const [serviceDate, setServiceDate] = useState(service.serviceDate)
  const [exitDate, setExitDate] = useState(service.exitDate ?? '')
  const isInsemination = service.type === 'ARTIFICIAL_INSEMINATION'
  const [strawCode, setStrawCode] = useState(service.strawCode ?? '')
  const [notes, setNotes] = useState(service.notes ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const body: UpdateBreedingServiceRequest = {}
    if (!closed && serviceDate !== service.serviceDate) body.serviceDate = serviceDate
    if (nullable(exitDate) !== service.exitDate) body.exitDate = nullable(exitDate)
    if (nullable(strawCode) !== service.strawCode) body.strawCode = nullable(strawCode)
    if (nullable(notes) !== service.notes) body.notes = nullable(notes)
    if (Object.keys(body).length === 0) {
      onDone()
      return
    }
    update.mutate(
      { id: service.id, body },
      {
        onSuccess: () => {
          toast.show('Monta actualizada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {update.isError && <Alert tone="error">{getErrorMessage(update.error)}</Alert>}
        {!closed && (
          <TextField
            label={isInsemination ? 'Fecha de la inseminación' : 'Fecha de ingreso'}
            type="date"
            required
            max={todayIso()}
            value={serviceDate}
            hint="La fecha probable de parto se recalcula."
            onChange={(e) => setServiceDate(e.target.value)}
          />
        )}
        {!isInsemination && (
          <TextField
            label="Fecha de salida"
            type="date"
            min={serviceDate}
            max={maxExitDate(serviceDate)}
            value={exitDate}
            hint="Opcional. Déjela vacía si no se registró."
            onChange={(e) => setExitDate(e.target.value)}
          />
        )}
        {service.type === 'ARTIFICIAL_INSEMINATION' && (
          <TextField
            label="Código de la pajuela"
            maxLength={50}
            value={strawCode}
            onChange={(e) => setStrawCode(e.target.value)}
          />
        )}
        <TextAreaField label="Observaciones" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
