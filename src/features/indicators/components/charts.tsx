import type { ReactNode } from 'react'
import { formatNumber } from '../lib/indicators-format'

/*
 * Gráficos simples en HTML/SVG. Cada marca tiene su tooltip (title) y su valor en texto:
 * el color nunca es la única forma de leer el dato.
 * Series: machos = --ind-series-1 (verde), hembras = --ind-series-2 (ocre); ver indicators.css.
 */

// ---------- Tarjetas ----------
export interface StatTile {
  label: string
  value: string
  detail?: ReactNode
}

export function StatTiles({ tiles }: { tiles: StatTile[] }) {
  return (
    <ul className="ind-tiles">
      {tiles.map((t) => (
        <li key={t.label} className="ind-tile">
          <span className="ind-tile__label">{t.label}</span>
          <strong className="ind-tile__value">{t.value}</strong>
          {t.detail && <span className="ind-tile__detail">{t.detail}</span>}
        </li>
      ))}
    </ul>
  )
}

// ---------- Tarjeta con encabezado ----------
export function ChartCard({
  title,
  description,
  children,
  flush,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
  /** Sin relleno: para tablas que llegan al borde. */
  flush?: boolean
}) {
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </header>
      {flush ? children : <div className="card__body">{children}</div>}
    </section>
  )
}

// ---------- Barras horizontales (una serie) ----------
export interface BarRow {
  key: string
  label: string
  value: number
  /** Texto a la derecha; por defecto, el valor. */
  valueText?: string
  /** Tooltip; por defecto, el valor y su % del total. */
  tip?: string
}

