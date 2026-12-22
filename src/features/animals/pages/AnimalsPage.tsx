import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Can, useAuth } from '@/features/auth'
import { ExportExcelButton } from '@/features/exports'
import { ReviewFlag } from '@/features/reviews'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { formatAge, formatBs } from '@/shared/lib/format'
import { Alert, Button, Icon, PageHeader, Pagination, SelectField, Spinner, Tabs } from '@/shared/ui'
import { AnimalFlags, AnimalStatusBadge } from '../components/AnimalBadges'
import { AnimalThumb } from '../components/AnimalThumb'
import { GeneticCategoryText } from '../components/GeneticCategory'
import { useAnimals } from '../hooks/useAnimals'
import { useBreeds, useColors } from '../hooks/useCatalogs'
import { ANIMALS_ROUTES } from '../routes'
import {
  AGE_STAGE_LABELS,
  ANIMAL_STATUS_LABELS,
  GENETIC_CATEGORY_LABELS,
  SEX_LABELS,
  SPECIES_LABELS,
  type AgeStage,
  type AnimalStatus,
  type AnimalSummary,
  type GeneticCategory,
  type PlacementFilterValue,
  type Sex,
  type Species,
} from '../types/animal.types'
import './animals.css'

const PAGE_SIZE = 20
/** La API acepta de 0 a 600 meses. */
const MAX_AGE_MONTHS = 600

/** "" → sin filtro; un entero de 0 a 600 → meses. Otro valor: inválido (null). */
function parseMonths(value: string): number | undefined | null {
  if (value.trim() === '') return undefined
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= MAX_AGE_MONTHS ? n : null
}

type View = 'cabana' | 'externos'

interface AnimalsPageProps {
  /**
   * Filtros por ubicación y lote actuales. Los aporta la feature `locations` desde el router,
   * para que `animals` no dependa de ella.
   */
  placementFilter?: (value: PlacementFilterValue, onChange: (value: PlacementFilterValue) => void) => ReactNode
  /** Acción sobre los animales seleccionados (p. ej. Mover). Sin ella no hay selección múltiple. */
  selectionAction?: (selected: AnimalSummary[], clearSelection: () => void) => ReactNode
}

/** Filtro de ubicación inicial desde la URL: ?ubicacion=, ?lote= o ?sinUbicar=1. */
function placementFromUrl(params: URLSearchParams): PlacementFilterValue {
  if (params.get('sinUbicar') === '1') return { unplaced: true }
  return { locationId: params.get('ubicacion') ?? undefined, groupId: params.get('lote') ?? undefined }
}

