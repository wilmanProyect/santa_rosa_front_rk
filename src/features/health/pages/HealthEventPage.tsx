import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import {
  AnimalPicker,
  animalLabel,
  useAnimal,
  type AnimalSummary,
  type BatchItemError,
  type ParentRef,
  type Species,
} from '@/features/animals'
import { ApiError, getErrorMessage } from '@/shared/api/api-error'
import { formatDate, optional, todayIso } from '@/shared/lib/format'
import {
  Alert,
  BackLink,
  Button,
  Icon,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
  useGoBack,
  useToast,
} from '@/shared/ui'
import { useCreateHealthEvent, useProducts } from '../hooks/useHealth'
import { HEALTH_ROUTES } from '../routes'
import {
  DOSE_UNIT_LABELS,
  GENERAL_EVENT_TYPES,
  HEALTH_CATEGORY_LABELS,
  HEALTH_EVENT_CATEGORY,
  HEALTH_EVENT_LABELS,
  ROUTE_LABELS,
  SELECTABLE_EVENT_TYPES,
  type AdministrationRoute,
  type DoseUnit,
  type HealthCategory,
  type HealthEventApplication,
  type HealthEventType,
  type VeterinaryProduct,
} from '../types/health.types'
import './health.css'

const MAX_ANIMALS = 500
const MAX_APPLICATIONS = 10
const SPECIES_SHORT: Record<Species, string> = { SHEEP: 'Ovino', GOAT: 'Caprino' }
const CORRAL: HealthEventType = 'CORRAL_CLEANING'

/** Una fila de aplicación: todo como texto, tal como viene de los inputs. */
interface ApplicationRow {
  key: number
  type: HealthEventType
  productId: string
  productBatch: string
  doseQuantity: string
  doseUnit: DoseUnit | ''
  route: AdministrationRoute | ''
  targetCondition: string
  nextDoseAt: string
  cost: string
  notes: string
}

let nextKey = 1
const emptyRow = (type: HealthEventType): ApplicationRow => ({
  key: nextKey++,
  type,
  productId: '',
  productBatch: '',
  doseQuantity: '',
  doseUnit: '',
  route: '',
  targetCondition: '',
  nextDoseAt: '',
  cost: '',
  notes: '',
})

const toNumber = (value: string) => (value.trim() === '' ? undefined : Number(value))

/** Solo los tipos sanitarios llevan producto, dosis y próxima dosis. */
const usesProduct = (type: HealthEventType) => HEALTH_EVENT_CATEGORY[type] === 'SANITARY'

/** Un animal (registrar evento) o un lote de dos o más (aplicación masiva). */
type EventMode = 'single' | 'batch'

const MODE_TEXT: Record<EventMode, { title: string; description: string }> = {
  single: {
    title: 'Registrar evento sanitario',
    description:
      'Lo que se le aplicó a un animal: uno o varios tipos y productos a la vez (por ejemplo, desparasitación + vitaminas + minerales).',
  },
  batch: {
    title: 'Aplicación masiva',
    description:
      'Lo mismo para un lote de dos o más animales: uno o varios tipos y productos. Si un animal tiene un problema, no se guarda ninguno: corrija lo marcado y vuelva a guardar.',
  },
}

/**
 * Control para traer varios animales de una vez (p. ej. "Cargar corral o lote", de la feature
 * `locations`). Se inyecta desde el router para que `health` no dependa de ella.
 */
export type LoadAnimalsSlot = (add: (animals: AnimalSummary[], source: string) => void, disabled: boolean) => ReactNode

/** Aplicación masiva: el mismo evento (con uno o varios productos) para dos o más animales. */
export function HealthBatchPage({ loadAnimals }: { loadAnimals?: LoadAnimalsSlot } = {}) {
  return <HealthEventPage mode="batch" loadAnimals={loadAnimals} />
}

