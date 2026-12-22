// API pública de la feature de indicadores (tablero de solo lectura).
export { IndicatorsPage } from './pages/IndicatorsPage'
export { INDICATORS_ROUTES } from './routes'
export { indicatorsApi } from './api/indicators.api'
// Piezas del tablero que reutilizan otros reportes (los colores exigen la clase `indicators`).
export { ChartCard, ColumnChart, StatTiles } from './components/charts'
export { DateRange, validateDateRange } from './components/DateRange'
export { formatMonth, formatMonthAxis } from './lib/indicators-format'
export { indicatorsKeys } from './hooks/useIndicators'
export type * from './types/indicators.types'
