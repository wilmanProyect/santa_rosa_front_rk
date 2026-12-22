import { useState, type FormEvent } from 'react'
import { parsePrice } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, nullable } from '@/shared/lib/format'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  Icon,
  SelectField,
  Spinner,
  TextField,
  useToast,
} from '@/shared/ui'
import { useDeleteSeller, useSaveSeller, useSellers } from '../hooks/useSales'
import { COMMISSION_TYPE_LABELS, type CommissionType, type Seller } from '../types/sales.types'

function commissionText(seller: Seller): string {
  if (seller.commissionType === undefined || seller.commissionValue === undefined) return '—'
  return seller.commissionType === 'PERCENT'
    ? `${seller.commissionValue.toLocaleString('es-BO')} % del total`
    : `${formatBs(seller.commissionValue)} por venta`
}

/** Alta, edición y baja de vendedores con su comisión. */
export function SellersTab() {
  const toast = useToast()
  const { data: sellers, isPending, isError, error } = useSellers()
  const remove = useDeleteSeller()
  const [form, setForm] = useState<{ seller: Seller | null } | null>(null)
  const [deleting, setDeleting] = useState<Seller | null>(null)

  return (
    <div className="stack">
      <div className="row">
        <Button icon="plus" onClick={() => setForm({ seller: null })}>
          Nuevo vendedor
        </Button>
      </div>
      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {sellers && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Vendedor</th>
                <th>Teléfono</th>
                <th>Comisión</th>
                <th>Estado</th>
                <th className="table__actions" aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {sellers.length === 0 && (
                <tr>
                  <td colSpan={5} className="table__empty">
                    <div className="empty">
                      <Icon name="user" size={28} />
                      Todavía no hay vendedores.
                    </div>
                  </td>
                </tr>
              )}
              {sellers.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.name}</strong>
                  </td>
                  <td className="nowrap">{s.phone ?? '—'}</td>
                  <td>{commissionText(s)}</td>
                  <td>
                    {s.isActive ? <Badge tone="success">Activo</Badge> : <Badge tone="neutral">Desactivado</Badge>}
                  </td>
                  <td className="table__actions">
                    <span className="row">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Editar ${s.name}`}
                        title="Editar"
                        onClick={() => setForm({ seller: s })}
                      >
                        <Icon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        aria-label={`Eliminar ${s.name}`}
                        title="Eliminar"
                        onClick={() => {
                          remove.reset()
                          setDeleting(s)
                        }}
                      >
                        <Icon name="trash" />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.seller ? 'Editar vendedor' : 'Nuevo vendedor'}
        description="La comisión queda fija en cada venta: cambiarla solo afecta a las ventas siguientes."
        size="sm"
        bare
      >
        {form && <SellerForm seller={form.seller} onDone={() => setForm(null)} />}
      </Dialog>
      <ConfirmDialog
        open={!!deleting}
        title="Eliminar vendedor"
        message={
          <>
            Se eliminará a <strong>{deleting?.name}</strong>. Si ya tiene ventas no se puede eliminar: edítelo y
            desactívelo.
          </>
        }
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.show('Vendedor eliminado')
              setDeleting(null)
            },
          })
        }
      />
    </div>
  )
}

function SellerForm({ seller, onDone }: { seller: Seller | null; onDone(): void }) {
  const toast = useToast()
  const save = useSaveSeller()
  const [name, setName] = useState(seller?.name ?? '')
  const [phone, setPhone] = useState(seller?.phone ?? '')
  const [type, setType] = useState<CommissionType>(seller?.commissionType ?? 'PERCENT')
  const [value, setValue] = useState(seller?.commissionValue?.toString().replace('.', ',') ?? '')
  const [isActive, setIsActive] = useState(seller?.isActive ?? true)
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // A diferencia de un precio, la comisión puede ser 0.
    const commissionValue = parsePrice(value)
    const problem =
      commissionValue === null
        ? 'La comisión debe ser un número de 0 en adelante, con hasta 2 decimales.'
        : type === 'PERCENT' && commissionValue > 100
          ? 'El porcentaje no puede pasar de 100.'
          : null
    setError(problem)
    if (problem || commissionValue === null) return
    save.mutate(
      {
        id: seller?.id,
        body: { name: name.trim(), phone: nullable(phone), commissionType: type, commissionValue, isActive },
      },
      {
        onSuccess: () => {
          toast.show(seller ? 'Vendedor actualizado' : 'Vendedor registrado')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <TextField
          label="Nombre"
          required
          autoFocus
          maxLength={150}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField label="Teléfono" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <SelectField label="Comisión" value={type} onChange={(e) => setType(e.target.value as CommissionType)}>
          {(Object.keys(COMMISSION_TYPE_LABELS) as CommissionType[]).map((t) => (
            <option key={t} value={t}>
              {COMMISSION_TYPE_LABELS[t]}
            </option>
          ))}
        </SelectField>
        <TextField
          label={type === 'PERCENT' ? 'Porcentaje (%)' : 'Monto por venta (Bs)'}
          required
          inputMode="decimal"
          hint={
            type === 'PERCENT'
              ? 'Sobre el total de la venta, ya con el descuento.'
              : 'Por venta, no por animal.'
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {seller && (
          <label className="checkbox">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Activo (se ofrece en las ventas nuevas)</span>
          </label>
        )}
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Guardar
        </Button>
      </footer>
    </form>
  )
}
