import { useState } from 'react'
import { Link } from 'react-router'
import { animalLabel, type AnimalDetail } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatDate } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, Icon, Spinner, useToast } from '@/shared/ui'
import { useAnimalProtocol, useNewbornProtocol, useRemoveProtocolApplication } from '../hooks/useNewbornProtocol'
import { HEALTH_ROUTES } from '../routes'
import { DOSE_UNIT_LABELS } from '../types/health.types'
import {
  PROTOCOL_STATUS_LABELS,
  PROTOCOL_STATUS_TONES,
  type AnimalProtocol,
  type ProtocolApplication,
  type ProtocolStep,
} from '../types/newborn-protocol.types'
import { ProtocolApplyDialog } from './ProtocolApplyDialog'

type Item = AnimalProtocol['steps'][number]['items'][number]

/** Protocolo de recién nacidos de una cría: cada paso con su fecha, lo aplicado y lo omitido. */
export function AnimalProtocolCard({ animal }: { animal: AnimalDetail }) {
  const { can } = useAuth()
  const canWrite = can(PERMISSIONS.HEALTH_WRITE) && animal.status === 'ALIVE'
  const toast = useToast()
  const data = useAnimalProtocol(animal.id)
  const protocol = useNewbornProtocol()
  const remove = useRemoveProtocolApplication()
  const [applying, setApplying] = useState<{ step: ProtocolStep; resolved: string[] } | null>(null)
  const [undoing, setUndoing] = useState<{ item: Item; application: ProtocolApplication } | null>(null)

  if (data.isPending) return <Spinner />
  if (data.isError) return <Alert tone="error">{getErrorMessage(data.error)}</Alert>
  const hasHistory = data.data.steps.some((s) => s.items.some((i) => i.application))
  // Las crías que no siguen el protocolo (viejas, externas) no muestran la tarjeta si no tienen nada.
  if (!data.data.follows && !hasHistory) return null

  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Protocolo de crías</h2>
          <p>
            {data.data.follows
              ? 'Manejo sanitario según los días de vida.'
              : `Ya no sigue el protocolo (se siguen las nacidas desde el ${formatDate(data.data.trackingFrom)}).`}{' '}
            <Link to={HEALTH_ROUTES.protocol}>Ver todas las crías</Link>
          </p>
        </div>
      </header>
      <ul className="protocol-card__steps">
        {data.data.steps.map((s) => {
          const pending = s.items.some((i) => i.isActive && !i.application)
          const full = protocol.data?.steps.find((p) => p.id === s.id)
          return (
            <li key={s.id} className="protocol-card__step">
              <div className="protocol-card__step-head">
                <strong>
                  {s.name}
                  {s.stage && <span className="muted small"> · {s.stage}</span>}
                </strong>
                {s.status && data.data.follows && (
                  <Badge tone={PROTOCOL_STATUS_TONES[s.status]}>{PROTOCOL_STATUS_LABELS[s.status]}</Badge>
                )}
                {s.dueDate && <span className="muted small">{formatDate(s.dueDate)}</span>}
                {canWrite && pending && s.isActive && full && (
                  <Button
                    variant="secondary"
                    icon="syringe"
                    onClick={() =>
                      setApplying({ step: full, resolved: s.items.filter((i) => i.application).map((i) => i.id) })
                    }
                  >
                    Registrar
                  </Button>
                )}
              </div>
              <ul className="protocol-card__items">
                {s.items.map((i) => (
                  <li key={i.id}>
                    {i.application?.status === 'APPLIED' ? (
                      <Icon name="check" size={16} />
                    ) : i.application?.status === 'SKIPPED' ? (
                      <Icon name="minus" size={16} />
                    ) : (
                      <span className="muted">○</span>
                    )}
                    <span>
                      {i.productName}
                      {i.doseQuantity !== null &&
                        i.doseUnit &&
                        ` ${String(i.doseQuantity).replace('.', ',')} ${DOSE_UNIT_LABELS[i.doseUnit]}`}
                    </span>
                    {i.application?.status === 'APPLIED' && (
                      <span className="muted small">Aplicado el {formatDate(i.application.date)}</span>
                    )}
                    {i.application?.status === 'SKIPPED' && (
                      <span className="muted small">
                        No se aplicó ({formatDate(i.application.date)}): {i.application.reason}
                      </span>
                    )}
                    {!i.isActive && <Badge tone="neutral">Ya no está en el protocolo</Badge>}
                    {canWrite && i.application && (
                      <button
                        type="button"
                        className="link-btn small"
                        onClick={() => setUndoing({ item: i, application: i.application! })}
                      >
                        Deshacer
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>

      <ProtocolApplyDialog
        step={applying?.step ?? null}
        animals={[
          { id: animal.id, label: animalLabel(animal), species: animal.species, resolvedItemIds: applying?.resolved },
        ]}
        onClose={() => setApplying(null)}
      />
      <ConfirmDialog
        open={undoing !== null}
        title="Deshacer"
        message={
          undoing?.application.status === 'APPLIED'
            ? `Se borra el registro sanitario de «${undoing.item.productName}» y, si se descontó, la dosis vuelve al inventario. El producto vuelve a quedar pendiente.`
            : `«${undoing?.item.productName}» vuelve a quedar pendiente.`
        }
        confirmLabel="Deshacer"
        tone="danger"
        loading={remove.isPending}
        error={remove.error ? getErrorMessage(remove.error) : null}
        onClose={() => {
          setUndoing(null)
          remove.reset()
        }}
        onConfirm={() =>
          remove.mutate(undoing!.application.id, {
            onSuccess: () => {
              toast.show('Listo: vuelve a pendiente')
              setUndoing(null)
            },
          })
        }
      />
    </section>
  )
}
