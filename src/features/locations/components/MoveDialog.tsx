import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { optional, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextField, useToast } from '@/shared/ui'
import { useAnimalGroups, useLocations, useMoveAnimals } from '../hooks/useLocations'
import { MAX_ANIMALS_PER_MOVE, type MoveAnimalsRequest, type MoveResult } from '../types/locations.types'

/** Qué se mueve: una selección de animales, o todo lo que hoy está en una ubicación o un lote. */
export type MoveSource =
  | { kind: 'animals'; ids: string[]; /** Para el texto: "CSR-216" o "12 animales". */ label: string }
  | { kind: 'location'; id: string; name: string; count: number }
  | { kind: 'group'; id: string; name: string; count: number }

/** "No cambiar" omite el campo; "Sacar" envía null. */
const KEEP = ''
const REMOVE = '__remove__'

interface MoveDialogProps {
  open: boolean
  source: MoveSource | null
  onClose(): void
  /** Después de guardar (p. ej. para limpiar la selección). */
  onMoved?(result: MoveResult): void
}

export function MoveDialog({ open, source, onClose, onMoved }: MoveDialogProps) {
  // Se recuerda el último origen: quien abre el diálogo puede vaciar su selección en `onMoved`
  // mientras todavía se muestran los avisos del resultado.
  const [shown, setShown] = useState<MoveSource | null>(source)
  if (source && (!shown || sourceKey(source) !== sourceKey(shown))) setShown(source)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Mover animales"
      description={shown ? describeSource(shown) : undefined}
      size="md"
      bare
    >
      {shown && <MoveForm key={sourceKey(shown)} source={shown} onClose={onClose} onMoved={onMoved} />}
    </Dialog>
  )
}

function sourceKey(source: MoveSource) {
  return source.kind === 'animals' ? `animals:${source.ids.join(',')}` : `${source.kind}:${source.id}`
}

function describeSource(source: MoveSource) {
  if (source.kind === 'animals') return `Mover ${source.label}.`
  const plural = `${source.count} ${source.count === 1 ? 'animal' : 'animales'}`
  return source.kind === 'location'
    ? `Mover todos los animales que hoy están en ${source.name} (${plural}).`
    : `Mover todo el lote ${source.name} (${plural}).`
}

function MoveForm({ source, onClose, onMoved }: { source: MoveSource; onClose(): void; onMoved?(r: MoveResult): void }) {
  const toast = useToast()
  const move = useMoveAnimals()
  const { data: locations, isPending: loadingLocations } = useLocations({ isActive: true })
  const { data: groups, isPending: loadingGroups } = useAnimalGroups({ status: 'OPEN' })

  const [locationId, setLocationId] = useState(KEEP)
  const [groupId, setGroupId] = useState(KEEP)
  const [date, setDate] = useState(todayIso())
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [result, setResult] = useState<MoveResult | null>(null)

  const tooMany = source.kind === 'animals' && source.ids.length > MAX_ANIMALS_PER_MOVE

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (locationId === KEEP && groupId === KEEP) {
      setFormError('Elija una ubicación o un lote de destino (o "Sacar").')
      return
    }
    setFormError(null)
    const body: MoveAnimalsRequest = {
      ...(source.kind === 'animals' && { animalIds: source.ids }),
      ...(source.kind === 'location' && { fromLocationId: source.id }),
      ...(source.kind === 'group' && { fromGroupId: source.id }),
      ...(locationId !== KEEP && { locationId: locationId === REMOVE ? null : locationId }),
      ...(groupId !== KEEP && { groupId: groupId === REMOVE ? null : groupId }),
      date,
      reason: optional(reason) ?? null,
    }
    move.mutate(body, {
      onSuccess: (res) => {
        onMoved?.(res)
        // Con avisos (capacidad superada), se muestran antes de cerrar: el movimiento ya se guardó.
        if (res.warnings.length > 0) setResult(res)
        else {
          toast.show(resultText(res))
          onClose()
        }
      },
    })
  }

  if (result) {
    return (
      <>
        <div className="dialog__body">
          <p className="m-0">
            <strong>{resultText(result)}</strong>
          </p>
          <Alert tone="warning">
            <div className="stack stack--sm">
              <span>El movimiento ya se guardó, pero revise:</span>
              <ul className="m-0" style={{ paddingLeft: 18 }}>
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </Alert>
        </div>
        <footer className="dialog__footer">
          <Button onClick={onClose}>Cerrar</Button>
        </footer>
      </>
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit}>
      <div className="dialog__body">
        {tooMany && (
          <Alert tone="error">
            Se pueden mover hasta {MAX_ANIMALS_PER_MOVE} animales a la vez. Quite algunos de la selección.
          </Alert>
        )}
        {formError && <Alert tone="error">{formError}</Alert>}
        {move.isError && (
          <Alert tone="error">
            <div className="stack stack--sm">
              <span>{getErrorMessage(move.error)}</span>
              <span>No se movió ningún animal.</span>
            </div>
          </Alert>
        )}

        <SelectField
          label="Ubicación de destino"
          value={locationId}
          disabled={loadingLocations}
          onChange={(e) => setLocationId(e.target.value)}
          hint={source.kind === 'location' ? undefined : 'Solo ubicaciones activas.'}
        >
          <option value={KEEP}>No cambiar</option>
          <option value={REMOVE}>Sacar de la ubicación</option>
          {locations
            ?.filter((l) => !(source.kind === 'location' && l.id === source.id))
            .map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.capacity === null ? `${l.occupancy.animals}` : `${l.occupancy.animals}/${l.capacity}`})
              </option>
            ))}
        </SelectField>

        <SelectField
          label="Lote"
          value={groupId}
          disabled={loadingGroups}
          onChange={(e) => setGroupId(e.target.value)}
          hint="Solo lotes abiertos."
        >
          <option value={KEEP}>No cambiar</option>
          <option value={REMOVE}>Sacar del lote</option>
          {groups
            ?.filter((g) => !(source.kind === 'group' && g.id === source.id))
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.occupancy.animals})
              </option>
            ))}
        </SelectField>

        <div className="grid-2">
          <TextField
            label="Fecha"
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <TextField
            label="Motivo"
            maxLength={255}
            placeholder="Ej. Destete, rotación"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onClose} disabled={move.isPending}>
          Cancelar
        </Button>
        <Button type="submit" icon="move" loading={move.isPending} disabled={tooMany}>
          Mover
        </Button>
      </footer>
    </form>
  )
}

function resultText(result: MoveResult) {
  const moved = `Se ${result.moved === 1 ? 'movió 1 animal' : `movieron ${result.moved} animales`}`
  if (result.unchanged === 0) return `${moved}.`
  return `${moved}; ${result.unchanged} ya ${result.unchanged === 1 ? 'estaba' : 'estaban'} ahí.`
}
