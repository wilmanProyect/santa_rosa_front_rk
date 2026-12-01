import { useState } from 'react'
import { Link } from 'react-router'
import { ANIMALS_ROUTES, animalLabel, useAnimal } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { formatDate, todayIso } from '@/shared/lib/format'
import { Alert, Badge, ConfirmDialog, Icon, Pagination, SelectField, Spinner, useToast } from '@/shared/ui'
import { useDeleteHealthRecord, useHealthRecords, useProducts } from '../hooks/useHealth'
import {
  DOSE_UNIT_LABELS,
  HEALTH_CATEGORY_LABELS,
  HEALTH_EVENT_LABELS,
  ROUTE_LABELS,
  type HealthCategory,
  type HealthEventType,
  type HealthRecord,
} from '../types/health.types'
import { HealthRecordDialog, type HealthAnimalContext } from './HealthRecordDialog'
import '../pages/health.css'

const PAGE_SIZE = 20

interface HealthRecordsTableProps {
  /** Historial de un animal: oculta la columna y el filtro de animal. */
  animal?: HealthAnimalContext
}

/** Eventos sanitarios y de manejo, del más reciente al más antiguo, con filtros. */
export function HealthRecordsTable({ animal }: HealthRecordsTableProps) {
  const { can } = useAuth()
  const toast = useToast()
  const [scope, setScope] = useState<'' | 'general'>('')
  const [category, setCategory] = useState<HealthCategory | ''>('')
  const [type, setType] = useState<HealthEventType | ''>('')
  const [productId, setProductId] = useState('')
  const [condition, setCondition] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debouncedCondition = useDebouncedValue(condition, 300)
  const [editing, setEditing] = useState<HealthRecord | null>(null)
  /** Evento abierto ("Ver evento"): sus aplicaciones una por una, para corregirlas. */
  const [eventId, setEventId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<HealthRecord | null>(null)

  const { data: products } = useProducts()
  const remove = useDeleteHealthRecord()
  const { data, isPending, isError, error, isFetching } = useHealthRecords(
    eventId
      ? { eventId, animalId: animal?.id, page, limit: PAGE_SIZE }
      : {
          animalId: animal?.id,
          general: !animal && scope === 'general' ? true : undefined,
          category: category || undefined,
          type: type || undefined,
          productId: productId || undefined,
          targetCondition: debouncedCondition || undefined,
          from: from || undefined,
          to: to || undefined,
          page,
          limit: PAGE_SIZE,
        },
  )
  const canWrite = can(PERMISSIONS.HEALTH_WRITE)
  const today = todayIso()

  /** Envuelve un setter para volver a la página 1 al cambiar un filtro. */
  const filter =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  const types = (Object.keys(HEALTH_EVENT_LABELS) as HealthEventType[]).filter(
    (t) => !animal || t !== 'CORRAL_CLEANING',
  )

  function openEvent(id: string) {
    setEventId(id)
    setPage(1)
  }

  function closeEvent() {
    setEventId(null)
    setPage(1)
  }

  // Las aplicaciones de un mismo evento (y animal) se muestran como una sola fila.
  const groups = eventId ? (data?.items ?? []).map((r) => [r]) : groupByEvent(data?.items ?? [])

  return (
    <>
      {eventId ? (
        <Alert tone="info">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 10 }}>
            <span>Aplicaciones del evento, una por una: se corrigen o eliminan por separado.</span>
            <button type="button" className="link-button" onClick={closeEvent}>
              Volver al historial
            </button>
          </div>
        </Alert>
      ) : (
      <div className="toolbar">
        {!animal && (
          <SelectField
            label="Alcance"
            className="visually-hidden-label"
            value={scope}
            onChange={(e) => filter(setScope)(e.target.value as typeof scope)}
          >
            <option value="">Todos los eventos</option>
            <option value="general">Solo generales (sin animal)</option>
          </SelectField>
        )}
        <SelectField
          label="Categoría"
          className="visually-hidden-label"
          value={category}
          onChange={(e) => {
            filter(setCategory)(e.target.value as HealthCategory | '')
            setType('')
          }}
        >
          <option value="">Todas las categorías</option>
          {(Object.keys(HEALTH_CATEGORY_LABELS) as HealthCategory[])
            .filter((c) => !animal || c !== 'FACILITY')
            .map((c) => (
              <option key={c} value={c}>
                {HEALTH_CATEGORY_LABELS[c]}
              </option>
            ))}
        </SelectField>
        <SelectField
          label="Tipo"
          className="visually-hidden-label"
          value={type}
          onChange={(e) => filter(setType)(e.target.value as HealthEventType | '')}
        >
          <option value="">Todos los tipos</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {HEALTH_EVENT_LABELS[t]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Producto"
          className="visually-hidden-label"
          value={productId}
          onChange={(e) => filter(setProductId)(e.target.value)}
        >
          <option value="">Todos los productos</option>
          {products?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <div className="input-icon">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Enfermedad u objetivo"
            aria-label="Filtrar por enfermedad u objetivo"
            value={condition}
            onChange={(e) => filter(setCondition)(e.target.value)}
          />
        </div>
        <div className="toolbar__range">
          <label>
            <span>Desde</span>
            <input
              className="input"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => filter(setFrom)(e.target.value)}
            />
          </label>
          <label>
            <span>Hasta</span>
            <input
              className="input"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => filter(setTo)(e.target.value)}
            />
          </label>
        </div>
      </div>
      )}

      {isPending && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}

      {data && (
        <>
          <div className="table-wrap" aria-busy={isFetching}>
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Evento</th>
                  {!animal && <th>Animal / lugar</th>}
                  <th>Producto y dosis</th>
                  <th>Retiro de carne</th>
                  <th>Próxima dosis</th>
                  {canWrite && (
                    <th className="table__actions">
                      <span className="visually-hidden">Acciones</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="table__empty">
                      <div className="empty">
                        <Icon name="shield" size={28} />
                        No hay eventos sanitarios que coincidan con los filtros.
                      </div>
                    </td>
                  </tr>
                )}
                {groups.map((group) => {
                  if (group.length > 1) {
                    return (
                      <EventGroupRow
                        key={`event-${group[0].eventId}-${group[0].animalId ?? 'general'}`}
                        group={group}
                        showAnimal={!animal}
                        canWrite={canWrite}
                        today={today}
                        onOpen={() => openEvent(group[0].eventId!)}
                      />
                    )
                  }
                  const r = group[0]
                  const inWithdrawal = r.meatWithdrawalEndsOn !== null && r.meatWithdrawalEndsOn > today
                  return (
                    <tr key={r.id}>
                      <td className="nowrap">
                        {formatDate(r.appliedAt)}
                        {r.isDateEstimated && <div className="muted small">aproximada</div>}
                      </td>
                      <td>
                        <strong>{HEALTH_EVENT_LABELS[r.type]}</strong>
                        <div className="muted small">
                          {[r.targetCondition, r.appliedBy].filter(Boolean).join(' · ') ||
                            HEALTH_CATEGORY_LABELS[r.category]}
                        </div>
                        {r.eventId && !eventId && (
                          <button type="button" className="link-button small" onClick={() => openEvent(r.eventId!)}>
                            Ver evento completo
                          </button>
                        )}
                      </td>
                      {!animal && (
                        <td>
                          {r.animalId ? <AnimalRef id={r.animalId} /> : <Badge tone="neutral">General</Badge>}
                          {r.location && <div className="muted small">{r.location}</div>}
                        </td>
                      )}
                      <td className="small">
                        {r.product?.name ?? <span className="muted">—</span>}
                        {(r.doseQuantity != null || r.route) && (
                          <div className="muted">
                            {r.doseQuantity != null &&
                              `${r.doseQuantity.toLocaleString('es-BO')} ${r.doseUnit ? DOSE_UNIT_LABELS[r.doseUnit] : ''}`}
                            {r.doseQuantity != null && r.route && ' · '}
                            {r.route && ROUTE_LABELS[r.route]}
                          </div>
                        )}
                        {r.productBatch && <div className="muted">Lote {r.productBatch}</div>}
                      </td>
                      <td className="nowrap">
                        {r.meatWithdrawalEndsOn ? (
                          <Badge tone={inWithdrawal ? 'danger' : 'neutral'}>
                            {inWithdrawal ? 'Hasta' : 'Cumplido'} {formatDate(r.meatWithdrawalEndsOn)}
                          </Badge>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="nowrap">{r.nextDoseAt ? formatDate(r.nextDoseAt) : '—'}</td>
                      {canWrite && (
                        <td className="table__actions">
                          <div className="row">
                            <button
                              type="button"
                              className="icon-btn"
                              title="Corregir"
                              aria-label={`Corregir ${HEALTH_EVENT_LABELS[r.type]} del ${formatDate(r.appliedAt)}`}
                              onClick={() => setEditing(r)}
                            >
                              <Icon name="edit" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              title="Eliminar"
                              aria-label={`Eliminar ${HEALTH_EVENT_LABELS[r.type]} del ${formatDate(r.appliedAt)}`}
                              onClick={() => {
                                remove.reset()
                                setDeleting(r)
                              }}
                            >
                              <Icon name="trash" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} limit={data.limit} total={data.total} noun="evento(s)" onChange={setPage} />
        </>
      )}

      <HealthRecordDialog open={editing !== null} record={editing} animal={animal} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar evento"
        message={
          deleting && (
            <>
              ¿Eliminar {HEALTH_EVENT_LABELS[deleting.type].toLowerCase()} del {formatDate(deleting.appliedAt)}?
              {deleting.meatWithdrawalEndsOn && ' Su período de retiro dejará de contar.'}
            </>
          )
        }
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(
            { id: deleting.id, animalId: deleting.animalId },
            {
              onSuccess: () => {
                toast.show('Evento eliminado')
                setDeleting(null)
              },
            },
          )
        }
      />
    </>
  )
}

/**
 * Agrupa las aplicaciones de un mismo evento y animal (mismo `eventId`), en el orden en
 * que aparece la primera. Los registros sueltos quedan solos.
 */
function groupByEvent(items: HealthRecord[]): HealthRecord[][] {
  const groups = new Map<string, HealthRecord[]>()
  for (const r of items) {
    const key = r.eventId ? `${r.eventId}:${r.animalId ?? ''}` : `record:${r.id}`
    const group = groups.get(key)
    if (group) group.push(r)
    else groups.set(key, [r])
  }
  return [...groups.values()]
}

/** Dosis y vía de una aplicación: "2 ml · Subcutánea". */
function doseText(r: HealthRecord): string {
  return [
    r.doseQuantity != null ? `${r.doseQuantity.toLocaleString('es-BO')} ${r.doseUnit ? DOSE_UNIT_LABELS[r.doseUnit] : ''}`.trim() : null,
    r.route ? ROUTE_LABELS[r.route] : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Un evento con varias aplicaciones, en una sola fila ("Desparasitación + Vitaminas"). */
function EventGroupRow({
  group,
  showAnimal,
  canWrite,
  today,
  onOpen,
}: {
  group: HealthRecord[]
  showAnimal: boolean
  canWrite: boolean
  today: string
  onOpen(): void
}) {
  const first = group[0]
  const types = [...new Set(group.map((r) => r.type))].map((t) => HEALTH_EVENT_LABELS[t]).join(' + ')
  // El retiro del evento es el más largo de sus productos; la próxima dosis, la más cercana.
  const withdrawal = group.map((r) => r.meatWithdrawalEndsOn).filter((d): d is string => !!d).sort().pop() ?? null
  const nextDose = group.map((r) => r.nextDoseAt).filter((d): d is string => !!d).sort()[0] ?? null
  const inWithdrawal = withdrawal !== null && withdrawal > today

  return (
    <tr>
      <td className="nowrap">
        {formatDate(first.appliedAt)}
        {first.isDateEstimated && <div className="muted small">aproximada</div>}
      </td>
      <td>
        <strong>{types}</strong>
        <div className="muted small">
          {[first.appliedBy, `${group.length} aplicaciones`].filter(Boolean).join(' · ')}
        </div>
        <button type="button" className="link-button small" onClick={onOpen}>
          Ver evento completo
        </button>
      </td>
      {showAnimal && (
        <td>
          {first.animalId ? <AnimalRef id={first.animalId} /> : <Badge tone="neutral">General</Badge>}
          {first.location && <div className="muted small">{first.location}</div>}
        </td>
      )}
      <td className="small">
        <ul className="health-applications">
          {group.map((r) => (
            <li key={r.id}>
              <span className="muted">{HEALTH_EVENT_LABELS[r.type]}:</span> {r.product?.name ?? 'sin producto'}
              {doseText(r) && <span className="muted"> · {doseText(r)}</span>}
            </li>
          ))}
        </ul>
      </td>
      <td className="nowrap">
        {withdrawal ? (
          <Badge tone={inWithdrawal ? 'danger' : 'neutral'}>
            {inWithdrawal ? 'Hasta' : 'Cumplido'} {formatDate(withdrawal)}
          </Badge>
        ) : (
          <span className="muted">—</span>
        )}
      </td>
      <td className="nowrap">{nextDose ? formatDate(nextDose) : '—'}</td>
      {canWrite && (
        <td className="table__actions">
          <button type="button" className="icon-btn" title="Corregir sus aplicaciones" aria-label={`Corregir el evento ${types} del ${formatDate(first.appliedAt)}`} onClick={onOpen}>
            <Icon name="edit" />
          </button>
        </td>
      )}
    </tr>
  )
}

/** Nombre del animal de un evento (la respuesta solo trae su id; la ficha queda en caché). */
function AnimalRef({ id }: { id: string }) {
  const { data } = useAnimal(id)
  return (
    <Link to={ANIMALS_ROUTES.detail(id)} className="table__primary">
      {data ? animalLabel(data) : 'Ver animal'}
    </Link>
  )
}
