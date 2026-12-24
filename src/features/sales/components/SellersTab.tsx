import { useState, type FormEvent } from 'react'
import { useAuth } from '@/features/auth'
import { useUser, useUsers } from '@/features/users'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  Icon,
  Spinner,
  TextField,
  useToast,
} from '@/shared/ui'
import { useDeleteSeller, useSaveSeller, useSellers } from '../hooks/useSales'
import type { Seller } from '../types/sales.types'

/**
 * Vendedores: usuarios del sistema asignados para vender. Al asignarlos reciben el rol
 * Vendedor. No tienen comisión propia: se fija en la oferta (por animal o lote) o al vender.
 */
export function SellersTab() {
  const toast = useToast()
  const canManage = useAuth().can(PERMISSIONS.USERS_ASSIGN_ROLES)
  const { data: sellers, isPending, isError, error } = useSellers()
  const remove = useDeleteSeller()
  const [form, setForm] = useState<{ seller: Seller | null } | null>(null)
  const [deleting, setDeleting] = useState<Seller | null>(null)

  return (
    <div className="stack">
      {canManage ? (
        <div className="row">
          <Button icon="plus" onClick={() => setForm({ seller: null })}>
            Asignar vendedor
          </Button>
        </div>
      ) : (
        <Alert tone="info">Para asignar vendedores hace falta el permiso de asignar roles a los usuarios.</Alert>
      )}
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
                  <td>
                    {s.user ? s.user.username : <span className="muted">Sin usuario: edítelo y elija uno</span>}
                  </td>
                  <td>
                    {s.isActive ? <Badge tone="success">Activo</Badge> : <Badge tone="neutral">Desactivado</Badge>}
                  </td>
                  <td className="table__actions">
                    {canManage && (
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
                    )}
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
        title={form?.seller ? 'Editar vendedor' : 'Asignar vendedor'}
        description="Elija un usuario del sistema: sus datos son los del usuario y recibe el rol «Vendedor» con los accesos para vender. La comisión se fija en la oferta de cada animal o lote (si no, 10 %)."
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
            Se eliminará a <strong>{deleting?.name}</strong> como vendedor y su usuario perderá el rol «Vendedor».
            Si ya tiene ventas no se puede eliminar: edítelo y desactívelo.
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
  const { data: sellers } = useSellers()
  const [isActive, setIsActive] = useState(seller?.isActive ?? true)
  const [userId, setUserId] = useState(seller?.user?.id ?? '')
  const [error, setError] = useState<string | null>(null)
  // Datos del usuario elegido: se muestran solo para revisar (se editan en Usuarios).
  const { data: user, isFetching: loadingUser } = useUser(userId || undefined)
  // Usuarios que ya son vendedores de otro: no se ofrecen.
  const taken = new Set((sellers ?? []).filter((s) => s.id !== seller?.id && s.user).map((s) => s.user!.id))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!userId) {
      setError('Busque y elija el usuario.')
      return
    }
    setError(null)
    save.mutate(
      { id: seller?.id, body: { userId, ...(seller ? { isActive } : {}) } },
      {
        onSuccess: () => {
          toast.show(seller ? 'Vendedor actualizado' : 'Vendedor asignado')
          onDone()
        },
      },
    )
  }

  const shown = user && user.id === userId ? user : null
  const placeholder = loadingUser ? 'Cargando…' : 'Elija un usuario'

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        <UserSearch
          selectedId={userId}
          taken={taken}
          onSelect={(id) => {
            setUserId(id)
            setError(null)
          }}
        />
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <TextField label="Nombre" value={shown?.fullName ?? ''} placeholder={placeholder} readOnly />
        <div className="grid-2">
          <TextField label="CI" value={shown ? (shown.ciNumber ?? 'Sin CI') : ''} placeholder={placeholder} readOnly />
          <TextField
            label="Teléfono"
            value={shown ? (shown.phone ?? 'Sin teléfono') : ''}
            placeholder={placeholder}
            readOnly
          />
        </div>
        {shown && <small className="field__hint">Para corregir estos datos, edite el usuario en Usuarios.</small>}
        {seller && (
          <label className="checkbox">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Activo (se ofrece en las ventas nuevas; desactivado, su usuario pierde el rol «Vendedor»)</span>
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

/** Buscador de usuarios activos por nombre, CI o usuario; muestra los resultados debajo. */
function UserSearch({
  selectedId,
  taken,
  onSelect,
}: {
  selectedId: string
  taken: Set<string>
  onSelect(id: string): void
}) {
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim())
  const { data, isFetching } = useUsers({ status: 'ACTIVE', search: term || undefined, limit: 8 })
  const users = (data?.items ?? []).filter((u) => !taken.has(u.id))

  return (
    <div className="field user-search">
      <label htmlFor="seller-user-search">
        Buscar usuario
        <span className="field__required" aria-hidden="true">
          {' '}
          *
        </span>
      </label>
      <div className="input-icon">
        <Icon name="search" />
        <input
          id="seller-user-search"
          className="input"
          type="search"
          autoComplete="off"
          autoFocus
          placeholder="Nombre, CI o usuario"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ul className="user-search__list" role="listbox" aria-label="Usuarios">
        {users.length === 0 && (
          <li className="user-search__empty">{isFetching ? 'Buscando…' : 'No hay usuarios disponibles.'}</li>
        )}
        {users.map((u) => (
          <li key={u.id}>
            <button
              type="button"
              role="option"
              aria-selected={u.id === selectedId}
              className="user-search__option"
              onClick={() => onSelect(u.id)}
            >
              <span>
                {u.fullName} <span className="muted small">({u.username})</span>
              </span>
              <span className="muted small">{u.ciNumber ? `CI ${u.ciNumber}` : 'Sin CI'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
