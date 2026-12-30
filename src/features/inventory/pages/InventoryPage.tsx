import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { StatTiles } from '@/features/indicators'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Alert, Button, Icon, Pagination, SelectField, Spinner, TextField } from '@/shared/ui'
import { InventoryHeader } from '../components/InventoryHeader'
import { ItemBadges } from '../components/ItemBadges'
import { ItemFormDialog } from '../components/ItemFormDialog'
import { useInventoryItems, useInventorySummary } from '../hooks/useInventory'
import { PRODUCT_CATEGORY_LABELS, type ProductCategory } from '@/features/health'
import { conditionSummary, formatQuantity, healthSummary, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITIONS,
  SUPPLY_TYPE_LABELS,
  SUPPLY_TYPES,
  type AssetCondition,
  type InventoryAlert,
  type InventoryCategory,
  type InventoryStatusFilter,
  type InventorySummary,
  type VetSupplyType,
  isDurable,
} from '../types/inventory.types'
import './inventory.css'

const PAGE_SIZE = 20
type CategoryTab = InventoryCategory | 'ALL'

/** Pestañas con herramientas o equipos: se filtran por estado. */
const ASSET_TABS: ReadonlySet<CategoryTab> = new Set(['VET_SUPPLY', 'TOOL', 'EQUIPMENT', 'OTHER'])

/** Descripción de cada rubro en su página. */
const CATEGORY_DESCRIPTIONS: Record<InventoryCategory, string> = {
  FEED: 'Alimentos, sales y balanceados: cuánto hay, cuánto vale, qué vence y qué hay que reponer.',
  MEDICINE: 'Vacunas, antiparasitarios, antibióticos y demás medicamentos, con sus lotes y vencimientos.',
  VET_SUPPLY: 'Jeringas, agujas, guantes y demás insumos veterinarios, consumibles y durables.',
  TOOL: 'Herramientas: estado, responsable, fotos y revisión periódica.',
  EQUIPMENT: 'Equipos: estado, responsable, n.º de serie, fotos y revisión periódica.',
  OTHER: 'Terrenos, vehículos y demás bienes, por ejemplo los recibidos como pago de una venta.',
}

/**
 * Existencias. Sin `category` es todo el inventario (con el resumen y los avisos); con un rubro,
 * ese inventario solo (cada rubro tiene su ítem en el menú).
 */
