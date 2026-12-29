import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DateRange, StatTiles, validateDateRange } from '@/features/indicators'
import { locationsApi, locationsKeys } from '@/features/locations'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Badge, Button, Icon, Pagination, SelectField, Spinner } from '@/shared/ui'
import { AgeFactorsDialog } from '../components/AgeFactorsDialog'
import { InventoryHeader } from '../components/InventoryHeader'
import { PenConsumptionDialog } from '../components/PenConsumptionDialog'
import { PenConsumptionFormDialog, type PenConsumptionDraft } from '../components/PenConsumptionFormDialog'
import { usePenConsumptions } from '../hooks/useInventory'
import { useInventoryAccess } from '../lib/inventory'
import './inventory.css'

const PAGE_SIZE = 30

/** Consumo por corral: varios productos dados a un corral, con lo que costó por animal. */
export function InventoryPensPage() {
  const access = useInventoryAccess()
  const [locationId, setLocationId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [viewing, setViewing] = useState<string | null>(null)
  /** null: cerrado. */
  const [form, setForm] = useState<PenConsumptionDraft | null>(null)
  const [factorsOpen, setFactorsOpen] = useState(false)
  const invalid = validateDateRange(from, to)
  const locations = useQuery({ queryKey: locationsKeys.list({}), queryFn: () => locationsApi.list({}) })
  const { data, isPending, isError, error, isFetching } = usePenConsumptions(
    {
      locationId: locationId || undefined,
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
  const cols = 4 + (access.seeCosts ? 2 : 0)
  const totals = data?.totals

  return (
    <div className="inventory">
      <InventoryHeader
        current="corrales"
        description="Alimento, sales, medicamentos e insumos dados a cada corral: cuánto salió del stock y cuánto le tocó a cada animal, según los días que estuvo y su edad. El costo queda en la ficha de cada animal."
        actions={
          <>
            <Button variant="secondary" icon="baby" onClick={() => setFactorsOpen(true)}>
              Consumo por edad
            </Button>
            {access.move && (
              <Button icon="plus" onClick={() => setForm({})}>
                Registrar consumo por corral
              </Button>
            )}
          </>
        }
      />
      <div className="toolbar">
        <SelectField
          label="Corral"
          className="visually-hidden-label"
          value={locationId}
          onChange={(e) => reset(setLocationId)(e.target.value)}
        >
          <option value="">Todos los corrales</option>
          {locations.data?.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
              {l.isActive ? '' : ' (inactivo)'}
            </option>
          ))}
        </SelectField>
        <DateRange from={from} to={to} onFromChange={reset(setFrom)} onToChange={reset(setTo)} />
      </div>

      {totals && totals.records > 0 && (
        <StatTiles
          tiles={[
            { label: 'Registros', value: String(totals.records), detail: locationId ? 'De este corral' : 'Todos los corrales' },
            ...(access.seeCosts && totals.totalCost !== undefined
              ? [{ label: 'Costo total', value: formatBs(totals.totalCost), detail: 'De lo consumido' }]
              : []),
            // Sumar el costo por animal de corrales distintos no dice nada: solo con un corral elegido.
            ...(access.seeCosts && locationId && totals.costPerAnimal !== undefined
              ? [{ label: 'Promedio por animal', value: formatBs(totals.costPerAnimal), detail: 'Acumulado en el período' }]
              : []),
          ]}
        />
      )}

      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && (
        <div aria-busy={isFetching}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha y corral</th>
                  <th className="num">Animales</th>
                  <th>Productos</th>
                  {access.seeCosts && <th className="num">Costo</th>}
                  {access.seeCosts && <th className="num">Promedio por animal</th>}
                  <th className="table__actions" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={cols} className="table__empty">
                      <div className="empty">
                        <Icon name="pin" size={28} />
                        Todavía no hay consumos por corral
                        {locationId || from || to ? ' con estos filtros' : ''}.
                        {access.move && ' Regístrelos con «Registrar consumo por corral».'}
                      </div>
                    </td>
                  </tr>
                )}
                {data.items.map((p) => (
                  <tr key={p.id} className="is-clickable" onClick={() => setViewing(p.id)}>
                    <td className="nowrap">
                      <strong>{formatDate(p.date)}</strong>
                      <div className="small">{p.location.name}</div>
                      {p.createdBy && <div className="muted small">Por {p.createdBy.name}</div>}
                    </td>
                    <td className="num nowrap">
                      {p.animalCount}
                      {p.countedAnimals !== p.animalCount && (
                        <div className="muted small" title="Lo que contaba el sistema">
                          contados {p.countedAnimals}
                        </div>
                      )}
                    </td>
                    <td>
                      {p.productNames.slice(0, 3).join(', ')}
                      {p.products > 3 && <span className="muted"> y {p.products - 3} más</span>}
                      {p.notes && <div className="muted small">{p.notes}</div>}
                      {p.allocatedShare === 0 && (
                        <div title="En el período no había animales registrados en el corral">
                          <Badge tone="warning">Sin repartir</Badge>
                        </div>
                      )}
                    </td>
                    {access.seeCosts && <td className="num nowrap">{p.totalCost !== undefined && formatBs(p.totalCost)}</td>}
                    {access.seeCosts && (
                      <td className="num nowrap">
                        <strong>{p.costPerAnimal !== undefined && formatBs(p.costPerAnimal)}</strong>
                      </td>
                    )}
                    <td className="table__actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Ver el consumo de ${p.location.name} del ${formatDate(p.date)}`}
                        title="Ver"
                        onClick={(e) => {
                          e.stopPropagation()
                          setViewing(p.id)
                        }}
                      >
                        <Icon name="search" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="registro(s)" onChange={setPage} />
        </div>
      )}

      <PenConsumptionDialog
        id={viewing}
        onClose={() => setViewing(null)}
        onRepeat={(draft) => {
          setViewing(null)
          setForm(draft)
        }}
      />
      <AgeFactorsDialog open={factorsOpen} canEdit={access.manage} onClose={() => setFactorsOpen(false)} />
      <PenConsumptionFormDialog
        open={form !== null}
        draft={form}
        onClose={() => setForm(null)}
        onSaved={(id) => setViewing(id)}
      />
    </div>
  )
}
