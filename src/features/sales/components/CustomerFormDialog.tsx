import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { nullable } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { useSaveCustomer } from '../hooks/useSales'
import {
  CUSTOMER_TYPE_LABELS,
  DOCUMENT_TYPE_LABELS,
  type Customer,
  type CustomerDocumentType,
  type CustomerType,
} from '../types/sales.types'

interface CustomerFormDialogProps {
  open: boolean
  /** Cliente a editar; sin él, se crea uno nuevo. */
  customer?: Customer | null
  /** Nombre ya escrito en el buscador, para no repetirlo. */
  initialName?: string
  onClose(): void
  onSaved?(customer: Customer): void
}

export function CustomerFormDialog({ open, customer, initialName, onClose, onSaved }: CustomerFormDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={customer ? 'Editar cliente' : 'Nuevo cliente'} bare>
      <CustomerForm customer={customer ?? null} initialName={initialName ?? ''} onDone={onClose} onSaved={onSaved} />
    </Dialog>
  )
}

function CustomerForm({
  customer,
  initialName,
  onDone,
  onSaved,
}: {
  customer: Customer | null
  initialName: string
  onDone(): void
  onSaved?(customer: Customer): void
}) {
  const toast = useToast()
  const save = useSaveCustomer()
  const [type, setType] = useState<CustomerType>(customer?.type ?? 'PERSON')
  const [name, setName] = useState(customer?.name ?? initialName)
  const [documentType, setDocumentType] = useState<CustomerDocumentType>(customer?.documentType ?? 'CI')
  const [documentNumber, setDocumentNumber] = useState(customer?.documentNumber ?? '')
  const [contactName, setContactName] = useState(customer?.contactName ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [locality, setLocality] = useState(customer?.locality ?? '')
  const [notes, setNotes] = useState(customer?.notes ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // Puede abrirse desde otro formulario (Nueva venta): que no lo envíe también.
    event.stopPropagation()
    const number = nullable(documentNumber)
    save.mutate(
      {
        id: customer?.id,
        body: {
          type,
          name: name.trim(),
          documentType: number ? documentType : null,
          documentNumber: number,
          contactName: nullable(contactName),
          phone: nullable(phone),
          email: nullable(email),
          locality: nullable(locality),
          notes: nullable(notes),
        },
      },
      {
        onSuccess: (saved) => {
          toast.show(customer ? 'Cliente actualizado' : `Cliente "${saved.name}" registrado`)
          onSaved?.(saved)
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {save.isError && <Alert tone="error">{getErrorMessage(save.error)}</Alert>}
        <div className="grid-2">
          <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value as CustomerType)}>
            {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((t) => (
              <option key={t} value={t}>
                {CUSTOMER_TYPE_LABELS[t]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Nombre"
            required
            autoFocus
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <SelectField
            label="Documento"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value as CustomerDocumentType)}
          >
            {(Object.keys(DOCUMENT_TYPE_LABELS) as CustomerDocumentType[]).map((t) => (
              <option key={t} value={t}>
                {DOCUMENT_TYPE_LABELS[t]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="N.º de documento"
            maxLength={30}
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
          />
          <TextField
            label="Persona de contacto"
            maxLength={150}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
          <TextField label="Teléfono" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
          <TextField
            label="Correo"
            type="email"
            maxLength={150}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField label="Localidad" maxLength={150} value={locality} onChange={(e) => setLocality(e.target.value)} />
        </div>
        <TextAreaField label="Notas" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {customer ? 'Guardar cambios' : 'Registrar cliente'}
        </Button>
      </footer>
    </form>
  )
}
