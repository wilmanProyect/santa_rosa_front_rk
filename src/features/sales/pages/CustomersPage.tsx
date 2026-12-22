import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getErrorMessage } from '@/shared/api/api-error'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { Alert, Button, Icon, PageHeader, Pagination, SelectField, Spinner } from '@/shared/ui'
import { CustomerFormDialog } from '../components/CustomerFormDialog'
import { useCustomers } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES } from '../routes'
import { CUSTOMER_TYPE_LABELS, DOCUMENT_TYPE_LABELS, type CustomerType } from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 20

export function CustomersPage() {
  const access = useSalesAccess()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<CustomerType | ''>('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const debounced = useDebouncedValue(search, 300)
  const { data, isPending, isError, error, isFetching } = useCustomers({
    search: debounced || undefined,
    type: type || undefined,
    page,
    limit: PAGE_SIZE,
  })

  return (
    <div className="sales">
      <PageHeader
        eyebrow="Comercialización"
        title="Clientes"
        description="Personas y cabañas que compran, con sus compras y lo que deben."
        actions={
          access.customers && (
            <Button icon="plus" onClick={() => setAdding(true)}>
              Nuevo cliente
            </Button>
          )
        }
      />
      <div className="toolbar">
        <div className="input-icon toolbar__search">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Buscar por nombre, documento, contacto, teléfono o localidad"
            aria-label="Buscar clientes"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <SelectField
          label="Tipo"
          className="visually-hidden-label"
          value={type}
          onChange={(e) => {
            setType(e.target.value as CustomerType | '')
            setPage(1)
          }}
        >
          <option value="">Personas y cabañas</option>
          {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((t) => (
            <option key={t} value={t}>
              {CUSTOMER_TYPE_LABELS[t]}
            </option>
          ))}
        </SelectField>
      </div>

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {data && (
        <>
          <div className="table-wrap" aria-busy={isFetching}>
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Documento</th>
                  <th>Teléfono</th>
                  <th>Localidad</th>
                  <th className="num">Compras</th>
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="table__empty">
                      <div className="empty">
                        <Icon name="users" size={28} />
                        No hay clientes que coincidan con los filtros.
                      </div>
                    </td>
                  </tr>
                )}
                {data.items.map((c) => (
                  <tr key={c.id} className="is-clickable" onClick={() => navigate(SALES_ROUTES.customerDetail(c.id))}>
                    <td>
                      <Link
                        to={SALES_ROUTES.customerDetail(c.id)}
                        className="table__primary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name}
                      </Link>
                      <div className="muted small">
                        {[CUSTOMER_TYPE_LABELS[c.type], c.contactName].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="nowrap">
                      {c.documentNumber
                        ? `${c.documentType && c.documentType !== 'OTHER' ? `${DOCUMENT_TYPE_LABELS[c.documentType]} ` : ''}${c.documentNumber}`
                        : '—'}
                    </td>
                    <td className="nowrap">{c.phone ?? '—'}</td>
                    <td>{c.locality ?? '—'}</td>
                    <td className="num">{c.sales}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="cliente(s)" onChange={setPage} />
        </>
      )}

      <CustomerFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(saved) => navigate(SALES_ROUTES.customerDetail(saved.id))}
      />
    </div>
  )
}
