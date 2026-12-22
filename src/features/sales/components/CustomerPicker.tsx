import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import type { EntityRef } from '@/shared/types/api.types'
import { Button, Icon } from '@/shared/ui'
import { useCustomers } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { CustomerFormDialog } from './CustomerFormDialog'

/** Buscador de clientes, con "Nuevo cliente" para crearlo sin salir del formulario. */
export function CustomerPicker({
  value,
  onChange,
}: {
  value: EntityRef | null
  onChange(customer: EntityRef | null): void
}) {
  const inputId = useId()
  const access = useSalesAccess()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const debounced = useDebouncedValue(search, 300)
  const { data, isFetching } = useCustomers({ search: debounced || undefined, limit: 8 }, open)

  function pick(customer: EntityRef) {
    onChange({ id: customer.id, name: customer.name })
    setSearch('')
    setOpen(false)
  }

  return (
    <div className="field">
      <label htmlFor={inputId}>
        Cliente{' '}
        <span className="field__required" aria-hidden="true">
          *
        </span>
      </label>
      {value ? (
        <div className="picker__selected">
          <strong>{value.name}</strong>
          <button
            type="button"
            className="icon-btn"
            aria-label="Quitar cliente"
            title="Quitar"
            onClick={() => onChange(null)}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ) : (
        <div className="customer-picker">
          <div className="picker flex-1">
            <div className="input-icon">
              <Icon name="search" />
              <input
                id={inputId}
                className="input"
                type="search"
                autoComplete="off"
                placeholder="Buscar por nombre, documento o teléfono"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setOpen(true)
                }}
                onFocus={() => setOpen(true)}
                // Con retraso, para que el clic en una opción llegue a registrarse.
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false)
                  // Enter en el buscador no debe enviar el formulario.
                  if (e.key === 'Enter') e.preventDefault()
                }}
              />
            </div>
            {open && (
              <ul className="picker__list" role="listbox" aria-label="Clientes">
                {!data?.items.length && (
                  <li className="picker__empty">{isFetching ? 'Buscando…' : 'No hay coincidencias.'}</li>
                )}
                {data?.items.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={false}
                      className="picker__option"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(c)}
                    >
                      <span>
                        {c.name}
                        <span className="muted small">
                          {[c.documentNumber, c.locality]
                            .filter(Boolean)
                            .map((t) => ` · ${t}`)
                            .join('')}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {access.customers && (
            <Button variant="secondary" icon="plus" onClick={() => setCreating(true)}>
              Nuevo cliente
            </Button>
          )}
        </div>
      )}
      {/* Fuera del <form> que lo contiene: no se pueden anidar formularios. */}
      {creating &&
        createPortal(
          <CustomerFormDialog open initialName={search} onClose={() => setCreating(false)} onSaved={pick} />,
          document.body,
        )}
    </div>
  )
}
