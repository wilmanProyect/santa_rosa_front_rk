import { useState, type FormEvent } from 'react'
import { AnimalPicker, animalLabel, type ParentRef } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { addDaysIso, nullable, optional, todayIso } from '@/shared/lib/format'
import type { EntityRef } from '@/shared/types/api.types'
import { Alert, Button, Dialog, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useCreateReservation, useUpdateReservation } from '../hooks/useSales'
import type { Reservation } from '../types/sales.types'
import { CustomerPicker } from './CustomerPicker'

type ReservableAnimal = Pick<ParentRef, 'id' | 'earTag' | 'name'>

/** Días que se proponen al reservar. */
const DEFAULT_DAYS = 15

/** Apartar un animal para un cliente. Sin `animal`, se elige en el diálogo. */
export function ReserveDialog({
  open,
  animal,
  onClose,
}: {
  open: boolean
  animal?: ReservableAnimal | null
  onClose(): void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Reservar animal"
      description={animal ? animalLabel(animal) : 'Mientras esté reservado no se puede vender a otro cliente.'}
      bare
    >
      <ReserveForm animal={animal ?? null} onDone={onClose} />
    </Dialog>
  )
}

function ReserveForm({ animal, onDone }: { animal: ReservableAnimal | null; onDone(): void }) {
  const toast = useToast()
  const create = useCreateReservation()
  const [picked, setPicked] = useState<ParentRef | null>(null)
  const [customer, setCustomer] = useState<EntityRef | null>(null)
  const [expiresOn, setExpiresOn] = useState(addDaysIso(todayIso(), DEFAULT_DAYS))
  const [notes, setNotes] = useState('')
  const animalId = animal?.id ?? picked?.id

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!animalId || !customer) return
    create.mutate(
      { animalId, customerId: customer.id, expiresOn, notes: optional(notes) },
      {
        onSuccess: () => {
          toast.show(`Reservado para ${customer.name}`)
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {create.isError && <Alert tone="error">{getErrorMessage(create.error)}</Alert>}
        {!animal && (
          <AnimalPicker label="Animal" species="" anySpecies status="ALIVE" value={picked} onChange={setPicked} />
        )}
        <CustomerPicker value={customer} onChange={setCustomer} />
        <TextField
          label="Reservado hasta"
          type="date"
          required
          min={todayIso()}
          hint="Último día, incluido. Al pasar esa fecha la reserva vence sola."
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
        />
        <TextAreaField label="Notas" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={create.isPending} disabled={!animalId || !customer}>
          Reservar
        </Button>
      </footer>
    </form>
  )
}

/** Prorrogar una reserva activa o cambiar sus notas. */
export function ExtendReservationDialog({ reservation, onClose }: { reservation: Reservation | null; onClose(): void }) {
  return (
    <Dialog
      open={!!reservation}
      onClose={onClose}
      title="Prorrogar reserva"
      description={reservation && `${animalLabel(reservation.animal)} · ${reservation.customer.name}`}
      size="sm"
      bare
    >
      {reservation && <ExtendForm reservation={reservation} onDone={onClose} />}
    </Dialog>
  )
}

function ExtendForm({ reservation, onDone }: { reservation: Reservation; onDone(): void }) {
  const toast = useToast()
  const update = useUpdateReservation()
  const [expiresOn, setExpiresOn] = useState(reservation.expiresOn)
  const [notes, setNotes] = useState(reservation.notes ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    update.mutate(
      { id: reservation.id, body: { expiresOn, notes: nullable(notes) } },
      {
        onSuccess: () => {
          toast.show('Reserva actualizada')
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
          label="Reservado hasta"
          type="date"
          required
          min={todayIso()}
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
        />
        <TextAreaField label="Notas" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
