import type { Location, Occupancy } from '../types/locations.types'

const pct = (value: number) => `${value.toLocaleString('es-BO', { maximumFractionDigits: 1 })} %`

/**
 * Ocupación de una ubicación: "32 / 40" con una barra del % de la capacidad. Sobre el 100 %, la
 * barra se llena y pasa a color de peligro, y el texto lo dice (el color nunca va solo).
 */
export function OccupancyBar({ location }: { location: Pick<Location, 'capacity' | 'occupancy'> }) {
  const { animals, rate } = location.occupancy
  if (location.capacity === null || rate === null) {
    return (
      <span>
        {animals} {animals === 1 ? 'animal' : 'animales'} <span className="muted small">· sin capacidad definida</span>
      </span>
    )
  }
  const over = rate > 100
  const label = `${animals} de ${location.capacity} (${pct(rate)})${over ? ', capacidad superada' : ''}`
  return (
    <span className="occupancy" title={label} aria-label={label}>
      <span className="occupancy__text">
        {animals} / {location.capacity}
        {over && <strong className="occupancy__over"> · superada</strong>}
      </span>
      <span className="occupancy__track" aria-hidden="true">
        <span
          className={`occupancy__bar${over ? ' is-over' : ''}`}
          style={{ width: `${Math.min(rate, 100)}%` }}
        />
      </span>
    </span>
  )
}

/** "9 M · 9 H". */
export function SexSplit({ occupancy }: { occupancy: Occupancy }) {
  return (
    <span className="muted small nowrap" title={`${occupancy.males} machos, ${occupancy.females} hembras`}>
      {occupancy.males} M · {occupancy.females} H
    </span>
  )
}
