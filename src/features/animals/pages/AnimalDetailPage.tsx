import { useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useAuth } from '@/features/auth'
import { ReviewBanner } from '@/features/reviews'
import { getErrorMessage } from '@/shared/api/api-error'
import { PERMISSIONS } from '@/shared/config/permissions'
import { formatBs, formatDate, formatDateTime, formatKg } from '@/shared/lib/format'
import {
  Alert,
  BackLink as SharedBackLink,
  Badge,
  Button,
  ConfirmDialog,
  DataItem,
  PageHeader,
  Spinner,
  Tabs,
  useToast,
  type IconName,
} from '@/shared/ui'
import { AnimalFlags, AnimalStatusBadge } from '../components/AnimalBadges'
import { NameDuplicateBadge } from '../components/NameDuplicate'
import { AnimalThumb } from '../components/AnimalThumb'
import { CertificateCard } from '../components/CertificateCard'
import { ChangeAnimalStatusDialog } from '../components/ChangeAnimalStatusDialog'
import { Genealogy } from '../components/Genealogy'
import { GeneticCategoryCard, GeneticCategoryText } from '../components/GeneticCategory'
import { IssueCertificateButton } from '../components/IssueCertificateButton'
import { PhotoGallery } from '../components/photos/PhotoGallery'
import { WeighingsPanel } from '../components/weighings/WeighingsPanel'
import { useAnimal, useDeleteAnimal } from '../hooks/useAnimals'
import {
  formatAgeStage,
  formatAgeSummary,
  formatAgeValue,
  formatPeak,
  formatPeakRange,
  formatShowCategory,
} from '../lib/animal-age'
import { animalLabel } from '../lib/animal-label'
import { ANIMALS_ROUTES } from '../routes'
import {
  ADJUSTMENT_METHOD_LABELS,
  ANIMAL_STATUS_LABELS,
  DEATH_CAUSE_LABELS,
  DENTITION_LABELS,
  ENTRY_ORIGIN_LABELS,
  SEX_LABELS,
  SPECIES_LABELS,
  type AdjustedWeight,
  type AnimalDetail,
} from '../types/animal.types'
import './animals.css'

/**
 * Pestaña que otro módulo agrega a la ficha (p. ej. Sanidad). Se inyecta desde el router
 * para que `animals` no dependa de esos módulos.
 */
export interface AnimalExtraTab {
  id: string
  label: string
  icon: IconName
  render(animal: AnimalDetail): ReactNode
  /** Por defecto, visible. */
  visible?(animal: AnimalDetail): boolean
}

const BASE_TABS = ['datos', 'pesajes', 'genealogia', 'fotos']

interface AnimalDetailPageProps {
  extraTabs?: AnimalExtraTab[]
  /** Bloques que otros módulos agregan al final de la pestaña "Datos" (p. ej. controles justificados). */
  dataSections?: (animal: AnimalDetail) => ReactNode
  /** Línea extra de la cabecera (p. ej. corral y lote actuales). */
  headerInfo?: (animal: AnimalDetail) => ReactNode
  /** Botones extra de la cabecera (p. ej. Mover). */
  headerActions?: (animal: AnimalDetail) => ReactNode
  /** Ir a registrar la venta. Con ella, "Registrar salida" ya no ofrece "Vendido". */
  onSell?: (animal: AnimalDetail) => void
  /**
   * Enlace a la venta vigente del animal. Con ella no se puede corregir la salida a mano (la API
   * responde 409): hay que anular la venta.
   */
  saleLink?: ReactNode
}

export function AnimalDetailPage({
  extraTabs = [],
  dataSections,
  headerInfo,
  headerActions,
  onSell,
  saleLink,
}: AnimalDetailPageProps) {
  const { animalId } = useParams()
  const { data: animal, isPending, isError, error } = useAnimal(animalId)

  if (isError) {
    return (
      <>
        <BackLink />
        <Alert tone="error">{getErrorMessage(error)}</Alert>
      </>
    )
  }
  if (isPending) return <Spinner />
  return (
    <AnimalDetailView
      animal={animal}
      extraTabs={extraTabs}
      dataSections={dataSections}
      headerInfo={headerInfo}
      headerActions={headerActions}
      onSell={onSell}
      saleLink={saleLink}
    />
  )
}

function BackLink({ external }: { external?: boolean }) {
  return (
    <SharedBackLink to={external ? `${ANIMALS_ROUTES.list}?vista=externos` : ANIMALS_ROUTES.list}>
      {external ? 'Reproductores externos' : 'Animales'}
    </SharedBackLink>
  )
}

