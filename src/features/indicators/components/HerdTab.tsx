import {
  AGE_STAGE_LABELS,
  GENETIC_CATEGORY_LABELS,
  SHOW_CATEGORY_LABELS,
  SPECIES_LABELS,
  type Species,
} from '@/features/animals'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatDate } from '@/shared/lib/format'
import { Alert, Spinner } from '@/shared/ui'
import { useHerdIndicators } from '../hooks/useIndicators'
import type { SexBreakdown } from '../types/indicators.types'
import { ChartCard, SexBarList, StatTiles, type SexBarRow } from './charts'

function toRows<K extends string | null>(rows: SexBreakdown<K>[], label: (key: K) => string): SexBarRow[] {
  return rows.map((r) => ({ key: String(r.key), label: label(r.key), males: r.males, females: r.females, total: r.total }))
}

/** Composición de los animales vivos hoy. */
export function HerdTab({ species }: { species?: Species }) {
  const { data, isPending, isError, error, isFetching } = useHerdIndicators({ species })
  if (isPending) return <Spinner />
  if (isError) return <Alert tone="error">{getErrorMessage(error)}</Alert>

  return (
    <div className="stack" aria-busy={isFetching}>
      <p className="ind-period">Animales vivos de la cabaña al {formatDate(data.date)}.</p>
      <StatTiles
        tiles={[
          { label: 'Animales vivos', value: String(data.total) },
          ...data.bySpecies.map((s) => ({
            label: SPECIES_LABELS[s.key],
            value: String(s.total),
            detail: `${s.males} machos · ${s.females} hembras`,
          })),
        ]}
      />

      <div className="ind-grid">
        <ChartCard title="Por etapa de edad" description="En orden de edad, según la tabla de la cabaña.">
          <SexBarList
            label="Animales por etapa de edad"
            rows={toRows(data.byStage, (k) => (k ? AGE_STAGE_LABELS[k] : 'Sin fecha de nacimiento'))}
          />
        </ChartCard>
        <ChartCard title="Por categoría de pista" description="Solo los animales desde el destete.">
          <SexBarList
            label="Animales por categoría de pista"
            rows={toRows(data.byShowCategory, (k) => SHOW_CATEGORY_LABELS[k])}
          />
        </ChartCard>
      </div>

      <ChartCard title="Por categoría genética" flush>
        <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Categoría</th>
                <th className="num">Machos</th>
                <th className="num">Hembras</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.byGeneticCategory.length === 0 && (
                <tr>
                  <td colSpan={4} className="table__empty">
                    <div className="empty">Sin animales.</div>
                  </td>
                </tr>
              )}
              {data.byGeneticCategory.map((r) => (
                <tr key={String(r.key)}>
                  <td>{r.key ? GENETIC_CATEGORY_LABELS[r.key] : <span className="muted">Sin categoría</span>}</td>
                  <td className="num">{r.males}</td>
                  <td className="num">{r.females}</td>
                  <td className="num">
                    <strong>{r.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}
