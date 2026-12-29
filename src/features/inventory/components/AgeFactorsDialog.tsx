import { useState } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { Alert, Button, Dialog, Icon, Spinner, useToast } from '@/shared/ui'
import { useAgeFactors, useReplaceAgeFactors } from '../hooks/useInventory'
import type { AgeFactor } from '../types/inventory.types'

/** Edad legible para un día de vida: semanas hasta los 3 meses, después meses y años. */
function ageLabel(day: number): string {
  if (day < 84) return `Semana ${Math.floor(day / 7) + 1}`
  if (day < 365) return `${Math.floor(day / 30.44)} meses`
  const years = Math.floor(day / 365)
  return years === 1 ? '1 año' : `${years} años`
}

interface Row {
  key: number
  fromDay: string
  factor: string
  note: string
}

let nextKey = 1
const toRow = (f: AgeFactor): Row => ({
  key: nextKey++,
  fromDay: String(f.fromDay),
  factor: String(f.factor).replace('.', ','),
  note: f.note ?? '',
})

/** Tabla de consumo por edad (adulto = 1) con la que se reparte el costo del consumo por corral. */
export function AgeFactorsDialog({ open, canEdit, onClose }: { open: boolean; canEdit: boolean; onClose(): void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Consumo por edad"
      description="Cuánto come un animal según su edad, comparado con un adulto (= 1). Cada fila vale desde ese día de vida hasta la siguiente. Sin fecha de nacimiento, el animal cuenta como adulto."
      size="lg"
      bare
    >
      {open && <AgeFactorsForm canEdit={canEdit} onDone={onClose} />}
    </Dialog>
  )
}

function AgeFactorsForm({ canEdit, onDone }: { canEdit: boolean; onDone(): void }) {
  const toast = useToast()
  const factors = useAgeFactors()
  const save = useReplaceAgeFactors()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const current = rows ?? factors.data?.map(toRow) ?? null

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => (rs ?? current ?? []).map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function handleSave() {
    if (!current) return
    const parsed: AgeFactor[] = []
    for (const [i, r] of current.entries()) {
      const fromDay = Number(r.fromDay)
      const factor = Number(r.factor.replace(',', '.'))
      if (!Number.isInteger(fromDay) || fromDay < 0 || fromDay > 3650) {
        return setError(`Fila ${i + 1}: el día tiene que ser un número entero entre 0 y 3650.`)
      }
      if (r.factor.trim() === '' || !Number.isFinite(factor) || factor < 0 || factor > 5) {
        return setError(`Fila ${i + 1}: el factor tiene que ser un número entre 0 y 5.`)
      }
      parsed.push({ fromDay, factor: Math.round(factor * 1000) / 1000, note: r.note.trim() || null })
    }
    parsed.sort((a, b) => a.fromDay - b.fromDay)
    if (parsed[0]?.fromDay !== 0) return setError('La tabla tiene que empezar en el día 0 (nacimiento).')
    const repeated = parsed.find((p, i) => i > 0 && parsed[i - 1].fromDay === p.fromDay)
    if (repeated) return setError(`El día ${repeated.fromDay} está repetido.`)
    setError(null)
    save.mutate(parsed, {
      onSuccess: (res) => {
        toast.show(`Tabla guardada: se rehízo el reparto de ${res.consumptions} consumo(s) por corral`)
        onDone()
      },
    })
  }

  return (
    <div className="dialog__form">
      <div className="dialog__body">
        {factors.isPending && <Spinner />}
        {factors.isError && <Alert tone="error">{getErrorMessage(factors.error)}</Alert>}
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        {current && (
          <div className="table-wrap table-wrap--flush">
            <table className="table factor-table">
              <thead>
                <tr>
                  <th>Desde el día de vida</th>
                  <th className="num">Factor</th>
                  <th>Nota</th>
                  {canEdit && <th className="table__actions" aria-label="Quitar" />}
                </tr>
              </thead>
              <tbody>
                {current.map((r, i) => {
                  const day = Number(r.fromDay)
                  return (
                    <tr key={r.key}>
                      <td>
                        {canEdit ? (
                          <input
                            className="input"
                            inputMode="numeric"
                            aria-label={`Día de la fila ${i + 1}`}
                            value={r.fromDay}
                            onChange={(e) => update(r.key, { fromDay: e.target.value.replace(/\D/g, '') })}
                          />
                        ) : (
                          r.fromDay
                        )}
                        {Number.isInteger(day) && r.fromDay !== '' && <div className="muted small">{ageLabel(day)}</div>}
                      </td>
                      <td className="num">
                        {canEdit ? (
                          <input
                            className="input"
                            inputMode="decimal"
                            aria-label={`Factor de la fila ${i + 1}`}
                            value={r.factor}
                            onChange={(e) => update(r.key, { factor: e.target.value })}
                          />
                        ) : (
                          r.factor
                        )}
                      </td>
                      <td>
                        {canEdit ? (
                          <input
                            className="input"
                            maxLength={150}
                            aria-label={`Nota de la fila ${i + 1}`}
                            value={r.note}
                            onChange={(e) => update(r.key, { note: e.target.value })}
                          />
                        ) : (
                          <span className="muted">{r.note}</span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="table__actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            aria-label={`Quitar la fila ${i + 1}`}
                            title="Quitar"
                            disabled={current.length === 1}
                            onClick={() => setRows(current.filter((x) => x.key !== r.key))}
                          >
                            <Icon name="trash" />
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {canEdit && current && (
          <div>
            <Button
              variant="secondary"
              size="sm"
              icon="plus"
              onClick={() => setRows([...current, { key: nextKey++, fromDay: '', factor: '', note: '' }])}
            >
              Agregar fila
            </Button>
          </div>
        )}
        <p className="muted small m-0">
          Ejemplo: en un corral con madres y crías de 6 semanas (0,163), cada cría paga 0,163 de lo que paga una madre. Al
          guardar se rehace el reparto de todos los consumos ya registrados.
        </p>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          {canEdit ? 'Cancelar' : 'Cerrar'}
        </Button>
        {canEdit && (
          <Button onClick={handleSave} loading={save.isPending} disabled={!current}>
            Guardar tabla
          </Button>
        )}
      </footer>
    </div>
  )
}
