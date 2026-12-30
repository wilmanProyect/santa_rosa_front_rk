import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import {
  DOSAGE_FORM_LABELS,
  DOSE_UNIT_LABELS,
  PRODUCT_CATEGORY_LABELS,
  ROUTE_LABELS,
} from '@/features/health'
import { formatMoney, formatRate, SALES_ROUTES } from '@/features/sales'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate, formatDateTime } from '@/shared/lib/format'
import { openPdf } from '@/shared/lib/open-pdf'
import {
  Alert,
  BackLink,
  Badge,
  Button,
  ConfirmDialog,
  DataItem,
  Icon,
  PageHeader,
  Pagination,
  Spinner,
  useToast,
} from '@/shared/ui'
import { inventoryApi } from '../api/inventory.api'
import { BatchFormDialog } from '../components/BatchFormDialog'
import { CustodyFormDialog } from '../components/CustodyFormDialog'
import { ItemPhotos } from '../components/ItemPhotos'
import { ReviewFormDialog } from '../components/ReviewFormDialog'
import { ItemBadges } from '../components/ItemBadges'
import { ItemFormDialog } from '../components/ItemFormDialog'
import { MovementFormDialog, type MovementMode } from '../components/MovementFormDialog'
import { MovementsTable } from '../components/MovementsTable'
import {
  inventoryKeys,
  useDeleteBatch,
  useDeleteReview,
  useDeleteItem,
  useInventoryItem,
  useInventoryMovements,
  useSaveItem,
} from '../hooks/useInventory'
import { conditionSummary, formatPurchase, formatQuantity, formatUnitCost, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import {
  BATCH_STATUS_LABELS,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITION_TONES,
  SUPPLY_TYPE_HINTS,
  SUPPLY_TYPE_LABELS,
  UNIT_LABELS,
  UNIT_SINGULAR,
  type InventoryBatch,
  type InventoryBatchStatus,
  type InventoryReview,
  type ReviewStatus,
  type InventoryItemDetail,
  isConsumable,
  isDurable,
} from '../types/inventory.types'
import './inventory.css'

const REVIEW_TEXT: Record<ReviewStatus, string> = {
  OK: 'Revisar el',
  DUE_SOON: 'Revisar pronto:',
  OVERDUE: 'Revisión vencida el',
}
const REVIEW_CLASS: Record<ReviewStatus, string> = {
  OK: 'muted',
  DUE_SOON: 'text-warning',
  OVERDUE: 'text-danger',
}

const STATUS_TONES: Record<InventoryBatchStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  OK: 'success',
  EXPIRING: 'warning',
  EXPIRED: 'danger',
  EMPTY: 'neutral',
}

export function InventoryItemPage() {
  const { itemId } = useParams()
  const { data: item, isPending, isError, error } = useInventoryItem(itemId)
  if (isError) {
    return (
      <>
        <BackLink to={INVENTORY_ROUTES.list}>Inventario</BackLink>
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    )
  }
  if (isPending) return <Spinner />
  return <ItemView item={item} />
}

type DialogState =
  | { kind: 'edit' }
  | { kind: 'delete' }
  | { kind: 'batch'; batch: InventoryBatch | null }
  | { kind: 'deleteBatch'; batch: InventoryBatch }
  | { kind: 'custody'; batch: InventoryBatch }
  | { kind: 'review'; batch: InventoryBatch }
  | { kind: 'deleteReview'; review: InventoryReview }
  | { kind: 'movement'; mode: MovementMode }

