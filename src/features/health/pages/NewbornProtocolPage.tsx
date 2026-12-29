import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ANIMALS_ROUTES, SPECIES_LABELS, animalLabel, type Species } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatAge, formatDate, todayIso } from '@/shared/lib/format'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  PageHeader,
  SelectField,
  Spinner,
  Tabs,
  TextField,
  useToast,
} from '@/shared/ui'
import { ProtocolApplyDialog, type ProtocolApplyAnimal } from '../components/ProtocolApplyDialog'
import { ProtocolStepDialog } from '../components/ProtocolStepDialog'
import {
  useDeleteProtocolStep,
  useNewbornProtocol,
  usePendingProtocol,
  useSaveProtocolStep,
  useSetTrackingFrom,
} from '../hooks/useNewbornProtocol'
import { DOSE_UNIT_LABELS, HEALTH_EVENT_LABELS } from '../types/health.types'
import {
  PROTOCOL_STATUS_LABELS,
  PROTOCOL_STATUS_TONES,
  type PendingRow,
  type PendingStatusFilter,
  type ProtocolStep,
} from '../types/newborn-protocol.types'
import './health.css'

type Tab = 'pending' | 'protocol'
const STATUS_FILTERS: { value: PendingStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Atrasados, de hoy y próximos' },
  { value: 'OVERDUE', label: 'Atrasados' },
  { value: 'TODAY', label: 'De hoy' },
  { value: 'UPCOMING', label: 'Próximos' },
]

const doseText = (n: number) => String(n).replace('.', ',')
const rowKey = (r: PendingRow) => `${r.animal.id}:${r.step.id}`

/** Protocolo sanitario de recién nacidos: lo que toca a cada cría por su edad y la configuración del protocolo. */
export function NewbornProtocolPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'protocolo' ? 'protocol' : 'pending'
  const protocol = useNewbornProtocol()

  return (
    <>
      <PageHeader
        eyebrow="Sanidad"
        title="Protocolo de crías"
        description="Manejo sanitario de cada recién nacido según sus días de vida. Lo aplicado queda en el registro sanitario de la cría y la dosis sale del inventario."
      />
      <Tabs<Tab>
        label="Secciones del protocolo"
        value={tab}
        onChange={(t) =>
          setParams(
            (p) => {
              if (t === 'protocol') p.set('tab', 'protocolo')
              else p.delete('tab')
              return p
            },
            { replace: true },
          )
        }
        tabs={[
          { id: 'pending', label: 'Pendientes', icon: 'baby' },
          { id: 'protocol', label: 'Protocolo', icon: 'syringe' },
        ]}
      />
      {protocol.isPending && <Spinner />}
      {protocol.isError && <Alert tone="error">{getErrorMessage(protocol.error)}</Alert>}
      {protocol.data &&
        (tab === 'pending' ? (
          <PendingTab steps={protocol.data.steps} initialStatus={(params.get('estado') as PendingStatusFilter) ?? 'ALL'} />
        ) : (
          <ProtocolTab steps={protocol.data.steps} trackingFrom={protocol.data.trackingFrom} />
        ))}
    </>
  )
}

// ---------- Pendientes ----------