export function BarList({ rows, label, empty = 'Sin datos en este período.' }: { rows: BarRow[]; label: string; empty?: string }) {
  if (rows.length === 0 || rows.every((r) => r.value === 0)) return <div className="empty">{empty}</div>
  const max = Math.max(1, ...rows.map((r) => r.value))
  const total = rows.reduce((sum, r) => sum + r.value, 0)
  return (
    <ul className="ind-bars" aria-label={label}>
      {rows.map((r) => {
        const text = r.valueText ?? formatNumber(r.value)
        const pct = total ? (r.value / total) * 100 : 0
        const tip = r.tip ?? `${r.label}: ${text} (${formatNumber(pct)} %)`
        return (
          <li key={r.key} className="ind-bars__row" title={tip} aria-label={tip}>
            <span className="ind-bars__label">{r.label}</span>
            <span className="ind-bars__track">
              {r.value > 0 && (
                <span className="ind-bars__bar" style={{ width: `${(r.value / max) * 100}%` }} />
              )}
            </span>
            <span className="ind-bars__value">{text}</span>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Barras apiladas machos / hembras ----------
export interface SexBarRow {
  key: string
  label: string
  males: number
  females: number
  total: number
}

export function SexLegend() {
  return (
    <div className="ind-legend" aria-hidden>
      <span>
        <i className="ind-swatch ind-swatch--1" /> Machos
      </span>
      <span>
        <i className="ind-swatch ind-swatch--2" /> Hembras
      </span>
    </div>
  )
}

export function SexBarList({ rows, label }: { rows: SexBarRow[]; label: string }) {
  if (rows.length === 0) return <div className="empty">Sin animales.</div>
  const max = Math.max(1, ...rows.map((r) => r.total))
  return (
    <>
      <SexLegend />
      <ul className="ind-bars ind-bars--wide" aria-label={label}>
        {rows.map((r) => {
          const tip = `${r.label}: ${r.total} (${r.males} machos, ${r.females} hembras)`
          return (
            <li key={r.key} className="ind-bars__row" title={tip} aria-label={tip}>
              <span className="ind-bars__label">{r.label}</span>
              <span className="ind-bars__track">
                {r.total > 0 && (
                  <span className="ind-bars__stack" style={{ width: `${(r.total / max) * 100}%` }}>
                    {r.males > 0 && <span className="ind-bars__seg ind-bars__seg--1" style={{ flexGrow: r.males }} />}
                    {r.females > 0 && (
                      <span className="ind-bars__seg ind-bars__seg--2" style={{ flexGrow: r.females }} />
                    )}
                  </span>
                )}
              </span>
              <span className="ind-bars__value">
                {r.total}
                <span className="ind-bars__split">
                  {r.males} M · {r.females} H
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

// ---------- Columnas por mes ----------
export interface ColumnPoint {
  key: string
  /** Etiqueta del eje. */
  label: string
  /** Etiqueta completa para el tooltip. */
  fullLabel: string
  value: number
  valueText?: string
}

export function ColumnChart({ points, label, empty = 'Sin datos en este período.' }: { points: ColumnPoint[]; label: string; empty?: string }) {
  if (points.length === 0 || points.every((p) => p.value === 0)) return <div className="empty">{empty}</div>
  const max = Math.max(1, ...points.map((p) => p.value))
  const peak = points.reduce((best, p) => (p.value > best.value ? p : best), points[0])
  // Con muchos meses, el eje muestra uno de cada N para que no se encimen.
  const every = Math.ceil(points.length / 12)
  return (
    <div className="ind-columns" role="list" aria-label={label}>
      {points.map((p, i) => {
        const text = p.valueText ?? formatNumber(p.value)
        const tip = `${p.fullLabel}: ${text}`
        return (
          <div key={p.key} className="ind-columns__col" role="listitem" title={tip} aria-label={tip}>
            <span className="ind-columns__plot">
              {/* Solo el máximo lleva su valor escrito; el resto, en el tooltip. */}
              {p === peak && <span className="ind-columns__peak">{text}</span>}
              {p.value > 0 && <span className="ind-columns__bar" style={{ height: `${(p.value / max) * 100}%` }} />}
            </span>
            <span className="ind-columns__axis">{i % every === 0 ? p.label : ''}</span>
          </div>
        )
      })}
    </div>
  )
}

// ---------- Línea ----------
const W = 640
const H = 220
const PAD = { top: 16, right: 16, bottom: 28, left: 44 }

/** Paso "redondo" para el eje: 1, 2, 5, 10, 20, 50... */
function niceStep(max: number, ticks: number) {
  const raw = max / ticks
  const pow = 10 ** Math.floor(Math.log10(raw || 1))
  const n = raw / pow
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow
}

export function LineChart({ points, label }: { points: ColumnPoint[]; label: string }) {
  if (points.length === 0) return <div className="empty">Sin datos en este período.</div>
  const step = niceStep(Math.max(1, ...points.map((p) => p.value)), 4)
  const top = Math.max(step, Math.ceil(Math.max(...points.map((p) => p.value)) / step) * step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH
  const every = Math.ceil(points.length / 12)
  const last = points[points.length - 1]

  return (
    <svg className="ind-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line className="ind-line__grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
          <text className="ind-line__tick" x={PAD.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle">
            {formatNumber(t, 0)}
          </text>
        </g>
      ))}
      {points.map((p, i) =>
        i % every === 0 ? (
          <text key={p.key} className="ind-line__tick" x={x(i)} y={H - 8} textAnchor="middle">
            {p.label}
          </text>
        ) : null,
      )}
      <polyline className="ind-line__path" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
      {points.map((p, i) => (
        <g key={p.key} className="ind-line__point">
          <circle className="ind-line__marker" cx={x(i)} cy={y(p.value)} r={4} />
          {/* Área de cursor más grande que el punto. */}
          <circle className="ind-line__hit" cx={x(i)} cy={y(p.value)} r={14}>
            <title>{`${p.fullLabel}: ${p.valueText ?? formatNumber(p.value)}`}</title>
          </circle>
        </g>
      ))}
      <text className="ind-line__label" x={x(points.length - 1)} y={y(last.value) - 10} textAnchor="end">
        {last.valueText ?? formatNumber(last.value)}
      </text>
    </svg>
  )
}
