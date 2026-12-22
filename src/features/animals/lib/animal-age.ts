import {
  AGE_STAGE_COMMON_NAMES,
  AGE_STAGE_LABELS,
  DENTITION_LABELS,
  SHOW_CATEGORY_LABELS,
  type AgeClassification,
  type GrowthPeak,
  type Species,
} from '../types/animal.types'

/** "5 días", "11 meses", "2 años y 3 meses", con los valores que calcula la API. */
export function formatAgeValue(age: Pick<AgeClassification, 'ageDays' | 'ageMonths'>): string {
  const { ageDays, ageMonths } = age
  if (ageMonths < 1) return `${ageDays} ${ageDays === 1 ? 'día' : 'días'}`
  if (ageMonths < 24) return `${ageMonths} ${ageMonths === 1 ? 'mes' : 'meses'}`
  const years = Math.floor(ageMonths / 12)
  const rest = ageMonths % 12
  return rest === 0 ? `${years} años` : `${years} años y ${rest} ${rest === 1 ? 'mes' : 'meses'}`
}

/** "Recría (Borrego)": etapa de manejo con el nombre común de la especie. */
export function formatAgeStage(age: AgeClassification, species: Species): string {
  return `${AGE_STAGE_LABELS[age.stage]} (${AGE_STAGE_COMMON_NAMES[age.stage][species]})`
}

/** "Futuro mayor 11–12 m", "Adulto mayor 37+ m"; null antes del destete. */
export function formatShowCategory(age: AgeClassification): string | null {
  if (!age.showCategory) return null
  const sub = age.showSubcategory
  const range = sub ? ` ${sub.fromMonths}${sub.toMonths === null ? '+' : `–${sub.toMonths}`} m` : ''
  return `${SHOW_CATEGORY_LABELS[age.showCategory]}${range}`
}

/**
 * Resumen de una línea: "11 meses · Recría (Borrego) · Futuro mayor 11–12 m · Dientes de leche".
 * `left`: el animal salió de la cabaña y la edad es a la fecha de salida ("tenía…").
 */
export function formatAgeSummary(age: AgeClassification | null, species: Species, left = false): string {
  if (!age) return 'Edad desconocida'
  return [
    `${left ? 'Tenía ' : ''}${formatAgeValue(age)}`,
    formatAgeStage(age, species),
    formatShowCategory(age),
    DENTITION_LABELS[age.expectedDentition],
  ]
    .filter(Boolean)
    .join(' · ')
}

const daysText = (days: number) => `${days} ${days === 1 ? 'día' : 'días'}`

/**
 * Edad del pico: "44 días (1 mes, lactante)". Sin meses o sin etapa, solo los días.
 */
export function formatPeakAge(peak: Pick<GrowthPeak, 'ageDays' | 'ageMonths' | 'stage'>): string {
  const { ageDays, ageMonths, stage } = peak
  if (ageMonths === null || stage === null) return daysText(ageDays)
  const stageText = AGE_STAGE_LABELS[stage].toLowerCase()
  if (ageMonths < 1) return `${daysText(ageDays)} (${stageText})`
  return `${daysText(ageDays)} (${ageMonths} ${ageMonths === 1 ? 'mes' : 'meses'}, ${stageText})`
}

/** "245 g/día a los 44 días (1 mes, lactante)". */
export function formatPeak(peak: GrowthPeak): string {
  return `${peak.dailyGainG.toLocaleString('es-BO')} g/día a los ${formatPeakAge(peak)}`
}

/** Tramo del pico, para el tooltip: "Entre los 28 y los 59 días de edad". */
export function formatPeakRange(peak: Pick<GrowthPeak, 'fromAgeDays' | 'toAgeDays'>): string {
  return `Entre los ${peak.fromAgeDays} y los ${peak.toAgeDays} días de edad`
}
