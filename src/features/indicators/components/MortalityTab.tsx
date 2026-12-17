import { useState } from 'react'
import { AGE_STAGE_LABELS, DEATH_CAUSE_LABELS, type Species } from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate } from '@/shared/lib/format'
import { Alert, Spinner } from '@/shared/ui'
import { useMortalityIndicators } from '../hooks/useIndicators'
import { formatMonth, formatMonthAxis, formatPercent } from '../lib/indicators-format'
import type { MortalityIndicators } from '../types/indicators.types'
import { BarList, ChartCard, ColumnChart, StatTiles } from './charts'
import { DateRange, validateDateRange } from './DateRange'

/** Muertes del período: tasas, causas, edad y mes. */
export function MortalityTab({ species }: { species?: Species }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const invalid = validateDateRange(from, to)
  const { data, isPending, isError, error, isFetching } = useMortalityIndicators(
    { species, from: from || undefined, to: to || undefined },
    !invalid,
  )

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <DateRange from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
      </div>
      {invalid && <Alert tone="error">{invalid}</Alert>}
      {!invalid && isPending && <Spinner />}
      {!invalid && isError && <Alert tone="error">{getErrorMessage(error)}</Alert>}
      {!invalid && data && <MortalityView data={data} busy={isFetching} />}
    </div>
  )
}

function MortalityView({ data, busy }: { data: MortalityIndicators; busy: boolean }) {
  const { deaths, preWeaning, atBirth } = data
  return (
    <div className="stack" aria-busy={busy}>
      <p className="ind-period">
        Período: del {formatDate(data.from)} al {formatDate(data.to)}.
      </p>
      {preWeaning.stillSuckling > 0 && (
        <Alert tone="info">
          {preWeaning.stillSuckling}{' '}
          {preWeaning.stillSuckling === 1 ? 'cría todavía no llega' : 'crías todavía no llegan'} al destete: la mortalidad
          pre-destete puede subir.
        </Alert>
      )}
      <StatTiles
        tiles={[
          {
            label: 'Muertes',
            value: String(deaths.total),
            detail: `${deaths.bySex.males} machos · ${deaths.bySex.females} hembras${data.lost ? ` · ${data.lost} perdido(s)` : ''}`,
          },
          {
            label: 'Tasa de mortalidad',
            value: formatPercent(data.mortalityRate),
            detail: `sobre ${data.exposed} animales en la cabaña en el período`,
          },
          {
            label: 'Mortalidad pre-destete',
            value: formatPercent(preWeaning.rate),
            detail: `${preWeaning.diedBeforeWeaning} de ${preWeaning.born} nacidos en la cabaña`,
          },
          {
            label: 'Mortalidad al nacer',
            value: formatPercent(atBirth.rate),
            detail: `${atBirth.stillborn} de ${atBirth.offspring} crías en ${atBirth.births} partos`,
          },
        ]}
      />

      <div className="ind-grid">
        <ChartCard title="Por causa">
          <BarList
            label="Muertes por causa"
            empty="Sin muertes en el período."
            rows={deaths.byCause.map((r) => ({
              key: r.cause ?? 'none',
              label: r.cause ? DEATH_CAUSE_LABELS[r.cause] : 'Sin causa registrada',
              value: r.total,
            }))}
          />
        </ChartCard>
        <ChartCard title="Por etapa de edad" description="Edad a la fecha de la muerte.">
          <BarList
            label="Muertes por etapa de edad"
            empty="Sin muertes en el período."
            rows={deaths.byStage.map((r) => ({
              key: r.stage ?? 'none',
              label: r.stage ? AGE_STAGE_LABELS[r.stage] : 'Sin fecha de nacimiento',
              value: r.total,
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard title="Muertes por mes">
        <ColumnChart
          label="Muertes por mes"
          empty="Sin muertes en el período."
          points={deaths.byMonth.map((m) => ({
            key: m.month,
            label: formatMonthAxis(m.month),
            fullLabel: formatMonth(m.month),
            value: m.total,
          }))}
        />
      </ChartCard>
    </div>
  )
}
