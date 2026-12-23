import { parsePrice } from '@/features/animals'
import { formatBs } from '@/shared/lib/format'
import { CURRENCY_SYMBOLS, type Currency } from '../types/sales.types'

/** Límite de los montos en la API. */
const MAX_AMOUNT = 9_999_999_999.99

/*
 * Se suma en centavos enteros, igual que el backend: en coma flotante 0,1 + 0,2 no es 0,3 y el
 * pago "completo" podría no coincidir con el total.
 */
const toCents = (amount: number) => Math.round(amount * 100)

export function sumAmounts(amounts: number[]): number {
  return amounts.reduce((sum, a) => sum + toCents(a), 0) / 100
}

export function subtract(a: number, b: number): number {
  return (toCents(a) - toCents(b)) / 100
}

/** Monto mayor a 0 escrito por el usuario ("4.500,50" o "4500.5"); null si no es válido. */
export function parseAmount(text: string): number | null {
  const value = parsePrice(text)
  return value !== null && value > 0 && value <= MAX_AMOUNT ? value : null
}

/** Monto para precargar un campo de texto. */
export function amountInput(value: number | null | undefined): string {
  return value ? String(value).replace('.', ',') : ''
}

export const AMOUNT_ERROR = 'un monto mayor a 0, con hasta 2 decimales'

/** "Bs 1.234,50" o "USD 1.234,50". Nunca se escribe "Bs" fijo: el monto puede estar en dólares. */
export function formatMoney(amount: number, currency: Currency): string {
  return currency === 'BOB' ? formatBs(amount) : formatBs(amount).replace('Bs', CURRENCY_SYMBOLS[currency])
}

/** Tipo de cambio con 2 a 4 decimales: "9,97", "6,9650". */
export function formatRate(rate: number): string {
  const decimals = Math.min(4, Math.max(2, (String(rate).split('.')[1] ?? '').length))
  return rate.toFixed(decimals).replace('.', ',')
}

/** Tipo de cambio escrito por el usuario: mayor a 0, hasta 100 y con 4 decimales como máximo. */
export function parseRate(text: string): number | null {
  const clean = text.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(clean)) return null
  const value = Number(clean)
  return value > 0 && value <= 100 ? value : null
}

/**
 * Convierte como la API: en centavos y diezmilésimos enteros, redondeado a 2 decimales. Solo para
 * mostrar el equivalente mientras se escribe; la API hace la conversión que se guarda.
 */
export function convert(amount: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return amount
  const cents = Math.round(amount * 100)
  const units = Math.round(rate * 10_000)
  return Math.round(from === 'USD' ? (cents * units) / 10_000 : (cents * 10_000) / units) / 100
}

/** `percent` % de un monto, redondeado a centavos (como la API). */
export function percentOf(amount: number, percent: number): number {
  return Math.round((toCents(amount) * toCents(percent)) / 10_000) / 100
}

/**
 * Reparte un total entre partes proporcionales a `weights`, a centavos, sin perder ni sobrar un
 * centavo: los restos van a las partes con mayor fracción. Igual que la API.
 */
export function allocate(total: number, weights: number[]): number[] {
  const totalCents = toCents(total)
  const weightCents = weights.map(toCents)
  const sum = weightCents.reduce((a, b) => a + b, 0)
  if (sum <= 0) return weights.map(() => 0)
  const exact = weightCents.map((w) => (totalCents * w) / sum)
  const cents = exact.map(Math.floor)
  let rest = totalCents - cents.reduce((a, b) => a + b, 0)
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) })).sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (const { i } of order) {
    if (rest <= 0) break
    cents[i]++
    rest--
  }
  return cents.map((c) => c / 100)
}

/**
 * Precio neto de cada animal: el total (subtotal − descuento) repartido en proporción al precio.
 * Igual que la API, para mostrar lo que se descuenta en una devolución.
 */
export function netLinePrices(prices: number[], discount: number): number[] {
  return allocate(subtract(sumAmounts(prices), discount), prices)
}
