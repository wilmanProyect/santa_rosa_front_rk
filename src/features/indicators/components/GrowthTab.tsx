import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ANIMALS_ROUTES, SEX_LABELS, animalLabel, type AdjustedWeight, type Sex, type Species } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate } from '@/shared/lib/format'
import { Alert, SelectField, Spinner } from '@/shared/ui'
import { useGrowthIndicators } from '../hooks/useIndicators'
import { formatNumber, formatWithUnit } from '../lib/indicators-format'
import {
  BIRTH_TYPE_LABELS,
  type GrowthAnimal,
  type GrowthIndicators,
  type GrowthStats,
  type NumberStats,
} from '../types/indicators.types'
import { ChartCard, StatTiles } from './charts'
import { DateRange, validateDateRange } from './DateRange'

/** Crecimiento de los animales nacidos en el período (la especie es obligatoria). */
export function GrowthTab({ species }: { species: Species }) {
  const [sex, setSex] = useState<Sex | ''>('')
  const [bornFrom, setBornFrom] = useState('')
  const [bornTo, setBornTo] = useState('')
  const invalid = validateDateRange(bornFrom, bornTo)
  const { data, isPending, isError, error, isFetching } = useGrowthIndicators(
    { species, sex: sex || undefined, bornFrom: bornFrom || undefined, bornTo: bornTo || undefined },
    !invalid,
  )

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <SelectField
          label="Sexo"
          className="visually-hidden-label"
          value={sex}
          onChange={(e) => setSex(e.target.value as Sex | '')}
        >
          <option value="">Ambos sexos</option>
          {(Object.keys(SEX_LABELS) as Sex[]).map((s) => (
            <option key={s} value={s}>
              {SEX_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <DateRange from={bornFrom} to={bornTo} onFromChange={setBornFrom} onToChange={setBornTo} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && <GrowthView data={data} busy={isFetching} />}
    </div>
  )
}

/** Promedio con la cantidad de animales que tienen el dato. */
function statTile(label: string, stats: NumberStats, unit: string, decimals = 1) {
  return {
    label,
    value: formatWithUnit(stats.mean, unit, decimals),
    detail:
      stats.n === 0
        ? 'sin datos'
        : `sobre ${stats.n} ${stats.n === 1 ? 'animal' : 'animales'} · ${formatNumber(stats.min, decimals)}–${formatNumber(stats.max, decimals)}`,
  }
}

function GrowthView({ data, busy }: { data: GrowthIndicators; busy: boolean }) {
  const { summary } = data
  return (
    <div className="stack" aria-busy={busy}>
      <p className="ind-period">
        {summary.animals} {summary.animals === 1 ? 'animal nacido' : 'animales nacidos'} del {formatDate(data.bornFrom)} al{' '}
        {formatDate(data.bornTo)}. Pesos ajustados a 90, 180 y 365 días; solo pesajes con balanza.
      </p>
      <StatTiles
        tiles={[
          statTile('Peso al nacer', summary.birthWeightKg, 'kg'),
          statTile('Destete (90 días)', summary.weaningWeightKg, 'kg'),
          statTile('6 meses (180 días)', summary.sixMonthsWeightKg, 'kg'),
          statTile('Al año (365 días)', summary.yearlingWeightKg, 'kg'),
          statTile('Ganancia antes del destete', summary.preWeaningDailyGainG, 'g/día', 0),
        ]}
      />

      <div className="ind-grid">
        <GroupTable
          title="Por sexo"
          firstColumn="Sexo"
          rows={data.bySex.map((r) => ({ key: r.sex, label: SEX_LABELS[r.sex], stats: r }))}
        />
        <GroupTable
          title="Por tipo de parto"
          firstColumn="Parto"
          rows={data.byBirthType.map((r) => ({ key: r.birthType, label: BIRTH_TYPE_LABELS[r.birthType], stats: r }))}
        />
      </div>

      <GroupTable
        title="Por padre"
        description="Ranking de padres por el peso al destete de sus crías."
        firstColumn="Padre"
        rows={data.bySire.map((r) => ({
          key: r.sire?.id ?? 'none',
          label: r.sire ? (
            <Link to={ANIMALS_ROUTES.detail(r.sire.id)} className="table__primary">
              {animalLabel(r.sire)}
            </Link>
          ) : (
            <span className="muted">Sin padre registrado</span>
          ),
          stats: r,
        }))}
      />

      <AnimalsTable animals={data.animals} />
    </div>
  )
}

/** Celda "promedio (n)". */
function StatCell({ stats, decimals = 1 }: { stats: NumberStats; decimals?: number }) {
  return (
    <td className="num" title={stats.n ? `${stats.n} con dato` : undefined}>
      {formatNumber(stats.mean, decimals)}
      {stats.n > 0 && <span className="muted small"> ({stats.n})</span>}
    </td>
  )
}

function GroupTable({
  title,
  description,
  firstColumn,
  rows,
}: {
  title: string
  description?: string
  firstColumn: string
  rows: { key: string; label: ReactNode; stats: GrowthStats }[]
}) {
  return (
    <ChartCard title={title} description={description ?? 'Promedios; entre paréntesis, animales con dato.'} flush>
      <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>{firstColumn}</th>
              <th className="num">Animales</th>
              <th className="num">Nacer (kg)</th>
              <th className="num">Destete (kg)</th>
              <th className="num">6 m (kg)</th>
              <th className="num">Año (kg)</th>
              <th className="num">g/día pre</th>
              <th className="num">g/día post</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="table__empty">
                  <div className="empty">Sin datos.</div>
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.label}</td>
                <td className="num">{r.stats.animals}</td>
                <StatCell stats={r.stats.birthWeightKg} />
                <StatCell stats={r.stats.weaningWeightKg} />
                <StatCell stats={r.stats.sixMonthsWeightKg} />
                <StatCell stats={r.stats.yearlingWeightKg} />
                <StatCell stats={r.stats.preWeaningDailyGainG} decimals={0} />
                <StatCell stats={r.stats.postWeaningDailyGainG} decimals={0} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  )
}

// ---------- Tabla de animales, ordenable ----------
type SortKey =
  | 'animal'
  | 'birthDate'
  | 'birthWeightKg'
  | 'weaning'
  | 'sixMonths'
  | 'yearling'
  | 'preWeaningDailyGainG'
  | 'postWeaningDailyGainG'

const SORT_VALUE: Record<SortKey, (a: GrowthAnimal) => string | number | null> = {
  animal: (a) => animalLabel(a).toLowerCase(),
  birthDate: (a) => a.birthDate,
  birthWeightKg: (a) => a.birthWeightKg,
  weaning: (a) => a.weaning?.weightKg ?? null,
  sixMonths: (a) => a.sixMonths?.weightKg ?? null,
  yearling: (a) => a.yearling?.weightKg ?? null,
  preWeaningDailyGainG: (a) => a.preWeaningDailyGainG,
  postWeaningDailyGainG: (a) => a.postWeaningDailyGainG,
}

const METHOD_MARK: Record<AdjustedWeight['method'], { mark: string; title: string }> = {
  EXACT: { mark: '', title: 'Pesado a esa edad' },
  INTERPOLATED: { mark: 'i', title: 'Interpolado entre dos pesajes' },
  PROJECTED: { mark: 'p', title: 'Proyectado desde el peso al nacer' },
}

function WeightCell({ weight }: { weight: AdjustedWeight | null }) {
  if (!weight) return <td className="num muted">—</td>
  const { mark, title } = METHOD_MARK[weight.method]
  return (
    <td className="num" title={title}>
      {formatNumber(weight.weightKg)}
      {mark && <sup className="muted"> {mark}</sup>}
    </td>
  )
}

function AnimalsTable({ animals }: { animals: GrowthAnimal[] }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'weaning', desc: true })

  const sorted = useMemo(() => {
    const value = SORT_VALUE[sort.key]
    return [...animals].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      // Los que no tienen dato van siempre al final.
      if (va === null && vb === null) return 0
      if (va === null) return 1
      if (vb === null) return -1
      const cmp = va < vb ? -1 : va > vb ? 1 : 0
      return sort.desc ? -cmp : cmp
    })
  }, [animals, sort])

  function header(key: SortKey, label: string, numeric = true) {
    const active = sort.key === key
    return (
      <th className={numeric ? 'num' : undefined} aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
        <button
          type="button"
          className="ind-sort"
          onClick={() => setSort({ key, desc: active ? !sort.desc : numeric })}
        >
          {label}
          {active && (sort.desc ? ' ↓' : ' ↑')}
        </button>
      </th>
    )
  }

  return (
    <ChartCard
      title="Animales"
      description={
        <>
          Pesos ajustados en kg. <sup>i</sup> interpolado entre dos pesajes · <sup>p</sup> proyectado desde el peso al
          nacer. Haga clic en una columna para ordenar.
        </>
      }
      flush
    >
      <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
        <table className="table">
          <thead>
            <tr>
              {header('animal', 'Animal', false)}
              <th>Sexo</th>
              {header('birthDate', 'Nacimiento', false)}
              <th>Parto</th>
              <th>Padre</th>
              {header('birthWeightKg', 'Nacer')}
              {header('weaning', 'Destete')}
              {header('sixMonths', '6 m')}
              {header('yearling', 'Año')}
              {header('preWeaningDailyGainG', 'g/día pre')}
              {header('postWeaningDailyGainG', 'g/día post')}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={11} className="table__empty">
                  <div className="empty">No hay animales nacidos en el período.</div>
                </td>
              </tr>
            )}
            {sorted.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link to={ANIMALS_ROUTES.detail(a.id)} className="table__primary">
                    {animalLabel(a)}
                  </Link>
                </td>
                <td>{SEX_LABELS[a.sex]}</td>
                <td>{formatDate(a.birthDate)}</td>
                <td>{BIRTH_TYPE_LABELS[a.birthType]}</td>
                <td>{a.sire ? animalLabel(a.sire) : <span className="muted">—</span>}</td>
                <td className="num">{formatNumber(a.birthWeightKg)}</td>
                <WeightCell weight={a.weaning} />
                <WeightCell weight={a.sixMonths} />
                <WeightCell weight={a.yearling} />
                <td className="num">{formatNumber(a.preWeaningDailyGainG, 0)}</td>
                <td className="num">{formatNumber(a.postWeaningDailyGainG, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  )
}