function ItemView({ item }: { item: InventoryItemDetail }) {
  const navigate = useNavigate()
  const toast = useToast()
  const access = useInventoryAccess()
  const save = useSaveItem()
  const queryClient = useQueryClient()
  const removeReview = useDeleteReview()
  const removeItem = useDeleteItem()
  const removeBatch = useDeleteBatch()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [page, setPage] = useState(1)
  const history = useInventoryMovements({ itemId: item.id, page, limit: 20 })
  const consumable = isConsumable(item)
  /** Herramientas y equipos: cada ingreso lleva estado y responsable. */
  const durable = isDurable(item)
  const hasStock = item.stock > 0
  const custody = durable && access.adjust
  const batchActions = access.purchase
  // En herramientas y equipos el n.º de serie va bajo la fecha: deja lugar al estado.
  const cols = (durable ? 3 : 4) + (access.seeCosts ? 2 : 0) + (batchActions ? 1 : 0)
  const states = durable ? conditionSummary(item) : null
  /** Herramientas y equipos: sin foto no se registran ingresos. */
  const needsPhoto = durable && item.photos === 0

  function toggleActive() {
    save.mutate(
      { id: item.id, body: { isActive: !item.isActive } },
      {
        onSuccess: () => toast.show(item.isActive ? 'Artículo desactivado' : 'Artículo activado'),
        onError: (err) => toast.show(getErrorMessage(err), 'error'),
      },
    )
  }

  return (
    <div className="inventory">
      <PageHeader
        eyebrow={<BackLink to={INVENTORY_ROUTES.category(item.category)}>{CATEGORY_LABELS[item.category]}</BackLink>}
        title={
          <span>
            {item.name}
            <span className="row" style={{ marginTop: 8, gap: 6 }}>
              <Badge tone="info">{CATEGORY_LABELS[item.category]}</Badge>
              {item.supplyType && <Badge tone="info">{SUPPLY_TYPE_LABELS[item.supplyType]}</Badge>}
              {item.veterinaryProduct && (
                <Badge tone="info">{PRODUCT_CATEGORY_LABELS[item.veterinaryProduct.category]}</Badge>
              )}
              <ItemBadges item={item} />
            </span>
          </span>
        }
        actions={
          <>
            {access.purchase && item.isActive && (
              <Button
                icon="plus"
                disabled={needsPhoto}
                title={needsPhoto ? 'Primero suba una foto de la herramienta o equipo' : undefined}
                onClick={() => setDialog({ kind: 'batch', batch: null })}
              >
                {durable ? 'Registrar ingreso' : 'Registrar compra'}
              </Button>
            )}
            {access.move && consumable && hasStock && (
              <Button variant="secondary" icon="minus" onClick={() => setDialog({ kind: 'movement', mode: 'consumption' })}>
                Registrar consumo
              </Button>
            )}
            {access.adjust && item.batches > 0 && (
              <Button variant="secondary" icon="edit" onClick={() => setDialog({ kind: 'movement', mode: 'adjust' })}>
                Ajuste o baja
              </Button>
            )}
            {access.manage && (
              <>
                <Button variant="secondary" icon="edit" onClick={() => setDialog({ kind: 'edit' })}>
                  Editar
                </Button>
                <Button variant="secondary" icon="power" loading={save.isPending} onClick={toggleActive}>
                  {item.isActive ? 'Desactivar' : 'Activar'}
                </Button>
                {item.batches === 0 && (
                  <Button
                    variant="ghost"
                    icon="trash"
                    aria-label="Eliminar artículo"
                    title="Eliminar artículo"
                    onClick={() => {
                      removeItem.reset()
                      setDialog({ kind: 'delete' })
                    }}
                  />
                )}
              </>
            )}
          </>
        }
      />

      <div className="stack">
        {!item.isActive && (
          <Alert tone="info">
            Artículo desactivado: no admite compras nuevas, pero se puede usar o dar de baja lo que queda.
          </Alert>
        )}
        {needsPhoto && (
          <Alert tone="warning">
            Falta la foto de la herramienta o equipo: es obligatoria para registrar ingresos.
            {access.photos && ' Súbala en «Fotos», más abajo.'}
          </Alert>
        )}
        {item.overdueReviews > 0 && (
          <Alert tone="error">
            {item.overdueReviews === 1 ? 'Un ingreso tiene' : `${item.overdueReviews} ingresos tienen`} la revisión vencida
            (desde el {formatDate(item.nextReview!)}).{access.adjust && ' Regístrela con «Revisar» en la tabla de ingresos.'}
          </Alert>
        )}
        {item.expiredBatches > 0 && (
          <Alert tone="error">
            Hay {formatQuantity(item.expiredQuantity, item.unit)} vencidos que no se usan en consumos.
            {access.adjust && ' Regístrelos con «Ajuste o baja» → Vencido.'}
          </Alert>
        )}

        <section className="card">
          <header className="card__header">
            <h2>Datos</h2>
          </header>
          <div className="card__body">
            <dl className="data-list">
              <DataItem label="Stock" value={<strong>{formatQuantity(item.stock, item.unit)}</strong>} />
              <DataItem
                label="Stock mínimo"
                value={item.minStock === null ? 'Sin aviso' : formatQuantity(item.minStock, item.unit)}
              />
              {access.seeCosts && item.stockValue !== undefined && (
                <DataItem label="Valor del stock" value={formatBs(item.stockValue)} />
              )}
              {access.seeCosts && item.averageCost != null && (
                <DataItem label="Costo promedio" value={`${formatUnitCost(item.averageCost)} por ${UNIT_SINGULAR[item.unit]}`} />
              )}
              <DataItem label="Unidad" value={UNIT_LABELS[item.unit]} />
              {item.nextExpiry && <DataItem label="Próximo vencimiento" value={formatDate(item.nextExpiry)} />}
              {item.lastPurchase && (
                <DataItem label={durable ? 'Último ingreso' : 'Última compra'} value={formatDate(item.lastPurchase)} />
              )}
              {item.supplyType && (
                <DataItem
                  label="Tipo de insumo"
                  value={
                    <>
                      {SUPPLY_TYPE_LABELS[item.supplyType]}
                      <div className="muted small">{SUPPLY_TYPE_HINTS[item.supplyType]}</div>
                    </>
                  }
                />
              )}
              <DataItem
                label={item.category === 'MEDICINE' ? 'Observaciones' : durable ? 'Marca y modelo' : 'Descripción'}
                value={item.description}
              />
              {durable && <DataItem label="Uso / para qué se utiliza" value={item.purpose} />}
              {durable && <DataItem label="Unidades por estado" value={states ?? (hasStock ? null : 'Sin unidades')} />}
              {durable && (
                <DataItem label="Responsables" value={item.responsibles.length ? item.responsibles.join(', ') : null} />
              )}
              {durable && (
                <DataItem
                  label="Revisión del estado"
                  value={
                    item.reviewIntervalMonths === null ? (
                      'Sin revisión periódica'
                    ) : (
                      <>
                        Cada {item.reviewIntervalMonths} {item.reviewIntervalMonths === 1 ? 'mes' : 'meses'}
                        {item.nextReview && <div className="muted small">Próxima: {formatDate(item.nextReview)}</div>}
                      </>
                    )
                  }
                />
              )}
              <DataItem label="Última modificación" value={formatDateTime(item.updatedAt)} />
            </dl>
          </div>
        </section>

        {item.category === 'MEDICINE' && !item.veterinaryProduct && (
          <Alert tone="info">
            Faltan los datos del medicamento (categoría, tipo, principio activo, retiro).
            {access.manage && ' Complételos con «Editar».'}
          </Alert>
        )}
        {item.veterinaryProduct && <MedicineCard medicine={item.veterinaryProduct} />}

        <ItemPhotos
          item={item}
          canEdit={access.photos}
          onExpired={() => void queryClient.invalidateQueries({ queryKey: inventoryKeys.item(item.id) })}
        />

        <section className="card">
          <header className="card__header">
            <div>
              <h2>
                {durable ? 'Ingresos' : 'Compras'} ({item.batchList.length})
              </h2>
              <p>
                {durable
                  ? 'Cada ingreso con su fecha, costo, n.º de serie, estado y responsable. Lo que se rompe o se pierde se da de baja.'
                  : 'Cada compra es un lote con su costo: lo que sale de ella vale lo que costó.'}
                {consumable && ' Los consumos usan primero lo que vence antes.'}
              </p>
            </div>
          </header>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>{durable ? 'Ingreso y n.º de serie' : 'Compra'}</th>
                  {!durable && <th>Lote y vencimiento</th>}
                  <th className="num">Saldo / comprado</th>
                  {access.seeCosts && <th className="num">Costo</th>}
                  {access.seeCosts && <th className="num">Valor</th>}
                  <th>Estado</th>
                  {batchActions && <th className="table__actions" aria-label="Acciones" />}
                </tr>
              </thead>
              <tbody>
                {item.batchList.length === 0 && (
                  <tr>
                    <td colSpan={cols} className="table__empty">
                      <div className="empty">
                        <Icon name="cart" size={28} />
                        {durable
                          ? `Todavía no hay ingresos.${access.purchase ? ' Registre el primero con «Registrar ingreso».' : ''}`
                          : `Todavía no hay compras.${access.purchase ? ' Registre la primera con «Registrar compra».' : ''}`}
                      </div>
                    </td>
                  </tr>
                )}
                {item.batchList.map((b) => (
                  <tr key={b.id}>
                    <td className="nowrap">
                      {formatDate(b.receivedOn)}
                      {durable && b.batchNumber && <div className="small">Serie {b.batchNumber}</div>}
                      {b.productionId && (
                        <div className="small">
                          <Link to={INVENTORY_ROUTES.production} title="Se anula desde Elaboración">
                            Elaboración propia
                          </Link>
                        </div>
                      )}
                      {b.salePayment && (
                        <div className="small">
                          <Link to={SALES_ROUTES.detail(b.salePayment.saleId)} title="Se anula anulando el pago">
                            Pago de la venta N.º {b.salePayment.saleNumber}
                          </Link>
                          <div className="muted">{b.salePayment.customer}</div>
                        </div>
                      )}
                      {!b.salePayment && (b.supplier || b.documentNumber) && (
                        <div className="muted small">
                          {[b.supplier, b.documentNumber && `Fact. ${b.documentNumber}`].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {b.proof && <ProofButton batchId={b.id} fileName={b.proof.fileName} />}
                    </td>
                    {!durable && (
                      <td>
                        {b.batchNumber ?? <span className="muted">—</span>}
                        {b.expiresOn && <div className="muted small">Vence {formatDate(b.expiresOn)}</div>}
                      </td>
                    )}
                    <td className="num nowrap">
                      <strong>{formatQuantity(b.remaining, item.unit)}</strong>
                      <div className="muted small">de {formatQuantity(b.quantity, item.unit)}</div>
                      {b.purchaseUnit !== item.unit && (
                        <div className="muted small">{formatPurchase(b.purchaseQuantity, b.purchaseUnit, b.kgPerUnit)}</div>
                      )}
                    </td>
                    {access.seeCosts && (
                      <td className="num nowrap">
                        {b.totalPrice !== undefined && b.currency && formatMoney(b.totalPrice, b.currency)}
                        {b.currency === 'USD' && b.exchangeRate && b.totalCost !== undefined && (
                          <div className="muted small">
                            {formatBs(b.totalCost)} a {formatRate(b.exchangeRate)}
                          </div>
                        )}
                        {b.unitCost !== undefined && (
                          <div className="muted small">
                            {formatUnitCost(b.unitCost)} por {UNIT_SINGULAR[item.unit]}
                          </div>
                        )}
                      </td>
                    )}
                    {access.seeCosts && <td className="num nowrap">{b.value !== undefined && formatBs(b.value)}</td>}
                    <td>
                      {durable && b.condition && b.remaining > 0 ? (
                        <>
                          <Badge tone={CONDITION_TONES[b.condition]}>{CONDITION_LABELS[b.condition]}</Badge>
                          <div className="muted small">{b.responsible ?? 'Sin responsable'}</div>
                          {b.nextReviewOn && b.reviewStatus && (
                            <div className={`small ${REVIEW_CLASS[b.reviewStatus]}`}>
                              {REVIEW_TEXT[b.reviewStatus]} {formatDate(b.nextReviewOn)}
                            </div>
                          )}
                          {custody && (
                            <span className="row" style={{ gap: 0 }}>
                              <Button
                                size="sm"
                                variant="ghost"
                                icon="check"
                                title="Registrar revisión"
                                aria-label={`Revisar el ingreso del ${formatDate(b.receivedOn)}`}
                                onClick={() => setDialog({ kind: 'review', batch: b })}
                              >
                                Revisar
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                icon="user"
                                title="Estado y responsable"
                                aria-label={`Cambiar estado y responsable del ingreso del ${formatDate(b.receivedOn)}`}
                                onClick={() => setDialog({ kind: 'custody', batch: b })}
                              >
                                Cambiar
                              </Button>
                            </span>
                          )}
                        </>
                      ) : (
                        <Badge tone={STATUS_TONES[b.status]}>
                          {durable && b.status === 'EMPTY' ? 'Dado de baja' : BATCH_STATUS_LABELS[b.status]}
                        </Badge>
                      )}
                    </td>
                    {batchActions && (
                      <td className="table__actions">
                        <span className="row">
                          {access.purchase && !b.productionId && !b.salePayment && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Corregir la compra del ${formatDate(b.receivedOn)}`}
                              title="Corregir"
                              onClick={() => setDialog({ kind: 'batch', batch: b })}
                            >
                              <Icon name="edit" />
                            </button>
                          )}
                          {access.purchase && b.movements === 0 && !b.productionId && !b.salePayment && (
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              aria-label={`Eliminar la compra del ${formatDate(b.receivedOn)}`}
                              title="Eliminar"
                              onClick={() => {
                                removeBatch.reset()
                                setDialog({ kind: 'deleteBatch', batch: b })
                              }}
                            >
                              <Icon name="trash" />
                            </button>
                          )}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {durable && (
          <section className="card">
            <header className="card__header">
              <div>
                <h2>Revisiones ({item.reviewList.length})</h2>
                <p>
                  {item.reviewIntervalMonths
                    ? `Cada ingreso se revisa cada ${item.reviewIntervalMonths} ${item.reviewIntervalMonths === 1 ? 'mes' : 'meses'}: la revisión actualiza su estado.`
                    : 'Sin revisión periódica; igual se pueden registrar revisiones.'}
                </p>
              </div>
            </header>
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Ingreso</th>
                    <th>Estado</th>
                    <th>Observaciones</th>
                    <th>Foto</th>
                    {access.adjust && <th className="table__actions" aria-label="Acciones" />}
                  </tr>
                </thead>
                <tbody>
                  {item.reviewList.length === 0 && (
                    <tr>
                      <td colSpan={access.adjust ? 6 : 5} className="table__empty">
                        <div className="empty">
                          <Icon name="check" size={28} />
                          Todavía no hay revisiones.{access.adjust && ' Regístrelas con «Revisar» en la tabla de ingresos.'}
                        </div>
                      </td>
                    </tr>
                  )}
                  {item.reviewList.map((r) => (
                    <tr key={r.id}>
                      <td className="nowrap">
                        {formatDate(r.reviewedOn)}
                        {r.createdBy && <div className="muted small">{r.createdBy.name}</div>}
                      </td>
                      <td className="nowrap">{r.batchNumber ? `Serie ${r.batchNumber}` : <span className="muted">—</span>}</td>
                      <td>
                        <Badge tone={CONDITION_TONES[r.condition]}>{CONDITION_LABELS[r.condition]}</Badge>
                        <div className="muted small">{r.responsible ?? 'Sin responsable'}</div>
                      </td>
                      <td>{r.notes ?? <span className="muted">—</span>}</td>
                      <td>
                        {r.photo ? (
                          <a href={r.photo.url} target="_blank" rel="noreferrer" title="Ver foto">
                            <img
                              src={r.photo.thumbnailUrl}
                              alt={`Foto de la revisión del ${formatDate(r.reviewedOn)}`}
                              width={56}
                              height={42}
                              style={{ objectFit: 'cover', borderRadius: 6, display: 'block' }}
                            />
                          </a>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      {access.adjust && (
                        <td className="table__actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            aria-label={`Anular la revisión del ${formatDate(r.reviewedOn)}`}
                            title="Anular"
                            onClick={() => {
                              removeReview.reset()
                              setDialog({ kind: 'deleteReview', review: r })
                            }}
                          >
                            <Icon name="trash" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="card">
          <header className="card__header">
            <div>
              <h2>Historial</h2>
              <p>Compras, consumos, ajustes y bajas, del más reciente al más antiguo.</p>
            </div>
          </header>
          {history.isPending && <Spinner />}
          {history.isError && <Alert tone="error">{getErrorMessage(history.error)}</Alert>}
          {history.data && (
            <>
              <MovementsTable movements={history.data.items} flush />
              {history.data.total > history.data.limit && (
                <div className="card__body">
                  <Pagination
                    page={history.data.page}
                    limit={history.data.limit}
                    total={history.data.total}
                    noun="movimiento(s)"
                    onChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <ItemFormDialog open={dialog?.kind === 'edit'} item={item} onClose={() => setDialog(null)} />
      {dialog?.kind === 'batch' && (
        <BatchFormDialog open item={item} batch={dialog.batch} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'review' && (
        <ReviewFormDialog open item={item} batch={dialog.batch} onClose={() => setDialog(null)} />
      )}
      <ConfirmDialog
        open={dialog?.kind === 'deleteReview'}
        title="Anular revisión"
        message={
          dialog?.kind === 'deleteReview' && (
            <>
              Se anulará la revisión del <strong>{formatDate(dialog.review.reviewedOn)}</strong>. Úselo solo si se
              registró por error: el estado actual del ingreso no cambia (corríjalo con «Cambiar» si hace falta).
            </>
          )
        }
        confirmLabel="Anular"
        loading={removeReview.isPending}
        error={removeReview.isError ? getErrorMessage(removeReview.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          dialog?.kind === 'deleteReview' &&
          removeReview.mutate(dialog.review.id, {
            onSuccess: () => {
              toast.show('Revisión anulada')
              setDialog(null)
            },
          })
        }
      />
      {dialog?.kind === 'custody' && (
        <CustodyFormDialog open item={item} batch={dialog.batch} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'movement' && (
        <MovementFormDialog open mode={dialog.mode} item={item} onClose={() => setDialog(null)} />
      )}

      <ConfirmDialog
        open={dialog?.kind === 'deleteBatch'}
        title="Eliminar compra"
        message={
          dialog?.kind === 'deleteBatch' && (
            <>
              Se eliminará la compra del <strong>{formatDate(dialog.batch.receivedOn)}</strong> (
              {formatQuantity(dialog.batch.quantity, item.unit)}). Úselo solo si se registró por error.
            </>
          )
        }
        confirmLabel="Eliminar"
        loading={removeBatch.isPending}
        error={removeBatch.isError ? getErrorMessage(removeBatch.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          dialog?.kind === 'deleteBatch' &&
          removeBatch.mutate(dialog.batch.id, {
            onSuccess: () => {
              toast.show('Compra eliminada')
              setDialog(null)
            },
          })
        }
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Eliminar artículo"
        message={
          <>
            Se eliminará <strong>{item.name}</strong>. Solo se puede porque no tiene compras; si ya se usó, desactívelo.
          </>
        }
        confirmLabel="Eliminar"
        loading={removeItem.isPending}
        error={removeItem.isError ? getErrorMessage(removeItem.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          removeItem.mutate(item.id, {
            onSuccess: () => {
              toast.show('Artículo eliminado')
              navigate(INVENTORY_ROUTES.category(item.category))
            },
          })
        }
      />
    </div>
  )
}

/** Abre el comprobante o recibo de una compra (PDF o imagen). */
function ProofButton({ batchId, fileName }: { batchId: string; fileName: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  async function open() {
    setBusy(true)
    try {
      await openPdf(() => inventoryApi.proof(batchId), fileName)
    } catch (err) {
      toast.show(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant="ghost" icon="file" loading={busy} onClick={() => void open()} title={fileName}>
      Comprobante
    </Button>
  )
}

/** Datos del medicamento: su producto del catálogo veterinario. */
function MedicineCard({ medicine: m }: { medicine: NonNullable<InventoryItemDetail['veterinaryProduct']> }) {
  const species = [m.forSheep && 'Ovinos', m.forGoats && 'Caprinos'].filter(Boolean).join(' y ')
  const days = (n: number) => (n === 0 ? 'Sin retiro' : `${n} ${n === 1 ? 'día' : 'días'}`)
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Medicamento</h2>
          <p className="muted small">Datos del catálogo de Sanidad: se usan también al registrar aplicaciones.</p>
        </div>
      </header>
      <div className="card__body">
        <dl className="data-list">
          <DataItem label="Categoría" value={PRODUCT_CATEGORY_LABELS[m.category]} />
          <DataItem label="Tipo de medicamento" value={m.dosageForm && DOSAGE_FORM_LABELS[m.dosageForm]} />
          <DataItem label="Principio activo" value={m.activeIngredient} />
          <DataItem label="Concentración" value={m.concentration} />
          <DataItem label="Laboratorio" value={m.manufacturer} />
          <DataItem label="Presentación" value={m.presentation} />
          <DataItem label="Vía habitual" value={m.defaultRoute && ROUTE_LABELS[m.defaultRoute]} />
          <DataItem label="Unidad de dosis" value={m.doseUnit && DOSE_UNIT_LABELS[m.doseUnit]} />
          <DataItem label="Dosis" value={m.dosageInstructions} />
          <DataItem label="Especies" value={species} />
          <DataItem label="Retiro de carne" value={days(m.meatWithdrawalDays)} />
          <DataItem label="Retiro de leche" value={m.milkWithdrawalDays === null ? null : days(m.milkWithdrawalDays)} />
          <DataItem label="Receta veterinaria" value={m.requiresPrescription ? 'Requiere' : 'No requiere'} />
          <DataItem label="Refrigeración" value={m.requiresRefrigeration ? 'Requiere' : 'No requiere'} />
          {!m.isActive && <DataItem label="Catálogo" value="Producto desactivado en Sanidad" />}
        </dl>
      </div>
    </section>
  )
}
