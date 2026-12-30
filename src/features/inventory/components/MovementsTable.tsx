import { useState } from 'react'
import { Link } from 'react-router'
import { formatMoney, SALES_ROUTES } from '@/features/sales'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBs, formatDate } from '@/shared/lib/format'
import { Badge, ConfirmDialog, Icon, useToast } from '@/shared/ui'
import { useDeleteMovement } from '../hooks/useInventory'
import { formatPurchase, formatQuantity, useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'
import { CATEGORY_LABELS, MOVEMENT_LABELS, type InventoryHistoryType, type InventoryMovement } from '../types/inventory.types'

const TONES: Record<InventoryHistoryType, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  PURCHASE: 'success',
  CONSUMPTION: 'info',
  ADJUSTMENT_IN: 'success',
  ADJUSTMENT_OUT: 'warning',
  LOSS: 'danger',
  EXPIRED: 'danger',
  PRODUCTION: 'info',
  PRODUCED: 'success',
}

/** Historial de compras y movimientos. `showItem`: columna del artículo (historial general). */
export function MovementsTable({
  movements,
  showItem,
  flush,
}: {
  movements: InventoryMovement[]
  showItem?: boolean
  /** Dentro de una tarjeta: sin marco propio. */
  flush?: boolean
}) {
  const toast = useToast()
  const access = useInventoryAccess()
  const remove = useDeleteMovement()
  const [deleting, setDeleting] = useState<InventoryMovement | null>(null)
  const canRemove = (m: InventoryMovement) =>
    m.type !== 'PURCHASE' &&
    m.type !== 'PRODUCED' &&
    !m.penConsumptionId &&
    !m.productionId &&
    !m.healthRecordId &&
    (m.type === 'CONSUMPTION' ? access.move : access.adjust)
  const anyAction = movements.some(canRemove)
  const split = deleting?.operationId ? movements.filter((m) => m.operationId === deleting.operationId).length : 0
  const cols = 4 + (showItem ? 1 : 0) + (access.seeCosts ? 1 : 0) + (anyAction ? 1 : 0)

  return (
    <>
      <div className={flush ? 'table-wrap table-wrap--flush' : 'table-wrap'}>
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              {showItem && <th>Artículo</th>}
              <th>Movimiento</th>
              <th className="num">Cantidad</th>
              {access.seeCosts && <th className="num">Costo</th>}
              <th>Detalle</th>
              {anyAction && <th className="table__actions" aria-label="Acciones" />}
            </tr>
          </thead>
          <tbody>
            {movements.length === 0 && (
              <tr>
                <td colSpan={cols} className="table__empty">
                  <div className="empty">
                    <Icon name="move" size={28} />
                    No hay movimientos que coincidan.
                  </div>
                </td>
              </tr>
            )}
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="nowrap">{formatDate(m.date)}</td>
                {showItem && (
                  <td>
                    <Link to={INVENTORY_ROUTES.detail(m.item.id)} className="table__primary">
                      {m.item.name}
                    </Link>
                    <div className="muted small">{CATEGORY_LABELS[m.item.category]}</div>
                  </td>
                )}
                <td>
                  <Badge tone={TONES[m.type]}>{MOVEMENT_LABELS[m.type]}</Badge>
                  {(m.batch.batchNumber || m.batch.expiresOn) && (
                    <div className="muted small">
                      {m.batch.batchNumber && `Lote ${m.batch.batchNumber}`}
                      {m.batch.batchNumber && m.batch.expiresOn && ' · '}
                      {m.batch.expiresOn && `vence ${formatDate(m.batch.expiresOn)}`}
                    </div>
                  )}
                </td>
                <td className={`num nowrap ${m.direction === 'IN' ? 'inv-in' : 'inv-out'}`}>
                  {m.direction === 'IN' ? '+' : '−'}
                  {formatQuantity(m.quantity, m.item.unit)}
                  {m.purchaseUnit && m.purchaseQuantity !== null && m.purchaseUnit !== m.item.unit && (
                    <div className="muted small">{formatPurchase(m.purchaseQuantity, m.purchaseUnit, m.kgPerUnit)}</div>
                  )}
                </td>
                {access.seeCosts && (
                  <td className="num nowrap">
                    {m.totalCost !== undefined && formatBs(m.totalCost)}
                    {m.type === 'PURCHASE' && m.currency === 'USD' && m.totalPrice != null && (
                      <div className="muted small">
                        {formatMoney(m.totalPrice, 'USD')} a {String(m.exchangeRate).replace('.', ',')}
                      </div>
                    )}
                  </td>
                )}
                <td>
                  {[
                    m.reason,
                    m.penConsumptionId ? m.location && `Consumo por corral: ${m.location.name}` : m.location && `En ${m.location.name}`,
                    m.group && `Lote de manejo ${m.group.name}`,
                    m.type === 'PRODUCED' && 'Elaboración propia',
                    m.healthRecordId && 'Aplicación sanitaria (se anula borrando el registro sanitario)',
                    !m.salePayment && m.supplier && `Proveedor: ${m.supplier}`,
                    !m.salePayment && m.documentNumber && `Factura ${m.documentNumber}`,
                    m.hasProof && 'Con comprobante',
                  ]
                    .filter(Boolean)
                    .join(' · ') || (!m.salePayment && <span className="muted">—</span>)}
                  {m.salePayment && (
                    <div className="small">
                      Pago en especie de {m.salePayment.customer}:{' '}
                      <Link to={SALES_ROUTES.detail(m.salePayment.saleId)} title="Se anula anulando el pago">
                        venta N.º {m.salePayment.saleNumber}, recibo N.º {m.salePayment.receiptNumber}
                      </Link>
                    </div>
                  )}
                  {m.notes && <div className="muted small">{m.notes}</div>}
                  {m.createdBy && <div className="muted small">Por {m.createdBy.name}</div>}
                </td>
                {anyAction && (
                  <td className="table__actions">
                    {canRemove(m) && (
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        aria-label={`Anular ${MOVEMENT_LABELS[m.type].toLowerCase()} del ${formatDate(m.date)}`}
                        title="Anular"
                        onClick={() => {
                          remove.reset()
                          setDeleting(m)
                        }}
                      >
                        <Icon name="trash" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!deleting}
        title="Anular movimiento"
        message={
          deleting && (
            <>
              Se anulará el {MOVEMENT_LABELS[deleting.type].toLowerCase()} de{' '}
              <strong>{formatQuantity(deleting.quantity, deleting.item.unit)}</strong> de {deleting.item.name} del{' '}
              {formatDate(deleting.date)}.
              {split > 1 && ' Se repartió entre varios lotes: se anula la salida completa.'} El stock vuelve a como
              estaba.
            </>
          )
        }
        confirmLabel="Anular"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.show('Movimiento anulado')
              setDeleting(null)
            },
          })
        }
      />
    </>
  )
}
