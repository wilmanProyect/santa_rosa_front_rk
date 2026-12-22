import { useState } from 'react'
import { Link } from 'react-router'
import { DateRange, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { Alert, Icon, PageHeader, Pagination, SelectField, Spinner } from '@/shared/ui'
import { SalesTable } from '../components/SalesTable'
import { useSales, useSellers } from '../hooks/useSales'
import { useSalesAccess } from '../lib/permissions'
import { SALES_ROUTES } from '../routes'
import {
  COLLECTION_STATUS_LABELS,
  SALE_CHANNEL_LABELS,
  type CollectionStatus,
  type SaleChannel,
} from '../types/sales.types'
import './sales.css'

const PAGE_SIZE = 20

/** Un solo filtro para el cobro, las vencidas y las anuladas: se excluyen entre sí. */
type StatusFilter = '' | CollectionStatus | 'OVERDUE' | 'CANCELLED'

function statusParams(status: StatusFilter) {
  if (status === 'OVERDUE') return { overdue: true }
  if (status === 'CANCELLED') return { status: 'CANCELLED' as const }
  return status ? { collectionStatus: status } : {}
}

export function SalesPage() {
  const access = useSalesAccess()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [channel, setChannel] = useState<SaleChannel | ''>('')
  const [sellerId, setSellerId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebouncedValue(search, 300)
  const invalid = validateDateRange(from, to)
  const { data: sellers } = useSellers()
  const { data, isPending, isError, error, isFetching } = useSales(
    {
      search: debounced || undefined,
      ...statusParams(status),
      channel: channel || undefined,
      sellerId: sellerId || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      limit: PAGE_SIZE,
    },
    !invalid,
  )

  /** Envuelve un setter para volver a la página 1 al cambiar un filtro. */
  const filter =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  return (
    <div className="sales">
      <PageHeader
        eyebrow="Comercialización"
        title="Ventas"
        description="Ventas directas, en ferias y en remates, con su cobro. Al guardar una venta, sus animales salen del inventario."
        actions={
          access.sell && (
            <Link to={SALES_ROUTES.create} className="btn btn--primary">
              <Icon name="plus" />
              Nueva venta
            </Link>
          )
        }
      />

      <div className="toolbar">
        <div className="input-icon toolbar__search">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Buscar por número, cliente, evento o animal"
            aria-label="Buscar ventas"
            value={search}
            onChange={(e) => filter(setSearch)(e.target.value)}
          />
        </div>
        <SelectField
          label="Estado"
          className="visually-hidden-label"
          value={status}
          onChange={(e) => filter(setStatus)(e.target.value as StatusFilter)}
        >
          <option value="">Todas las ventas</option>
          {(Object.keys(COLLECTION_STATUS_LABELS) as CollectionStatus[]).map((s) => (
            <option key={s} value={s}>
              {COLLECTION_STATUS_LABELS[s]}
            </option>
          ))}
          <option value="OVERDUE">Vencidas</option>
          <option value="CANCELLED">Anuladas</option>
        </SelectField>
        <SelectField
          label="Canal"
          className="visually-hidden-label"
          value={channel}
          onChange={(e) => filter(setChannel)(e.target.value as SaleChannel | '')}
        >
          <option value="">Todos los canales</option>
          {(Object.keys(SALE_CHANNEL_LABELS) as SaleChannel[]).map((c) => (
            <option key={c} value={c}>
              {SALE_CHANNEL_LABELS[c]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Vendedor"
          className="visually-hidden-label"
          value={sellerId}
          onChange={(e) => filter(setSellerId)(e.target.value)}
        >
          <option value="">Todos los vendedores</option>
          {sellers?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <DateRange from={from} to={to} onFromChange={filter(setFrom)} onToChange={filter(setTo)} />
      </div>

      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && (
        <>
          <SalesTable sales={data.items} busy={isFetching} empty="No hay ventas que coincidan con los filtros." />
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="venta(s)" onChange={setPage} />
        </>
      )}
    </div>
  )
}
