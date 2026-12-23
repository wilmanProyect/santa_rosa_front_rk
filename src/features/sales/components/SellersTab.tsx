import { useState, type FormEvent } from 'react'
import { parsePrice } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { useUsers } from '@/features/users'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { nullable } from '@/shared/lib/format'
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
import { commissionText } from '../lib/commission'

const sellerCommission = (seller: Seller): string =>
  seller.commissionType === undefined || seller.commissionValue === undefined
    ? '—'
    : commissionText({ type: seller.commissionType, value: seller.commissionValue })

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
                <th>Usuario</th>
                <th>Comisión</th>
                <th>Estado</th>
                <th className="table__actions" aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {sellers.length === 0 && (
                <tr>
                  <td colSpan={6} className="table__empty">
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
                  <td>
                    {s.user ? (
                      <>
                        {s.user.name} <span className="muted small">({s.user.username})</span>
                      </>
                    ) : (
                      <span className="muted">Sin usuario</span>
                    )}
                  </td>
                  <td>{sellerCommission(s)}</td>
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
        description="La comisión queda fija en cada venta: cambiarla solo afecta a las ventas siguientes. La de una oferta o una venta gana sobre esta."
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
  const [userId, setUserId] = useState(seller?.user?.id ?? '')
  const canListUsers = useAuth().can(PERMISSIONS.USERS_READ)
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
        body: {
          name: name.trim(),
          phone: nullable(phone),
          commissionType: type,
          commissionValue,
          isActive,
          userId: userId || null,
        },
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
          label={type === 'PERCENT' ? 'Porcentaje (%)' : 'Monto por animal (Bs)'}
          required
          inputMode="decimal"
          hint={
            type === 'PERCENT'
              ? 'Del precio de cada animal vendido, ya con su parte del descuento.'
              : 'Por cada animal vendido.'
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {canListUsers ? (
          <UserSelect value={userId} current={seller?.user ?? null} onChange={setUserId} />
        ) : (
          seller?.user && (
            <TextField label="Usuario" value={`${seller.user.name} (${seller.user.username})`} disabled />
          )
        )}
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

/** Usuario con el que el vendedor entra al sistema y registra sus ventas. */
function UserSelect({
  value,
  current,
  onChange,
}: {
  value: string
  current: Seller['user']
  onChange(value: string): void
}) {
  const { data, isPending } = useUsers({ status: 'ACTIVE', limit: 100 })
  const users = data?.items ?? []
  return (
    <SelectField
      label="Usuario"
      hint="Con él registra sus ventas, que quedan a su nombre. Dele el rol «Vendedor»."
      value={value}
      disabled={isPending}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Sin usuario</option>
      {/* El vinculado puede estar desactivado: se muestra igual. */}
      {current && !users.some((u) => u.id === current.id) && (
        <option value={current.id}>
          {current.name} ({current.username})
        </option>
      )}
      {users.map((u) => (
        <option key={u.id} value={u.id}>
          {u.fullName} ({u.username})
        </option>
      ))}
    </SelectField>
  )
}
