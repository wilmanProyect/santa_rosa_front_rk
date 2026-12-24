import { useState } from 'react'
import { DateRange, validateDateRange } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Pagination, SelectField, Spinner } from '@/shared/ui'
import { InventoryHeader } from '../components/InventoryHeader'
import { MovementsTable } from '../components/MovementsTable'
import { useInventoryMovements } from '../hooks/useInventory'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  MOVEMENT_LABELS,
  type InventoryCategory,
  type InventoryHistoryType,
} from '../types/inventory.types'
import './inventory.css'

const PAGE_SIZE = 30

/** Historial general: compras, consumos, ajustes y bajas de todos los artículos. */
export function InventoryMovementsPage() {
  const [category, setCategory] = useState<InventoryCategory | ''>('')
  const [type, setType] = useState<InventoryHistoryType | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const invalid = validateDateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useInventoryMovements(
    {
      category: category || undefined,
      type: type || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      limit: PAGE_SIZE,
    },
    !invalid,
  )
  const reset = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value)
    setPage(1)
  }

  return (
    <div className="inventory">
      <InventoryHeader
        current="movimientos"
        description="Todo lo que entró y salió del inventario. Un movimiento registrado por error se anula; si una salida se repartió entre varios lotes, se anula completa."
      />
      <div className="toolbar">
        <SelectField
          label="Rubro"
          className="visually-hidden-label"
          value={category}
          onChange={(e) => reset(setCategory)(e.target.value as InventoryCategory | '')}
        >
          <option value="">Todos los rubros</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Tipo"
          className="visually-hidden-label"
          value={type}
          onChange={(e) => reset(setType)(e.target.value as InventoryHistoryType | '')}
        >
          <option value="">Todos los movimientos</option>
          {(Object.keys(MOVEMENT_LABELS) as InventoryHistoryType[]).map((t) => (
            <option key={t} value={t}>
              {MOVEMENT_LABELS[t]}
            </option>
          ))}
        </SelectField>
        <DateRange from={from} to={to} onFromChange={reset(setFrom)} onToChange={reset(setTo)} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && (
        <div aria-busy={isFetching}>
          <MovementsTable movements={data.items} showItem />
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="movimiento(s)" onChange={setPage} />
        </div>
      )}
    </div>
  )
}