function AnimalDetailView({
  animal,
  extraTabs,
  dataSections,
  headerInfo,
  headerActions,
  onSell,
  saleLink,
}: Omit<AnimalDetailPageProps, 'extraTabs'> & { animal: AnimalDetail; extraTabs: AnimalExtraTab[] }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const remove = useDeleteAnimal()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState<'status' | 'delete' | null>(null)

  const visibleExtra = extraTabs.filter((t) => t.visible?.(animal) ?? true)
  const requested = searchParams.get('tab') ?? 'datos'
  const tab = [...BASE_TABS, ...visibleExtra.map((t) => t.id)].includes(requested) ? requested : 'datos'
  const setTab = (next: string) => setSearchParams(next === 'datos' ? {} : { tab: next }, { replace: true })
  const meatWithdrawal = animal.withdrawal?.meat ?? null
  const milkWithdrawal = animal.withdrawal?.milk ?? null

  const alive = animal.status === 'ALIVE'
  const canChangeStatus = can(PERMISSIONS.ANIMALS_CHANGE_STATUS) && !animal.isExternal

  return (
    <>
      <PageHeader
        eyebrow={<BackLink external={animal.isExternal} />}
        title={
          <span className="person">
            <AnimalThumb photo={animal.primaryPhoto} species={animal.species} size="lg" />
            <span>
              {animalLabel(animal)}
              <span className="row" style={{ marginTop: 8, gap: 6 }}>
                {!animal.isExternal && <AnimalStatusBadge status={animal.status} />}
                <AnimalFlags isExternal={animal.isExternal} identifierException={animal.identifierException} />
                <NameDuplicateBadge animals={animal.nameDuplicates ?? []} />
                <span className="muted small" style={{ fontWeight: 600 }}>
                  {SPECIES_LABELS[animal.species]} · {animal.breed.name} · {SEX_LABELS[animal.sex]}
                  {' · '}
                  {formatAgeSummary(animal.age, animal.species, hasLeft(animal))}
                </span>
              </span>
              {headerInfo && <span className="row" style={{ marginTop: 6 }}>{headerInfo(animal)}</span>}
            </span>
          </span>
        }
        actions={
          <>
            {can(PERMISSIONS.ANIMALS_UPDATE) && (
              <Button variant="secondary" icon="edit" onClick={() => navigate(ANIMALS_ROUTES.edit(animal.id))}>
                Editar
              </Button>
            )}
            {can(PERMISSIONS.ANIMALS_ISSUE_CERTIFICATE) && !animal.isExternal && (
              <IssueCertificateButton animal={animal} />
            )}
            {headerActions?.(animal)}
            {canChangeStatus && alive && (
              <Button variant="secondary" icon="exit" onClick={() => setDialog('status')}>
                Registrar salida
              </Button>
            )}
            {can(PERMISSIONS.ANIMALS_DELETE) && (
              <Button
                variant="ghost"
                icon="trash"
                aria-label="Eliminar animal"
                title="Eliminar animal"
                onClick={() => {
                  remove.reset()
                  setDialog('delete')
                }}
              />
            )}
          </>
        }
      />

      <div className="stack" style={{ marginBottom: 18 }}>
        <ReviewBanner entityType="ANIMAL" entityId={animal.id} />
        {!alive && !animal.isExternal && (
          <div className="status-banner" role="status">
            <div>
              <strong>{ANIMAL_STATUS_LABELS[animal.status]}</strong>
              {animal.statusDate && <> el {formatDate(animal.statusDate)}</>}
              {animal.status === 'DEAD' && (
                <> · Causa: {animal.deathCause ? DEATH_CAUSE_LABELS[animal.deathCause] : 'sin registrar'}</>
              )}
              {animal.statusReason && <div>{animal.statusReason}</div>}
            </div>
            {saleLink}
            {canChangeStatus && !saleLink && (
              <Button variant="secondary" size="sm" onClick={() => setDialog('status')}>
                Corregir: volver a Vivo
              </Button>
            )}
          </div>
        )}
        {meatWithdrawal && (
          <Alert tone="error">
            <strong>Período de retiro de carne:</strong> no se puede faenar hasta el{' '}
            <strong>{formatDate(meatWithdrawal.endsOn)}</strong> ({meatWithdrawal.productName}, aplicado el{' '}
            {formatDate(meatWithdrawal.appliedAt)}).
          </Alert>
        )}
        {milkWithdrawal && (
          <Alert tone="warning">
            <strong>Retiro de leche</strong> hasta el {formatDate(milkWithdrawal.endsOn)} (
            {milkWithdrawal.productName}).
          </Alert>
        )}
        {animal.identifierException && (
          <Alert tone="warning">
            <strong>Caso especial:</strong> arete o registro ABSID repetido.
            {animal.identifierExceptionReason && <> Motivo: {animal.identifierExceptionReason}</>}
          </Alert>
        )}
      </div>

      <Tabs
        label="Secciones del animal"
        tabs={[
          { id: 'datos', label: 'Datos', icon: 'tag' },
          ...(animal.isExternal ? [] : [{ id: 'pesajes', label: 'Pesajes', icon: 'activity' as const }]),
          { id: 'genealogia', label: 'Genealogía y crías', icon: 'tree' },
          { id: 'fotos', label: 'Fotos', icon: 'camera' },
          ...visibleExtra.map(({ id, label, icon }) => ({ id, label, icon })),
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'datos' && (
        <div className="stack">
          <AnimalData animal={animal} />
          {dataSections?.(animal)}
        </div>
      )}
      {tab === 'genealogia' && <Genealogy animal={animal} />}
      {tab === 'fotos' && <PhotoGallery animal={animal} />}
      {tab === 'pesajes' && <WeighingsPanel animal={animal} />}
      {visibleExtra.find((t) => t.id === tab)?.render(animal)}

      <ChangeAnimalStatusDialog
        open={dialog === 'status'}
        animal={animal}
        onClose={() => setDialog(null)}
        onSell={onSell && (() => onSell(animal))}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Eliminar animal"
        message={
          <>
            Eliminar es solo para registros <strong>cargados por error</strong>. Si el animal murió,
            se vendió, se faenó o se regaló, use <em>Registrar salida</em>: conserva su historial.
            No se puede eliminar un animal con crías registradas.
          </>
        }
        confirmLabel="Eliminar registro"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          remove.mutate(animal.id, {
            onSuccess: () => {
              toast.show(`${animalLabel(animal)} eliminado`)
              navigate(ANIMALS_ROUTES.list, { replace: true })
            },
          })
        }
      />
    </>
  )
}