function PendingTab({ steps, initialStatus }: { steps: ProtocolStep[]; initialStatus: PendingStatusFilter }) {
  const { can } = useAuth()
  const canWrite = can(PERMISSIONS.HEALTH_WRITE)
  const [status, setStatus] = useState<PendingStatusFilter>(
    STATUS_FILTERS.some((s) => s.value === initialStatus) ? initialStatus : 'ALL',
  )
  const [stepId, setStepId] = useState('')
  const [species, setSpecies] = useState<Species | ''>('')
  const [locationId, setLocationId] = useState('')
  const pending = usePendingProtocol({ status, stepId: stepId || undefined })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [applying, setApplying] = useState<{ step: ProtocolStep; animals: ProtocolApplyAnimal[] } | null>(null)

  const all = pending.data?.items ?? []
  const locations = [
    ...new Map(all.flatMap((r) => (r.animal.location ? [[r.animal.location.id, r.animal.location]] : []))).values(),
  ].sort((a, b) => a.name.localeCompare(b.name))
  const rows = all.filter(
    (r) =>
      (!species || r.animal.species === species) &&
      (!locationId || (locationId === 'none' ? !r.animal.location : r.animal.location?.id === locationId)),
  )
  const chosen = rows.filter((r) => selected.has(rowKey(r)))
  const chosenSteps = new Set(chosen.map((r) => r.step.id))
  const stepById = new Map(steps.map((s) => [s.id, s]))

  function toggle(row: PendingRow) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(rowKey(row))) next.delete(rowKey(row))
      else next.add(rowKey(row))
      return next
    })
  }

  function open(stepRows: PendingRow[]) {
    const step = stepById.get(stepRows[0].step.id)
    if (!step) return
    setApplying({
      step,
      animals: stepRows.map((r) => ({
        id: r.animal.id,
        label: animalLabel(r.animal),
        species: r.animal.species,
        resolvedItemIds: r.items.filter((i) => i.status !== 'PENDING').map((i) => i.itemId),
      })),
    })
  }

  /** Selecciona todas las filas visibles de un paso (para aplicar en grupo). */
  function selectStep(id: string) {
    setSelected(new Set(rows.filter((r) => r.step.id === id).map(rowKey)))
  }

  const totals = pending.data?.totals
  return (
    <section className="stack">
      {pending.data && (
        <p className="m-0 muted">
          Se siguen las crías nacidas desde el {formatDate(pending.data.trackingFrom)}. Próximos: los que tocan en los
          próximos 7 días.
        </p>
      )}
      {totals && (
        <div className="protocol-totals">
          <button type="button" className="protocol-total protocol-total--danger" onClick={() => setStatus('OVERDUE')}>
            <strong>{totals.overdue}</strong> atrasados
          </button>
          <button type="button" className="protocol-total protocol-total--warning" onClick={() => setStatus('TODAY')}>
            <strong>{totals.today}</strong> para hoy
          </button>
          <button type="button" className="protocol-total protocol-total--info" onClick={() => setStatus('UPCOMING')}>
            <strong>{totals.upcoming}</strong> próximos
          </button>
        </div>
      )}
      <div className="toolbar">
        <SelectField
          label="Estado"
          className="visually-hidden-label"
          value={status}
          onChange={(e) => setStatus(e.target.value as PendingStatusFilter)}
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Paso"
          className="visually-hidden-label"
          value={stepId}
          onChange={(e) => setStepId(e.target.value)}
        >
          <option value="">Todos los pasos</option>
          {steps
            .filter((s) => s.isActive)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </SelectField>
        <SelectField
          label="Especie"
          className="visually-hidden-label"
          value={species}
          onChange={(e) => setSpecies(e.target.value as Species | '')}
        >
          <option value="">Ovinos y caprinos</option>
          {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
            <option key={s} value={s}>
              {SPECIES_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Corral"
          className="visually-hidden-label"
          value={locationId}
          onChange={(e) => setLocationId(e.target.value)}
        >
          <option value="">Todos los corrales</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
          <option value="none">Sin corral</option>
        </SelectField>
      </div>

      {canWrite && chosen.length > 0 && (
        <div className="protocol-selection">
          <span>
            {chosen.length} seleccionada(s)
            {chosenSteps.size > 1 && ' · elija filas de un mismo paso para registrarlas juntas'}
          </span>
          <Button variant="secondary" onClick={() => setSelected(new Set())}>
            Quitar selección
          </Button>
          <Button icon="syringe" disabled={chosenSteps.size !== 1} onClick={() => open(chosen)}>
            Registrar para {chosen.length}
          </Button>
        </div>
      )}

      {pending.isPending && <Spinner />}
      {pending.isError && <Alert tone="error">{getErrorMessage(pending.error)}</Alert>}
      {pending.data && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {canWrite && <th className="table__check" aria-label="Seleccionar" />}
                <th>Cría</th>
                <th>Paso</th>
                <th>Toca</th>
                <th>Productos</th>
                <th>Corral</th>
                {canWrite && <th className="table__actions" aria-label="Acciones" />}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={canWrite ? 7 : 5} className="table__empty">
                    <div className="empty">
                      <Icon name="baby" size={28} />
                      No hay crías con pasos pendientes para estos filtros.
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={rowKey(r)} className={selected.has(rowKey(r)) ? 'is-selected' : undefined}>
                  {canWrite && (
                    <td className="table__check">
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${animalLabel(r.animal)} · ${r.step.name}`}
                        checked={selected.has(rowKey(r))}
                        onChange={() => toggle(r)}
                      />
                    </td>
                  )}
                  <td>
                    <Link to={ANIMALS_ROUTES.detail(r.animal.id)}>
                      <strong>{animalLabel(r.animal)}</strong>
                    </Link>
                    <div className="muted small">
                      {SPECIES_LABELS[r.animal.species]} · {formatAge(r.animal.birthDate, pending.data.today)}
                    </div>
                  </td>
                  <td>
                    {r.step.name}
                    {canWrite && (
                      <div>
                        <button type="button" className="link-btn small" onClick={() => selectStep(r.step.id)}>
                          Elegir todas de este paso
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="nowrap">
                    <Badge tone={PROTOCOL_STATUS_TONES[r.status]}>{PROTOCOL_STATUS_LABELS[r.status]}</Badge>
                    <div className="muted small">{formatDate(r.dueDate)}</div>
                  </td>
                  <td>
                    <ul className="protocol-chips">
                      {r.items.map((i) => (
                        <li key={i.itemId} className={`protocol-chip protocol-chip--${i.status.toLowerCase()}`}>
                          {i.status === 'APPLIED' && <Icon name="check" size={14} />}
                          {i.status === 'SKIPPED' && <Icon name="minus" size={14} />}
                          {i.productName}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td>{r.animal.location?.name ?? <span className="muted">—</span>}</td>
                  {canWrite && (
                    <td className="table__actions">
                      <Button variant="secondary" icon="syringe" onClick={() => open([r])}>
                        Registrar
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ProtocolApplyDialog
        step={applying?.step ?? null}
        animals={applying?.animals ?? []}
        onClose={() => setApplying(null)}
        onDone={() => setSelected(new Set())}
      />
    </section>
  )
}

// ---------- Protocolo ----------

function ProtocolTab({ steps, trackingFrom }: { steps: ProtocolStep[]; trackingFrom: string }) {
  const { can } = useAuth()
  const manage = can(PERMISSIONS.HEALTH_PROTOCOL)
  const toast = useToast()
  const setTracking = useSetTrackingFrom()
  const save = useSaveProtocolStep()
  const remove = useDeleteProtocolStep()
  const [date, setDate] = useState(trackingFrom)
  /** undefined: cerrado; null: nuevo. */
  const [editing, setEditing] = useState<ProtocolStep | null | undefined>(undefined)
  const [deleting, setDeleting] = useState<ProtocolStep | null>(null)

  function toggleActive(step: ProtocolStep) {
    save.mutate(
      { id: step.id, body: { isActive: !step.isActive } },
      {
        onSuccess: (s) => toast.show(`Paso «${s.name}» ${s.isActive ? 'activado' : 'desactivado'}`),
        onError: (e) => toast.show(getErrorMessage(e)),
      },
    )
  }

  return (
    <section className="stack">
      <section className="card">
        <header className="card__header">
          <div>
            <h2>Crías que se siguen</h2>
            <p>
              Las nacidas desde esta fecha (vivas y de la cabaña). Las anteriores no aparecen como pendientes, para que
              las crías viejas no figuren atrasadas.
            </p>
          </div>
        </header>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            setTracking.mutate(date, { onSuccess: () => toast.show('Fecha de inicio guardada') })
          }}
        >
          <TextField
            label="Nacidas desde"
            type="date"
            max={todayIso()}
            disabled={!manage}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {manage && (
            <Button type="submit" variant="secondary" loading={setTracking.isPending} disabled={date === trackingFrom}>
              Guardar
            </Button>
          )}
        </form>
        {setTracking.error && <Alert tone="error">{getErrorMessage(setTracking.error)}</Alert>}
      </section>

      <section className="card">
        <header className="card__header">
          <div>
            <h2>Pasos</h2>
            <p>
              Cada paso se aplica a los días de nacida la cría. Un producto ligado al catálogo veterinario y cargado como
              medicamento en el inventario descuenta su dosis.
            </p>
          </div>
          {manage && (
            <Button icon="plus" onClick={() => setEditing(null)}>
              Nuevo paso
            </Button>
          )}
        </header>
        <div className="table-wrap table-wrap--flush">
          <table className="table">
            <thead>
              <tr>
                <th className="num">Días</th>
                <th>Paso</th>
                <th>Productos y dosis</th>
                <th className="num">Aplicaciones</th>
                {manage && <th className="table__actions" aria-label="Acciones" />}
              </tr>
            </thead>
            <tbody>
              {steps.map((s) => (
                <tr key={s.id} className={s.isActive ? undefined : 'protocol-step--inactive'}>
                  <td className="num">{s.ageDays}</td>
                  <td>
                    <strong>{s.name}</strong>
                    {!s.isActive && (
                      <>
                        {' '}
                        <Badge tone="neutral">Desactivado</Badge>
                      </>
                    )}
                    {s.stage && <div className="muted small">{s.stage}</div>}
                    {s.notes && <div className="muted small">{s.notes}</div>}
                  </td>
                  <td>
                    <ul className="protocol-products">
                      {s.items
                        .filter((i) => i.isActive)
                        .map((i) => (
                          <li key={i.id}>
                            <strong>{i.productName}</strong>
                            {i.doseQuantity !== null && i.doseUnit && ` ${doseText(i.doseQuantity)} ${DOSE_UNIT_LABELS[i.doseUnit]}`}
                            <span className="muted small"> · {HEALTH_EVENT_LABELS[i.type]}</span>
                            {!i.product ? (
                              <span className="muted small" title="Ligue el producto al catálogo para descontarlo del inventario">
                                {' '}
                                · sin ligar al catálogo
                              </span>
                            ) : !i.stockItem ? (
                              <span className="muted small"> · no está en el inventario</span>
                            ) : null}
                          </li>
                        ))}
                    </ul>
                  </td>
                  <td className="num">{s.applications}</td>
                  {manage && (
                    <td className="table__actions nowrap">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Editar ${s.name}`}
                        title="Editar"
                        onClick={() => setEditing(s)}
                      >
                        <Icon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${s.isActive ? 'Desactivar' : 'Activar'} ${s.name}`}
                        title={s.isActive ? 'Desactivar' : 'Activar'}
                        onClick={() => toggleActive(s)}
                      >
                        <Icon name={s.isActive ? 'power' : 'undo'} />
                      </button>
                      {s.applications === 0 && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Borrar ${s.name}`}
                          title="Borrar"
                          onClick={() => setDeleting(s)}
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
      </section>

      <ProtocolStepDialog open={editing !== undefined} step={editing ?? null} onClose={() => setEditing(undefined)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Borrar paso"
        message={`¿Borrar «${deleting?.name}» del protocolo? Nunca se aplicó, así que no queda historia.`}
        confirmLabel="Borrar"
        tone="danger"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting!.id, {
            onSuccess: () => {
              toast.show('Paso borrado')
              setDeleting(null)
            },
            onError: (e) => toast.show(getErrorMessage(e)),
          })
        }
      />
    </section>
  )
}
