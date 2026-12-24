import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { StatTiles } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Button, Icon, Pagination, SelectField, Spinner, Tabs, TextField } from '@/shared/ui'
import { InventoryHeader } from '../components/InventoryHeader'
import { ItemBadges } from '../components/ItemBadges'
import { ItemFormDialog } from '../components/ItemFormDialog'
import { useInventoryItems, useInventorySummary } from '../hooks/useInventory'
import { formatQuantity, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type InventoryAlert,
  type InventoryCategory,
  type InventoryStatusFilter,
  type InventorySummary,
} from '../types/inventory.types'
import './inventory.css'

const PAGE_SIZE = 20
type CategoryTab = InventoryCategory | 'ALL'

export function InventoryPage() {
  const navigate = useNavigate()
  const access = useInventoryAccess()
  const [category, setCategory] = useState<CategoryTab>('ALL')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<InventoryStatusFilter>('ACTIVE')
  const [alert, setAlert] = useState<InventoryAlert | ''>('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const summary = useInventorySummary()
  const { data, isPending, isError, error, isFetching } = useInventoryItems({
    category: category === 'ALL' ? undefined : category,
    search: search.trim() || undefined,
    status,
    alert: alert || undefined,
    page,
    limit: PAGE_SIZE,
  })
  const filtered = category !== 'ALL' || !!search.trim() || status !== 'ACTIVE' || !!alert
  const cols = access.seeCosts ? 6 : 5

  function showAlert(next: InventoryAlert) {
    setCategory('ALL')
    setStatus('ACTIVE')
    setSearch('')
    setAlert(next)
    setPage(1)
  }

  return (
    <div className="inventory indicators">
      <InventoryHeader
        current="existencias"
        description="Alimentos, medicamentos, herramientas y equipos: cuánto hay, cuánto vale y qué hay que reponer. El stock cambia solo con compras, consumos, ajustes y bajas."
        actions={
          access.manage && (
            <Button icon="plus" onClick={() => setFormOpen(true)}>
              Nuevo artículo
            </Button>
          )
        }
      />

      <div className="stack">
        {summary.isError && <Alert tone="error">{getErrorMessage(summary.error)}</Alert>}
        {summary.data && <SummaryView summary={summary.data} seeCosts={access.seeCosts} onAlert={showAlert} />}

        <Tabs
          label="Rubro"
          tabs={[
            { id: 'ALL' as CategoryTab, label: 'Todos' },
            ...CATEGORIES.map((c) => ({ id: c as CategoryTab, label: CATEGORY_LABELS[c] })),
          ]}
          value={category}
          onChange={(next) => {
            setCategory(next)
            setPage(1)
          }}
        />
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <TextField
            label="Buscar"
            className="visually-hidden-label"
            type="search"
            placeholder="Buscar por nombre o descripción"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
          <SelectField
            label="Aviso"
            className="visually-hidden-label"
            value={alert}
            onChange={(e) => {
              setAlert(e.target.value as InventoryAlert | '')
              setPage(1)
            }}
          >
            <option value="">Todos los artículos</option>
            <option value="LOW_STOCK">Bajo el mínimo</option>
            <option value="EXPIRING">Por vencer</option>
            <option value="EXPIRED">Con saldo vencido</option>
          </SelectField>
          <SelectField
            label="Estado"
            className="visually-hidden-label"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as InventoryStatusFilter)
              setPage(1)
            }}
          >
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Desactivados</option>
            <option value="ALL">Activos y desactivados</option>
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
                    <th>Artículo</th>
                    <th>Rubro</th>
                    <th className="num">Stock</th>
                    <th className="num">Mínimo</th>
                    {access.seeCosts && <th className="num">Valor</th>}
                    <th>Situación</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={cols} className="table__empty">
                        <div className="empty">
                          <Icon name="layers" size={28} />
                          {filtered
                            ? 'No hay artículos que coincidan con los filtros.'
                            : 'Todavía no hay artículos. Cree el primero con «Nuevo artículo».'}
                        </div>
                      </td>
                    </tr>
                  )}
                  {data.items.map((item) => (
                    <tr key={item.id} className="is-clickable" onClick={() => navigate(INVENTORY_ROUTES.detail(item.id))}>
                      <td>
                        <Link
                          to={INVENTORY_ROUTES.detail(item.id)}
                          className="table__primary"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.name}
                        </Link>
                        {item.description && <div className="muted small">{item.description}</div>}
                      </td>
                      <td>{CATEGORY_LABELS[item.category]}</td>
                      <td className={`num nowrap${item.lowStock ? ' inv-low' : ''}`}>
                        <strong>{formatQuantity(item.stock, item.unit)}</strong>
                      </td>
                      <td className="num nowrap muted">
                        {item.minStock === null ? '—' : formatQuantity(item.minStock, item.unit)}
                      </td>
                      {access.seeCosts && (
                        <td className="num nowrap">{item.stockValue !== undefined && formatBs(item.stockValue)}</td>
                      )}
                      <td>
                        <ItemBadges item={item} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} limit={data.limit} total={data.total} noun="artículo(s)" onChange={setPage} />
          </>
        )}
      </div>

      <ItemFormDialog
        open={formOpen}
        category={category === 'ALL' ? undefined : category}
        onClose={() => setFormOpen(false)}
        onCreated={(created) => navigate(INVENTORY_ROUTES.detail(created.id))}
      />
    </div>
  )
}