function AnimalData({ animal }: { animal: AnimalDetail }) {
  return (
    <div className="stack">
      <Card title="Identificación">
        <DataItem label="Arete" value={animal.earTag} />
        <DataItem label="Nombre" value={animal.name} />
        <DataItem label="Especie" value={SPECIES_LABELS[animal.species]} />
        <DataItem label="Raza" value={animal.breed.name} />
        <DataItem label="Sexo" value={SEX_LABELS[animal.sex]} />
        <DataItem label="Color" value={animal.color?.name} />
        <DataItem
          label="Categoría genética"
          value={
            animal.geneticCategory && (
              <GeneticCategoryText
                category={animal.geneticCategory}
                confirmed={animal.geneticCategoryConfirmed}
                long
              />
            )
          }
        />
      </Card>

      <Card title="Registros">
        {/* El registro externo de un reproductor externo es su ABSID: se muestra uno u otro. */}
        {animal.isExternal ? (
          <DataItem label="Registro externo ABSID" value={animal.externalRegistry} />
        ) : (
          <DataItem label="Registro ABSID" value={animal.absidRegistry} />
        )}
      </Card>

      <GeneticCategoryCard animal={animal} />

      <Card title="Nacimiento y pesos">
        <DataItem label="Fecha de nacimiento" value={animal.birthDate && formatDate(animal.birthDate)} />
        <AgeItems animal={animal} />
        <DataItem label="Peso al nacer" value={animal.birthWeightKg !== null && formatKg(animal.birthWeightKg)} />
        <DataItem
          label="Destete"
          value={
            animal.weaningWeightKg !== null &&
            `${formatKg(animal.weaningWeightKg)}${animal.weaningDate ? ` · ${formatDate(animal.weaningDate)}` : ''}`
          }
        />
        <DataItem
          label="Último pesaje"
          value={
            animal.lastWeighing &&
            `${formatKg(animal.lastWeighing.weightKg)} · ${formatDate(animal.lastWeighing.weighedAt)}`
          }
        />
      </Card>

      {animal.growth && <GrowthCard animal={animal} />}

      {animal.isExternal ? (
        <Card title="Procedencia">
          <DataItem label="Cabaña o centro de origen" value={animal.sourceFarm} />
        </Card>
      ) : (
        <Card title="Ingreso a la cabaña">
          <DataItem label="Origen" value={animal.entryOrigin && ENTRY_ORIGIN_LABELS[animal.entryOrigin]} />
          <DataItem label="Fecha de ingreso" value={animal.entryDate && formatDate(animal.entryDate)} />
          <DataItem label="Cabaña de procedencia" value={animal.sourceFarm} />
        </Card>
      )}

      <CertificateCard animal={animal} />

      {/* La API solo incluye el precio a quien tiene permiso para verlo. */}
      {!animal.isExternal && 'price' in animal && (
        <Card title="Precio">
          <DataItem
            label="Valorización"
            value={
              animal.price === null || animal.price === undefined ? (
                <span className="muted">Sin precio</span>
              ) : (
                formatBs(animal.price)
              )
            }
          />
        </Card>
      )}

      {animal.notes && (
        <section className="card">
          <header className="card__header">
            <h2>Observaciones</h2>
          </header>
          <div className="card__body">
            <p className="m-0" style={{ whiteSpace: 'pre-wrap' }}>
              {animal.notes}
            </p>
          </div>
        </section>
      )}

      <Card title="Registro">
        <DataItem label="Creado" value={formatDateTime(animal.createdAt)} />
        <DataItem label="Última modificación" value={formatDateTime(animal.updatedAt)} />
        {animal.isExternal && <DataItem label="Tipo" value={<Badge tone="accent">Reproductor externo</Badge>} />}
      </Card>
    </div>
  )
}