/**
 * Evento sanitario con varias aplicaciones (p. ej. desparasitación + vitaminas + minerales).
 * `single`: un animal (o un evento general, como la limpieza de corral); `batch`: dos o más.
 * Se guarda un registro por aplicación y por animal, con el mismo `eventId`. Todo o nada.
 */
export function HealthEventPage({ mode = 'single', loadAnimals }: { mode?: EventMode; loadAnimals?: LoadAnimalsSlot }) {
  const isBatch = mode === 'batch'
  const toast = useToast()
  const goBack = useGoBack(HEALTH_ROUTES.records)
  const [searchParams] = useSearchParams()
  const presetAnimalId = searchParams.get('animal')
  const preset = useAnimal(presetAnimalId ?? undefined)
  const create = useCreateHealthEvent()
  const { data: products } = useProducts()

  const [appliedAt, setAppliedAt] = useState(todayIso())
  const [isDateEstimated, setIsDateEstimated] = useState(false)
  const [appliedBy, setAppliedBy] = useState('')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [animals, setAnimals] = useState<AnimalSummary[]>([])
  const [rows, setRows] = useState<ApplicationRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [itemErrors, setItemErrors] = useState<Map<string, string>>(new Map())
  const [done, setDone] = useState<{ records: number; animals: number; types: string } | null>(null)

  // Desde la ficha: el animal viene precargado (se pueden agregar más).
  const [presetApplied, setPresetApplied] = useState(false)
  useEffect(() => {
    if (presetApplied || !preset.data) return
    setPresetApplied(true)
    setAnimals((current) =>
      !isBatch ? [preset.data!] : current.some((a) => a.id === preset.data!.id) ? current : [preset.data!, ...current],
    )
  }, [preset.data, presetApplied, isBatch])

  const allowCorral = !isBatch && !presetAnimalId
  const availableTypes = SELECTABLE_EVENT_TYPES.filter((t) => allowCorral || !GENERAL_EVENT_TYPES.includes(t))
  const checkedTypes = availableTypes.filter((t) => rows.some((r) => r.type === t))
  const isCorral = checkedTypes.includes(CORRAL)
  const speciesSet = new Set(animals.map((a) => a.species))
  const species = speciesSet.size === 1 ? [...speciesSet][0] : undefined
  const latestBirth = animals.map((a) => a.birthDate).filter(Boolean).sort().pop() ?? undefined

  function toggleType(type: HealthEventType) {
    setDone(null)
    if (checkedTypes.includes(type)) {
      setRows((current) => current.filter((r) => r.type !== type))
      return
    }
    // La limpieza de corral va sola y sin animales.
    if (type === CORRAL) {
      setRows([emptyRow(CORRAL)])
      return
    }
    setRows((current) => [...current.filter((r) => r.type !== CORRAL), emptyRow(type)])
  }

  function addRow(type: HealthEventType) {
    setRows((current) => {
      // Se inserta después de la última fila del mismo tipo.
      const last = current.map((r) => r.type).lastIndexOf(type)
      const next = [...current]
      next.splice(last + 1, 0, emptyRow(type))
      return next
    })
  }

  function patchRow(key: number, changes: Partial<ApplicationRow>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...changes } : r)))
  }

  function pickProduct(row: ApplicationRow, productId: string) {
    const product = products?.find((p) => p.id === productId)
    // Se proponen la unidad y la vía habituales del producto si aún no se eligieron.
    patchRow(row.key, {
      productId,
      doseUnit: row.doseUnit || product?.doseUnit || '',
      route: row.route || product?.defaultRoute || '',
    })
  }

  function addAnimal(animal: AnimalSummary) {
    if (animals.some((a) => a.id === animal.id)) {
      toast.show(`${animalLabel(animal)} ya está en la lista`, 'info')
      return
    }
    setDone(null)
    setAnimals((current) => [...current, animal])
  }

  /** Agrega varios (corral o lote), sin repetir los que ya están y hasta el máximo. */
  function addAnimals(list: AnimalSummary[], source: string) {
    const present = new Set(animals.map((a) => a.id))
    const fresh = list.filter((a) => !present.has(a.id))
    const added = fresh.slice(0, Math.max(0, MAX_ANIMALS - animals.length))
    setDone(null)
    setAnimals((current) => [...current, ...added])
    const skipped = list.length - fresh.length
    const cut = fresh.length - added.length
    toast.show(
      [
        `${source}: ${added.length} animal(es) agregado(s)`,
        skipped > 0 && `${skipped} ya estaba(n) en la lista`,
        cut > 0 && `${cut} no entra(n): máximo ${MAX_ANIMALS}`,
      ]
        .filter(Boolean)
        .join(' · '),
      cut > 0 ? 'error' : 'success',
    )
  }

  function validate(): string | null {
    if (rows.length === 0) return 'Marque al menos un tipo de aplicación.'
    if (rows.length > MAX_APPLICATIONS) return `Hasta ${MAX_APPLICATIONS} aplicaciones por evento.`
    if (!isCorral && !isBatch && animals.length === 0) return 'Elija el animal.'
    if (!isCorral && isBatch && animals.length < 2) {
      return 'La aplicación masiva es para dos o más animales. Para uno solo use "Registrar evento".'
    }
    const seen = new Set<string>()
    for (const r of rows) {
      const label = HEALTH_EVENT_LABELS[r.type]
      const pair = `${r.type}:${r.productId}`
      if (seen.has(pair)) {
        return r.productId
          ? `${label}: el mismo producto está dos veces.`
          : `${label}: hay dos filas sin producto. Elija un producto en cada una o quite una.`
      }
      seen.add(pair)
      if (r.doseQuantity && !r.doseUnit && !r.productId) return `${label}: indique la unidad de la dosis.`
      if (r.nextDoseAt && r.nextDoseAt <= appliedAt) {
        return `${label}: la próxima dosis debe ser posterior a la fecha del evento.`
      }
    }
    return null
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setItemErrors(new Map())
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    const applications: HealthEventApplication[] = rows.map((r) => ({
      type: r.type,
      productId: optional(r.productId),
      productBatch: optional(r.productBatch),
      doseQuantity: toNumber(r.doseQuantity),
      // Sin unidad ni vía, el backend toma las del producto.
      doseUnit: r.doseQuantity ? r.doseUnit || undefined : undefined,
      route: r.route || undefined,
      targetCondition: optional(r.targetCondition),
      nextDoseAt: optional(r.nextDoseAt),
      cost: toNumber(r.cost),
      notes: optional(r.notes),
    }))
    const typesLabel = checkedTypes.map((t) => HEALTH_EVENT_LABELS[t]).join(' + ')
    create.mutate(
      {
        appliedAt,
        isDateEstimated: isDateEstimated || undefined,
        animalIds: isCorral ? [] : animals.map((a) => a.id),
        applications,
        appliedBy: optional(appliedBy),
        location: optional(location),
        notes: optional(notes),
      },
      {
        onSuccess: (saved) => {
          toast.show(`Evento registrado: ${typesLabel}`)
          // Desde la ficha se vuelve a ella; desde Sanidad se puede cargar otro.
          if (presetAnimalId) {
            goBack()
            return
          }
          setDone({ records: saved.records.length, animals: animals.length, types: typesLabel })
          setAnimals([])
          setRows([])
        },
        onError: (err) => {
          const errors = err instanceof ApiError ? (err.body.errors as BatchItemError[] | undefined) : undefined
          if (errors?.length) setItemErrors(new Map(errors.map((e) => [e.animalId, e.message])))
        },
      },
    )
  }

  const categories = (Object.keys(HEALTH_CATEGORY_LABELS) as HealthCategory[]).filter((c) =>
    availableTypes.some((t) => HEALTH_EVENT_CATEGORY[t] === c),
  )
  const submitLabel = isCorral
    ? 'Registrar limpieza'
    : isBatch && animals.length > 0 && rows.length > 0
      ? `Registrar para ${animals.length} animales (${rows.length} aplicación(es))`
      : rows.length > 1
        ? `Registrar ${rows.length} aplicaciones`
        : 'Registrar'
  const single = animals[0] ?? null
  const singleRef: ParentRef | null = single
    ? { id: single.id, earTag: single.earTag, name: single.name, isExternal: single.isExternal }
    : null

  return (
    <form onSubmit={handleSubmit}>
      <PageHeader
        eyebrow={<BackLink to={HEALTH_ROUTES.records}>Registro sanitario</BackLink>}
        title={MODE_TEXT[mode].title}
        description={MODE_TEXT[mode].description}
        actions={
          <Button type="submit" icon="check" loading={create.isPending}>
            {submitLabel}
          </Button>
        }
      />

      <div className="form-sections">
        {done && (
          <Alert tone="info">
            Se registró el evento ({done.types}): {done.records} registro(s)
            {done.animals > 1 && <> para {done.animals} animales</>}.
          </Alert>
        )}
        {(error || create.isError) && <Alert tone="error">{error ?? getErrorMessage(create.error)}</Alert>}

        <section className="card">
          <header className="card__header">
            <h2>Evento</h2>
          </header>
          <div className="card__body grid-2">
            <div className="stack stack--sm">
              <TextField
                label="Fecha"
                type="date"
                required
                min={latestBirth}
                max={todayIso()}
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
              />
              <label className="checkbox small">
                <input type="checkbox" checked={isDateEstimated} onChange={(e) => setIsDateEstimated(e.target.checked)} />
                <span>Fecha aproximada (no se anotó)</span>
              </label>
            </div>
            <TextField
              label="Aplicado por"
              placeholder="Veterinario o responsable"
              maxLength={150}
              value={appliedBy}
              onChange={(e) => setAppliedBy(e.target.value)}
            />
            <TextField
              label="Lugar"
              placeholder="Corral o potrero"
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <TextAreaField
              label="Observaciones del evento"
              hint="Se suman a las de cada aplicación."
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </section>

        <section className="card">
          <header className="card__header">
            <div>
              <h2>Qué se aplicó</h2>
              <p>
                Marque uno o varios tipos. En cada uno puede cargar varios productos con "Agregar otro
                producto" (hasta {MAX_APPLICATIONS} en total). Vitaminas y minerales van por separado.
              </p>
            </div>
          </header>
          <div className="card__body stack">
            <div className="health-event__types">
              {categories.map((c) => (
                <fieldset key={c} className="health-event__group">
                  <legend>{HEALTH_CATEGORY_LABELS[c]}</legend>
                  {availableTypes.filter((t) => HEALTH_EVENT_CATEGORY[t] === c).map((t) => (
                    <label key={t} className="checkbox">
                      <input type="checkbox" checked={checkedTypes.includes(t)} onChange={() => toggleType(t)} />
                      <span>{HEALTH_EVENT_LABELS[t]}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            {isCorral && (
              <p className="m-0 muted small">La limpieza de corral va sola y no lleva animales.</p>
            )}

            {checkedTypes.map((type) => (
              <div key={type} className="health-event__type">
                <h3 className="form-section-title m-0">{HEALTH_EVENT_LABELS[type]}</h3>
                {rows
                  .filter((r) => r.type === type)
                  .map((row, index, sameType) => (
                    <ApplicationFields
                      key={row.key}
                      row={row}
                      products={products ?? []}
                      species={species}
                      appliedAt={appliedAt}
                      removable={sameType.length > 1}
                      index={sameType.length > 1 ? index + 1 : null}
                      onChange={(changes) => patchRow(row.key, changes)}
                      onPickProduct={(id) => pickProduct(row, id)}
                      onRemove={() => setRows((c) => c.filter((r) => r.key !== row.key))}
                    />
                  ))}
                {usesProduct(type) && (
                  <div>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="plus"
                      disabled={rows.length >= MAX_APPLICATIONS}
                      title={rows.length >= MAX_APPLICATIONS ? `Hasta ${MAX_APPLICATIONS} aplicaciones por evento` : undefined}
                      onClick={() => addRow(type)}
                    >
                      Agregar otro producto de {HEALTH_EVENT_LABELS[type].toLowerCase()}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {!isCorral && !isBatch && (
          <section className="card">
            <header className="card__header">
              <h2>Animal</h2>
            </header>
            <div className="card__body stack">
              {presetAnimalId ? (
                single ? (
                  <p className="m-0">
                    <strong>{animalLabel(single)}</strong>
                    <span className="muted small">
                      {' '}
                      · {SPECIES_SHORT[single.species]} · {single.breed.name}
                    </span>
                  </p>
                ) : (
                  <p className="m-0 muted">Cargando el animal…</p>
                )
              ) : (
                <div style={{ maxWidth: 480 }}>
                  <AnimalPicker
                    label="Animal"
                    species=""
                    anySpecies
                    status="ALIVE"
                    hint="Para dos o más animales use Aplicación masiva."
                    value={singleRef}
                    onChange={(_ref, animal) => {
                      setDone(null)
                      setAnimals(animal ? [animal] : [])
                    }}
                  />
                </div>
              )}
              {single && itemErrors.get(single.id) && (
                <Alert tone="error">{itemErrors.get(single.id)}</Alert>
              )}
            </div>
          </section>
        )}

        {!isCorral && isBatch && (
          <section className="card">
            <header className="card__header">
              <div>
                <h2>Animales</h2>
                <p>
                  {animals.length} de hasta {MAX_ANIMALS} (mínimo 2). Cada animal recibe todas las
                  aplicaciones.
                </p>
              </div>
            </header>
            <div className="card__body stack">
              {loadAnimals?.(addAnimals, animals.length >= MAX_ANIMALS)}
              <div style={{ maxWidth: 480 }}>
                <AnimalPicker
                  label="Agregar animal"
                  species=""
                  anySpecies
                  status="ALIVE"
                  value={null}
                  disabled={animals.length >= MAX_ANIMALS}
                  onChange={(_ref, animal) => animal && addAnimal(animal)}
                />
              </div>
              {animals.length === 0 ? (
                <div className="empty">
                  <Icon name="animal" size={28} />
                  Agregue los animales que recibieron el evento.
                </div>
              ) : (
                <ul className="health-event__animals">
                  {animals.map((animal) => {
                    const rowError = itemErrors.get(animal.id)
                    return (
                      <li key={animal.id} className={rowError ? 'is-error' : undefined}>
                        <div>
                          <strong>{animalLabel(animal)}</strong>
                          <span className="muted small">
                            {' '}
                            · {SPECIES_SHORT[animal.species]} · {animal.breed.name}
                          </span>
                          {rowError && <div className="small health-event__error">{rowError}</div>}
                        </div>
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title="Quitar de la lista"
                          aria-label={`Quitar ${animalLabel(animal)}`}
                          onClick={() => setAnimals((c) => c.filter((a) => a.id !== animal.id))}
                        >
                          <Icon name="close" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>
    </form>
  )
}

interface ApplicationFieldsProps {
  row: ApplicationRow
  products: VeterinaryProduct[]
  species?: Species
  appliedAt: string
  removable: boolean
  /** Número de la fila cuando hay varias del mismo tipo. */
  index: number | null
  onChange(changes: Partial<ApplicationRow>): void
  onPickProduct(productId: string): void
  onRemove(): void
}

/** Producto, dosis y demás datos de una aplicación. */
function ApplicationFields({
  row,
  products,
  species,
  appliedAt,
  removable,
  index,
  onChange,
  onPickProduct,
  onRemove,
}: ApplicationFieldsProps) {
  const text = (key: keyof ApplicationRow) => (e: { target: { value: string } }) =>
    onChange({ [key]: e.target.value } as Partial<ApplicationRow>)
  const general = GENERAL_EVENT_TYPES.includes(row.type)

  if (!usesProduct(row.type)) {
    return (
      <div className="health-event__application">
        <TextField
          label={general ? 'Detalle' : 'Detalle (opcional)'}
          placeholder={general ? 'Corral o instalación, producto usado…' : undefined}
          maxLength={1000}
          value={row.notes}
          onChange={text('notes')}
        />
      </div>
    )
  }

  const selected = products.find((p) => p.id === row.productId)
  const options = products.filter(
    (p) => p.id === row.productId || (p.isActive && (!species || (species === 'SHEEP' ? p.forSheep : p.forGoats))),
  )

  return (
    <div className="health-event__application">
      {index !== null && (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="muted small">Producto {index}</span>
          {removable && (
            <button type="button" className="icon-btn icon-btn--danger" title="Quitar producto" onClick={onRemove}>
              <Icon name="close" />
            </button>
          )}
        </div>
      )}
      <div className="grid-2">
        <SelectField
          label="Producto"
          value={row.productId}
          hint={
            selected
              ? selected.meatWithdrawalDays > 0
                ? `Retiro de carne: ${selected.meatWithdrawalDays} días.`
                : 'Sin retiro de carne.'
              : species
                ? 'Solo productos activos autorizados para la especie.'
                : undefined
          }
          onChange={(e) => onPickProduct(e.target.value)}
        >
          <option value="">Sin producto</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {!p.isActive ? ' (inactivo)' : ''}
            </option>
          ))}
        </SelectField>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'nowrap' }}>
          <TextField
            label="Dosis"
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            value={row.doseQuantity}
            onChange={text('doseQuantity')}
            className="flex-1"
          />
          <SelectField
            label="Unidad"
            className="visually-hidden-label"
            value={row.doseUnit}
            onChange={(e) => onChange({ doseUnit: e.target.value as DoseUnit | '' })}
          >
            <option value="">{selected?.doseUnit ? `(${DOSE_UNIT_LABELS[selected.doseUnit]})` : 'Unidad'}</option>
            {(Object.keys(DOSE_UNIT_LABELS) as DoseUnit[]).map((u) => (
              <option key={u} value={u}>
                {DOSE_UNIT_LABELS[u]}
              </option>
            ))}
          </SelectField>
        </div>
        <SelectField
          label="Vía"
          value={row.route}
          onChange={(e) => onChange({ route: e.target.value as AdministrationRoute | '' })}
        >
          <option value="">
            {selected?.defaultRoute ? `Habitual del producto (${ROUTE_LABELS[selected.defaultRoute]})` : 'Sin especificar'}
          </option>
          {(Object.keys(ROUTE_LABELS) as AdministrationRoute[]).map((r) => (
            <option key={r} value={r}>
              {ROUTE_LABELS[r]}
            </option>
          ))}
        </SelectField>
        <TextField label="Lote del producto" maxLength={50} value={row.productBatch} onChange={text('productBatch')} />
        <TextField
          label="Enfermedad u objetivo"
          placeholder="Clostridiosis, parásitos…"
          maxLength={150}
          value={row.targetCondition}
          onChange={text('targetCondition')}
        />
        <TextField
          label="Próxima dosis o refuerzo"
          type="date"
          min={appliedAt || undefined}
          hint={row.nextDoseAt ? `Recordatorio el ${formatDate(row.nextDoseAt)}.` : 'Aparecerá en los recordatorios.'}
          value={row.nextDoseAt}
          onChange={text('nextDoseAt')}
        />
        <TextField
          label="Costo"
          type="number"
          inputMode="decimal"
          min={0}
          step={0.01}
          value={row.cost}
          onChange={text('cost')}
        />
        <TextField label="Observación" maxLength={1000} value={row.notes} onChange={text('notes')} />
      </div>
    </div>
  )
}