function SummaryView({
  summary,
  seeCosts,
  onAlert,
}: {
  summary: InventorySummary
  seeCosts: boolean
  onAlert(alert: InventoryAlert): void
}) {
  const lowCount = summary.lowStock.length
  const expiringCount = summary.expiring.length
  const expiredCount = summary.expired.length
  return (
    <>
      <StatTiles
        tiles={[
          ...(seeCosts && summary.stockValue !== undefined
            ? [{ label: 'Valor del inventario', value: formatBs(summary.stockValue), detail: 'Costo de lo que hay' }]
            : []),
          ...summary.byCategory.map((c) => ({
            label: CATEGORY_LABELS[c.category],
            value: seeCosts && c.stockValue !== undefined ? formatBs(c.stockValue) : `${c.items}`,
            detail: seeCosts ? `${c.items} artículo(s)` : 'artículo(s)',
          })),
        ]}
      />
      {(lowCount > 0 || expiringCount > 0 || expiredCount > 0) && (
        <div className="inv-alerts">
          {expiredCount > 0 && (
            <Alert tone="error">
              <div className="inv-alert">
                <span>
                  <strong>{expiredCount} lote(s) vencido(s) con saldo</strong>:{' '}
                  {summary.expired
                    .slice(0, 3)
                    .map((b) => `${b.name} (${formatQuantity(b.remaining, b.unit)})`)
                    .join(', ')}
                  {expiredCount > 3 && '…'}. No se usan en consumos: regístrelos como vencidos.
                </span>
                <Button size="sm" variant="secondary" onClick={() => onAlert('EXPIRED')}>
                  Ver
                </Button>
              </div>
            </Alert>
          )}
          {lowCount > 0 && (
            <Alert tone="warning">
              <div className="inv-alert">
                <span>
                  <strong>{lowCount} artículo(s) en el mínimo o por debajo</strong>:{' '}
                  {summary.lowStock
                    .slice(0, 3)
                    .map((i) => `${i.name} (${formatQuantity(i.stock, i.unit)})`)
                    .join(', ')}
                  {lowCount > 3 && '…'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => onAlert('LOW_STOCK')}>
                  Ver
                </Button>
              </div>
            </Alert>
          )}
          {expiringCount > 0 && (
            <Alert tone="info">
              <div className="inv-alert">
                <span>
                  <strong>
                    {expiringCount} lote(s) vence(n) en los próximos {summary.expiringDays} días
                  </strong>
                  :{' '}
                  {summary.expiring
                    .slice(0, 3)
                    .map((b) => `${b.name}, ${formatDate(b.expiresOn)}`)
                    .join('; ')}
                  {expiringCount > 3 && '…'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => onAlert('EXPIRING')}>
                  Ver
                </Button>
              </div>
            </Alert>
          )}
        </div>
      )}
    </>
  )
}
