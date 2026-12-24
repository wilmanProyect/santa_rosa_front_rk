import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { formatMoney, formatRate } from '@/features/sales'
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
import { ItemBadges } from '../components/ItemBadges'
import { ItemFormDialog } from '../components/ItemFormDialog'
import { MovementFormDialog, type MovementMode } from '../components/MovementFormDialog'
import { MovementsTable } from '../components/MovementsTable'
import {
  useDeleteBatch,
  useDeleteItem,
  useInventoryItem,
  useInventoryMovements,
  useSaveItem,
} from '../hooks/useInventory'
import { formatPurchase, formatQuantity, formatUnitCost, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import {
  BATCH_STATUS_LABELS,
  CATEGORY_LABELS,
  CONSUMABLE,
  UNIT_LABELS,
  UNIT_SINGULAR,
  type InventoryBatch,
  type InventoryBatchStatus,
  type InventoryItemDetail,
} from '../types/inventory.types'
import './inventory.css'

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
  | { kind: 'movement'; mode: MovementMode }

function ItemView({ item }: { item: InventoryItemDetail }) {
  const navigate = useNavigate()
  const toast = useToast()
  const access = useInventoryAccess()
  const save = useSaveItem()
  const removeItem = useDeleteItem()
  const removeBatch = useDeleteBatch()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [page, setPage] = useState(1)
  const history = useInventoryMovements({ itemId: item.id, page, limit: 20 })
  const consumable = CONSUMABLE.has(item.category)
  const hasStock = item.stock > 0
  const batchActions = access.purchase
  const cols = 4 + (access.seeCosts ? 2 : 0) + (batchActions ? 1 : 0)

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
        eyebrow={<BackLink to={INVENTORY_ROUTES.list}>Inventario</BackLink>}
        title={
          <span>
            {item.name}
            <span className="row" style={{ marginTop: 8, gap: 6 }}>
              <Badge tone="info">{CATEGORY_LABELS[item.category]}</Badge>
              <ItemBadges item={item} />
            </span>
          </span>
        }
        actions={
          <>
            {access.purchase && item.isActive && (
              <Button icon="plus" onClick={() => setDialog({ kind: 'batch', batch: null })}>
                Registrar compra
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
              {item.lastPurchase && <DataItem label="Última compra" value={formatDate(item.lastPurchase)} />}
              {item.veterinaryProduct && <DataItem label="Producto veterinario" value={item.veterinaryProduct.name} />}
              <DataItem label="Descripción" value={item.description} />
              <DataItem label="Última modificación" value={formatDateTime(item.updatedAt)} />
            </dl>
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <div>
              <h2>Compras ({item.batchList.length})</h2>
              <p>
                Cada compra es un lote con su costo: lo que sale de ella vale lo que costó.
                {consumable && ' Los consumos usan primero lo que vence antes.'}
              </p>
            </div>
          </header>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Compra</th>
                  <th>{consumable ? 'Lote y vencimiento' : 'N.º de serie'}</th>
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
                        Todavía no hay compras.{access.purchase && ' Registre la primera con «Registrar compra».'}
                      </div>
                    </td>
                  </tr>
                )}
                {item.batchList.map((b) => (
                  <tr key={b.id}>
                    <td className="nowrap">
                      {formatDate(b.receivedOn)}
                      {(b.supplier || b.documentNumber) && (
                        <div className="muted small">
                          {[b.supplier, b.documentNumber && `Fact. ${b.documentNumber}`].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {b.proof && <ProofButton batchId={b.id} fileName={b.proof.fileName} />}
                    </td>
                    <td>
                      {b.batchNumber ?? <span className="muted">—</span>}
                      {b.expiresOn && <div className="muted small">Vence {formatDate(b.expiresOn)}</div>}
                    </td>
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
                      <Badge tone={STATUS_TONES[b.status]}>{BATCH_STATUS_LABELS[b.status]}</Badge>
                    </td>
                    {batchActions && (
                      <td className="table__actions">
                        <span className="row">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Corregir la compra del ${formatDate(b.receivedOn)}`}
                            title="Corregir"
                            onClick={() => setDialog({ kind: 'batch', batch: b })}
                          >
                            <Icon name="edit" />
                          </button>
                          {b.movements === 0 && (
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
              navigate(INVENTORY_ROUTES.list)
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