/** El animal salió de la cabaña: su edad es a la fecha de salida. */
function hasLeft(animal: AnimalDetail) {
  return !animal.isExternal && animal.status !== 'ALIVE'
}

/** Edad y clasificación tal como las calcula la API (campo `age`). */
function AgeItems({ animal }: { animal: AnimalDetail }) {
  const { age } = animal
  if (!age) return <DataItem label="Edad" value={<span className="muted">Edad desconocida</span>} />
  const left = hasLeft(animal)
  return (
    <>
      <DataItem
        label={left ? 'Edad al salir' : 'Edad'}
        value={`${formatAgeValue(age)}${left ? ` (al ${formatDate(age.at)})` : ''}`}
      />
      <DataItem label="Etapa" value={formatAgeStage(age, animal.species)} />
      <DataItem label="Categoría de pista" value={formatShowCategory(age)} />
      <DataItem label="Dentición esperada" value={DENTITION_LABELS[age.expectedDentition]} />
    </>
  )
}

/** Pesos ajustados a 90/180/365 días y ganancias diarias (campo `growth`). */
function GrowthCard({ animal }: { animal: AnimalDetail }) {
  const growth = animal.growth!
  return (
    <Card title="Crecimiento">
      <DataItem label="Peso al nacer" value={growth.birthWeightKg !== null && formatKg(growth.birthWeightKg)} />
      <DataItem label="Ajustado al destete (90 días)" value={<AdjustedWeightValue weight={growth.weaning} />} />
      <DataItem label="Ajustado a 6 meses (180 días)" value={<AdjustedWeightValue weight={growth.sixMonths} />} />
      <DataItem label="Ajustado al año (365 días)" value={<AdjustedWeightValue weight={growth.yearling} />} />
      <DataItem
        label="Ganancia antes del destete"
        value={growth.preWeaningDailyGainG !== null && `${growth.preWeaningDailyGainG} g/día`}
      />
      <DataItem
        label="Ganancia del destete a los 6 meses"
        value={growth.postWeaningDailyGainG !== null && `${growth.postWeaningDailyGainG} g/día`}
      />
      <DataItem
        label="Pico de crecimiento"
        value={
          growth.peak ? (
            <span title={formatPeakRange(growth.peak)}>{formatPeak(growth.peak)}</span>
          ) : (
            <span className="muted" title="Hacen falta al menos dos pesajes">
              —
            </span>
          )
        }
      />
    </Card>
  )
}

const METHOD_SHORT: Record<AdjustedWeight['method'], string> = {
  EXACT: 'pesado',
  INTERPOLATED: 'interpolado',
  PROJECTED: 'proyectado',
}

function AdjustedWeightValue({ weight }: { weight: AdjustedWeight | null }) {
  if (!weight) return <span className="muted">—</span>
  return (
    <>
      {formatKg(weight.weightKg)}{' '}
      <span className="muted small" title={ADJUSTMENT_METHOD_LABELS[weight.method]}>
        ({METHOD_SHORT[weight.method]})
      </span>
    </>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <header className="card__header">
        <h2>{title}</h2>
      </header>
      <div className="card__body">
        <dl className="data-list">{children}</dl>
      </div>
    </section>
  )
}