export function InventoryPage({ category: fixed }: { category?: InventoryCategory } = {}) {
  const navigate = useNavigate()
  const access = useInventoryAccess()
  const category: CategoryTab = fixed ?? 'ALL'
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<InventoryStatusFilter>('ACTIVE')
  const [alert, setAlert] = useState<InventoryAlert | ''>('')
  const [productCategory, setProductCategory] = useState<ProductCategory | ''>('')
  const [supplyType, setSupplyType] = useState<VetSupplyType | ''>('')
  const [condition, setCondition] = useState<AssetCondition | ''>('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const summary = useInventorySummary()
  const { data, isPending, isError, error, isFetching } = useInventoryItems({
    category: category === 'ALL' ? undefined : category,
    productCategory: (category === 'MEDICINE' && productCategory) || undefined,
    supplyType: (category === 'VET_SUPPLY' && supplyType) || undefined,
    condition: (ASSET_TABS.has(category) && condition) || undefined,
    search: search.trim() || undefined,
    status,
    alert: alert || undefined,
    page,
    limit: PAGE_SIZE,
  })
  const filtered =
    category !== 'ALL' ||
    !!search.trim() ||
    status !== 'ACTIVE' ||
    !!alert ||
    !!productCategory ||
    !!supplyType ||
    !!condition
  const cols = access.seeCosts ? 6 : 5

  function showAlert(next: InventoryAlert) {
    setStatus('ACTIVE')
    setSearch('')
    setAlert(next)
    setPage(1)
  }

  return (
    <div className="inventory indicators">
      <InventoryHeader
        current="existencias"
        title={fixed ? CATEGORY_LABELS[fixed] : 'Inventario'}
        description={
          fixed
            ? CATEGORY_DESCRIPTIONS[fixed]
            : 'Alimentos, sanidad (medicamentos e insumos veterinarios), herramientas y equipos: cuánto hay, cuánto vale y qué hay que reponer. Cada rubro tiene su inventario en el menú. El stock cambia solo con compras, consumos, ajustes y bajas.'
        }
        actions={
          access.manage && (
            <Button icon="plus" onClick={() => setFormOpen(true)}>
              Nuevo artículo
            </Button>
          )
        }
      />

      <div className="stack">
        {!fixed && summary.isError && <Alert tone="error">{getErrorMessage(summary.error)}</Alert>}
        {!fixed && summary.data && (
          <SummaryView summary={summary.data} seeCosts={access.seeCosts} onAlert={showAlert} />
        )}

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <TextField
            label="Buscar"
            className="visually-hidden-label"
            type="search"
            placeholder={
              category === 'MEDICINE'
                ? 'Buscar por nombre o principio activo'
                : ASSET_TABS.has(category)
                  ? 'Buscar por nombre, uso, responsable o n.º de serie'
                  : 'Buscar por nombre o descripción'
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
          {category === 'MEDICINE' && (
            <SelectField
              label="Categoría"
              className="visually-hidden-label"
              value={productCategory}
              onChange={(e) => {
                setProductCategory(e.target.value as ProductCategory | '')
                setPage(1)
              }}
            >
              <option value="">Todas las categorías</option>
              {(Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[]).map((c) => (
                <option key={c} value={c}>
                  {PRODUCT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </SelectField>
          )}
          {category === 'VET_SUPPLY' && (
            <SelectField
              label="Tipo de insumo"
              className="visually-hidden-label"
              value={supplyType}
              onChange={(e) => {
                setSupplyType(e.target.value as VetSupplyType | '')
                setPage(1)
              }}
            >
              <option value="">Todos los tipos</option>
              {SUPPLY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SUPPLY_TYPE_LABELS[t]}
                </option>
              ))}
            </SelectField>
          )}
          {ASSET_TABS.has(category) && (
            <SelectField
              label="Estado de las unidades"
              className="visually-hidden-label"
              value={condition}
              onChange={(e) => {
                setCondition(e.target.value as AssetCondition | '')
                setPage(1)
              }}
            >
              <option value="">Cualquier estado</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </SelectField>
          )}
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
            <option value="REVIEW_DUE">Revisión pendiente</option>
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
                        <div className="inv-item">
                          {item.primaryPhoto ? (
                            <img className="inv-thumb" src={item.primaryPhoto.thumbnailUrl} alt="" loading="lazy" />
                          ) : (
                            isDurable(item) && (
                              <span className="inv-thumb inv-thumb--empty" title="Sin foto">
                                <Icon name="camera" size={16} />
                              </span>
                            )
                          )}
                          <div>
                            <Link
                              to={INVENTORY_ROUTES.detail(item.id)}
                              className="table__primary"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.name}
                            </Link>
                            {item.category === 'MEDICINE' && healthSummary(item) && (
                              <div className="small">{healthSummary(item)}</div>
                            )}
                            {item.description && <div className="muted small">{item.description}</div>}
                            {isDurable(item) && item.purpose && <div className="muted small">Uso: {item.purpose}</div>}
                          </div>
                        </div>
                      </td>
                      <td>
                        {CATEGORY_LABELS[item.category]}
                        {item.supplyType && <div className="muted small">{SUPPLY_TYPE_LABELS[item.supplyType]}</div>}
                      </td>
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
                        {isDurable(item) && conditionSummary(item) && (
                          <div className="muted small">{conditionSummary(item)}</div>
                        )}
                        {isDurable(item) && item.responsibles.length > 0 && (
                          <div className="muted small">A cargo de {item.responsibles.join(', ')}</div>
                        )}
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
  const reviewCount = summary.reviewDue.length
  const overdue = summary.reviewDue.filter((r) => r.overdue).length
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
      {(lowCount > 0 || expiringCount > 0 || expiredCount > 0 || reviewCount > 0) && (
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
          {reviewCount > 0 && (
            <Alert tone={overdue > 0 ? 'error' : 'warning'}>
              <div className="inv-alert">
                <span>
                  <strong>
                    {overdue > 0
                      ? `${overdue} herramienta(s) o equipo(s) con la revisión vencida`
                      : `${reviewCount} herramienta(s) o equipo(s) por revisar en los próximos ${summary.reviewSoonDays} días`}
                  </strong>
                  {overdue > 0 && overdue < reviewCount && ` y ${reviewCount - overdue} por revisar pronto`}:{' '}
                  {[...summary.reviewDue]
                    .sort((a, b) => a.nextReview.localeCompare(b.nextReview))
                    .slice(0, 3)
                    .map((r) => `${r.name} (${formatDate(r.nextReview)})`)
                    .join(', ')}
                  {reviewCount > 3 && '…'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => onAlert('REVIEW_DUE')}>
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