export function AnimalsPage({ placementFilter, selectionAction }: AnimalsPageProps = {}) {
  const navigate = useNavigate()
  // La vista (cabaña / externos) vive en la URL para poder volver a ella desde la ficha.
  const [searchParams, setSearchParams] = useSearchParams()
  const view: View = searchParams.get('vista') === 'externos' ? 'externos' : 'cabana'
  const isExternal = view === 'externos'
  const { can } = useAuth()
  // El precio es reservado: la API solo lo envía a quien tiene permiso para verlo.
  const showPrice = !isExternal && (can(PERMISSIONS.ANIMALS_READ_PRICE) || can(PERMISSIONS.ANIMALS_SET_PRICE))

  const [search, setSearch] = useState('')
  // Por defecto, el inventario actual (vivos).
  const [status, setStatus] = useState<AnimalStatus | ''>('ALIVE')
  const [species, setSpecies] = useState<Species | ''>('')
  const [sex, setSex] = useState<Sex | ''>('')
  const [breedId, setBreedId] = useState('')
  const [colorId, setColorId] = useState('')
  const [category, setCategory] = useState<GeneticCategory | ''>('')
  const [onlyExceptions, setOnlyExceptions] = useState(false)
  const [ageStage, setAgeStage] = useState<AgeStage | ''>('')
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [placement, setPlacement] = useState<PlacementFilterValue>(() => placementFromUrl(searchParams))
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Map<string, AnimalSummary>>(new Map())
  const selectable = !isExternal && !!selectionAction
  const showPlacement = !isExternal
  const debouncedSearch = useDebouncedValue(search, 300)
  const minAgeMonths = parseMonths(useDebouncedValue(minAge, 400))
  const maxAgeMonths = parseMonths(useDebouncedValue(maxAge, 400))
  // Se avisa antes de consultar (la API respondería 400).
  const ageError =
    minAgeMonths === null || maxAgeMonths === null
      ? `La edad va en meses enteros, de 0 a ${MAX_AGE_MONTHS}.`
      : minAgeMonths !== undefined && maxAgeMonths !== undefined && minAgeMonths > maxAgeMonths
        ? 'La edad «desde» no puede ser mayor que «hasta».'
        : null
  // Con un rango inválido no se consulta (y no se muestran resultados viejos).
  const ageBlocked = !isExternal && ageError !== null

  const { data: breeds } = useBreeds(species ? { species } : {})
  const { data: colors } = useColors()
  const { data, isPending, isError, error, isFetching } = useAnimals(
    {
      isExternal,
      search: debouncedSearch || undefined,
      status: isExternal ? undefined : status || undefined,
      species: species || undefined,
      sex: sex || undefined,
      breedId: breedId || undefined,
      colorId: colorId || undefined,
      geneticCategory: category || undefined,
      identifierException: onlyExceptions || undefined,
      ...(isExternal ? {} : placement),
      // Los externos no tienen edad en la cabaña: los filtros de edad solo van en la vista principal.
      ...(isExternal || ageBlocked
        ? {}
        : {
            ageStage: ageStage || undefined,
            minAgeMonths: minAgeMonths ?? undefined,
            maxAgeMonths: maxAgeMonths ?? undefined,
          }),
      page,
      limit: PAGE_SIZE,
    },
    { enabled: !ageBlocked },
  )

  /** Envuelve un setter para volver a la página 1 al cambiar un filtro. */
  const filter =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  const clearSelection = () => setSelected(new Map())
  const pageSelectable = data?.items.filter((a) => a.status === 'ALIVE') ?? []
  const allOnPageSelected = pageSelectable.length > 0 && pageSelectable.every((a) => selected.has(a.id))

  function toggleAnimal(animal: AnimalSummary) {
    setSelected((current) => {
      const next = new Map(current)
      if (next.has(animal.id)) next.delete(animal.id)
      else next.set(animal.id, animal)
      return next
    })
  }

  function togglePage() {
    setSelected((current) => {
      const next = new Map(current)
      for (const a of pageSelectable) {
        if (allOnPageSelected) next.delete(a.id)
        else next.set(a.id, a)
      }
      return next
    })
  }

  const columnCount = 5 + (isExternal ? 0 : 1) + (showPlacement ? 2 : 0) + (showPrice ? 1 : 0) + (selectable ? 1 : 0)

  return (
    <>
      <PageHeader
        eyebrow="Ganado"
        title="Animales"
        description="Inventario de ovinos y caprinos de la cabaña, con su genealogía y fotos."
        actions={
          <>
            <ExportExcelButton />
            <Can permissions={[PERMISSIONS.ANIMAL_CATALOGS_MANAGE]}>
              <Button variant="secondary" icon="palette" onClick={() => navigate(ANIMALS_ROUTES.catalogs)}>
                Razas y colores
              </Button>
            </Can>
            <Can permissions={[PERMISSIONS.ANIMALS_CREATE]}>
              <Button
                variant="secondary"
                icon="external"
                onClick={() => navigate(`${ANIMALS_ROUTES.create}?externo=1`)}
              >
                Reproductor externo
              </Button>
              <Button icon="plus" onClick={() => navigate(ANIMALS_ROUTES.create)}>
                Registrar animal
              </Button>
            </Can>
          </>
        }
      />

      <Tabs
        label="Tipo de animal"
        tabs={[
          { id: 'cabana', label: 'De la cabaña', icon: 'animal' },
          { id: 'externos', label: 'Reproductores externos', icon: 'external' },
        ]}
        value={view}
        onChange={(next) => {
          setSearchParams(next === 'externos' ? { vista: 'externos' } : {}, { replace: true })
          setPage(1)
          clearSelection()
        }}
      />

      <div className="toolbar">
        <div className="input-icon toolbar__search">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Buscar por arete, nombre, ABSID o registro externo"
            aria-label="Buscar animales"
            value={search}
            onChange={(e) => filter(setSearch)(e.target.value)}
          />
        </div>
        {!isExternal && (
          <SelectField
            label="Estado"
            className="visually-hidden-label"
            value={status}
            onChange={(e) => filter(setStatus)(e.target.value as AnimalStatus | '')}
          >
            <option value="ALIVE">Inventario actual (vivos)</option>
            <option value="">Todos los estados</option>
            {(Object.keys(ANIMAL_STATUS_LABELS) as AnimalStatus[])
              .filter((s) => s !== 'ALIVE')
              .map((s) => (
                <option key={s} value={s}>
                  {ANIMAL_STATUS_LABELS[s]}
                </option>
              ))}
          </SelectField>
        )}
        <SelectField
          label="Especie"
          className="visually-hidden-label"
          value={species}
          onChange={(e) => {
            filter(setSpecies)(e.target.value as Species | '')
            setBreedId('') // la raza depende de la especie
          }}
        >
          <option value="">Ovinos y caprinos</option>
          {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
            <option key={s} value={s}>
              {SPECIES_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sexo"
          className="visually-hidden-label"
          value={sex}
          onChange={(e) => filter(setSex)(e.target.value as Sex | '')}
        >
          <option value="">Machos y hembras</option>
          <option value="MALE">Machos</option>
          <option value="FEMALE">Hembras</option>
        </SelectField>
        <SelectField
          label="Raza"
          className="visually-hidden-label"
          value={breedId}
          onChange={(e) => filter(setBreedId)(e.target.value)}
        >
          <option value="">Todas las razas</option>
          {breeds?.map((breed) => (
            <option key={breed.id} value={breed.id}>
              {breed.name}
              {!species && ` (${SPECIES_LABELS[breed.species]})`}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Color"
          className="visually-hidden-label"
          value={colorId}
          onChange={(e) => filter(setColorId)(e.target.value)}
        >
          <option value="">Todos los colores</option>
          {colors?.map((color) => (
            <option key={color.id} value={color.id}>
              {color.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Categoría genética"
          className="visually-hidden-label"
          value={category}
          onChange={(e) => filter(setCategory)(e.target.value as GeneticCategory | '')}
        >
          <option value="">Todas las categorías</option>
          {(Object.keys(GENETIC_CATEGORY_LABELS) as GeneticCategory[]).map((c) => (
            <option key={c} value={c}>
              {GENETIC_CATEGORY_LABELS[c]}
            </option>
          ))}
        </SelectField>
        {!isExternal && (
          <SelectField
            label="Etapa por edad"
            className="visually-hidden-label"
            value={ageStage}
            onChange={(e) => filter(setAgeStage)(e.target.value as AgeStage | '')}
          >
            <option value="">Todas las edades</option>
            {(Object.keys(AGE_STAGE_LABELS) as AgeStage[]).map((s) => (
              <option key={s} value={s}>
                {AGE_STAGE_LABELS[s]}
              </option>
            ))}
          </SelectField>
        )}
        {!isExternal && (
          <div className="toolbar__range animals-age-range" title="Meses cumplidos, ambos incluidos">
            <label>
              <span>Edad desde</span>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_AGE_MONTHS}
                step={1}
                placeholder="meses"
                aria-label="Edad desde (meses)"
                value={minAge}
                onChange={(e) => filter(setMinAge)(e.target.value)}
              />
            </label>
            <label>
              <span>hasta</span>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_AGE_MONTHS}
                step={1}
                placeholder="meses"
                aria-label="Edad hasta (meses)"
                value={maxAge}
                onChange={(e) => filter(setMaxAge)(e.target.value)}
              />
            </label>
          </div>
        )}
        {!isExternal &&
          placementFilter?.(placement, (value) => {
            filter(setPlacement)(value)
            // "Sin ubicar" muestra el inventario actual: los que salieron no se ubican.
            if (value.unplaced) setStatus('ALIVE')
          })}
        <label className="checkbox toolbar__check">
          <input
            type="checkbox"
            checked={onlyExceptions}
            onChange={(e) => filter(setOnlyExceptions)(e.target.checked)}
          />
          <span>Solo casos especiales</span>
        </label>
      </div>

      {ageBlocked && <Alert tone="error">{ageError}</Alert>}
      {!isExternal && (ageStage || minAge || maxAge) && !ageBlocked && (
        <p className="muted small" style={{ margin: '-6px 0 12px' }}>
          Edad a hoy (o a la fecha de salida, si el animal salió). Los animales sin fecha de nacimiento no aparecen.{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              filter(setAgeStage)('')
              setMinAge('')
              setMaxAge('')
            }}
          >
            Quitar filtro de edad
          </button>
        </p>
      )}

      {!isExternal && placement.unplaced && (
        <Alert tone="info">
          Animales sin ubicación ni lote. {selectable && 'Selecciónelos por grupos y use «Mover» para ubicarlos.'}
        </Alert>
      )}

      {selectable && selected.size > 0 && (
        <div className="selection-bar" role="status">
          <span>
            <strong>{selected.size}</strong> seleccionado(s)
            {selected.size > (data?.items.filter((a) => selected.has(a.id)).length ?? 0) && (
              <span className="muted small"> (incluye otras páginas)</span>
            )}
          </span>
          <div className="row">
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              Quitar selección
            </Button>
            {selectionAction([...selected.values()], clearSelection)}
          </div>
        </div>
      )}

      {isPending && !ageBlocked && <Spinner />}
      {isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}

      {data && !ageBlocked && (
        <>
          <div className="table-wrap" aria-busy={isFetching}>
            <table className="table">
              <thead>
                <tr>
                  {selectable && (
                    <th className="table__check">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar los animales vivos de esta página"
                        checked={allOnPageSelected}
                        disabled={pageSelectable.length === 0}
                        onChange={togglePage}
                      />
                    </th>
                  )}
                  <th>Animal</th>
                  <th>Especie / raza</th>
                  <th>Sexo</th>
                  <th>Edad</th>
                  <th>Categoría</th>
                  {showPlacement && <th>Corral</th>}
                  {showPlacement && <th>Lote</th>}
                  {!isExternal && <th>Estado</th>}
                  {showPrice && <th style={{ textAlign: "right" }}>Precio</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={columnCount} className="table__empty">
                      <div className="empty">
                        <Icon name="animal" size={28} />
                        {isExternal
                          ? 'No hay reproductores externos que coincidan con los filtros.'
                          : 'No hay animales que coincidan con los filtros.'}
                      </div>
                    </td>
                  </tr>
                )}
                {data.items.map((animal) => (
                  <tr
                    key={animal.id}
                    className={`is-clickable${selected.has(animal.id) ? ' is-selected' : ''}`}
                    onClick={() => navigate(ANIMALS_ROUTES.detail(animal.id))}
                  >
                    {selectable && (
                      <td className="table__check" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${animal.earTag ?? animal.name ?? 'animal'}`}
                          title={animal.status === 'ALIVE' ? undefined : 'Solo se pueden elegir animales vivos de la cabaña'}
                          checked={selected.has(animal.id)}
                          disabled={animal.status !== 'ALIVE'}
                          onChange={() => toggleAnimal(animal)}
                        />
                      </td>
                    )}
                    <td>
                      <div className="person">
                        <AnimalThumb photo={animal.primaryPhoto} species={animal.species} />
                        <div>
                          <Link
                            to={ANIMALS_ROUTES.detail(animal.id)}
                            className="table__primary"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {animal.earTag ?? <span className="muted">Sin arete</span>}
                          </Link>
                          <div className="row" style={{ gap: 4 }}>
                            {animal.name && <span className="muted small">{animal.name}</span>}
                            <AnimalFlags
                              isExternal={false}
                              identifierException={animal.identifierException}
                            />
                            <ReviewFlag entityType="ANIMAL" entityId={animal.id} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {SPECIES_LABELS[animal.species]}
                      <div className="muted small">{animal.breed.name}</div>
                    </td>
                    <td>{SEX_LABELS[animal.sex]}</td>
                    <td className="nowrap">{formatAge(animal.birthDate)}</td>
                    <td>
                      <GeneticCategoryText
                        category={animal.geneticCategory}
                        confirmed={animal.geneticCategoryConfirmed}
                        long
                      />
                    </td>
                    {showPlacement && (
                      <td>{animal.placement?.location?.name ?? <span className="muted">—</span>}</td>
                    )}
                    {showPlacement && <td>{animal.placement?.group?.name ?? <span className="muted">—</span>}</td>}
                    {!isExternal && (
                      <td>
                        <AnimalStatusBadge status={animal.status} />
                      </td>
                    )}
                    {showPrice && (
                      <td className="nowrap" style={{ textAlign: "right" }}>
                        {animal.price === null || animal.price === undefined ? (
                          <span className="muted">—</span>
                        ) : (
                          formatBs(animal.price)
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.page}
            limit={data.limit}
            total={data.total}
            noun={isExternal ? 'reproductor(es)' : 'animal(es)'}
            onChange={setPage}
          />
        </>
      )}
    </>
  )
}
