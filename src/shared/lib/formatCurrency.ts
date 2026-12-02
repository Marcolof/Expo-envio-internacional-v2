/**
 * Formateo de importes.
 *
 * La maqueta muestra pesos argentinos con el formato local (punto para miles,
 * coma para decimales) y dólares para el valor declarado de los envíos
 * internacionales.
 */

import type { Currency, Money } from '@/core/types/common'

const FORMATTERS: Record<Currency, Intl.NumberFormat> = {
  ARS: new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  USD: new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
}

/** `formatMoney({ amount: 12345.6, currency: 'ARS' })` → `"$ 12.345,60"` */
export function formatMoney(money: Money): string {
  return FORMATTERS[money.currency].format(money.amount)
}

/** Igual que `formatMoney` pero a partir de número + moneda sueltos. */
export function formatCurrency(amount: number, currency: Currency = 'ARS'): string {
  return FORMATTERS[currency].format(amount)
}

/**
 * Formato del panel de saldo del HTML de referencia: `"12.345,60"` sin símbolo,
 * porque el template ya escribe `$` y `ARS` alrededor del número.
 */
export function formatAmountOnly(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Dólares con el prefijo `"USD"` en lugar del símbolo `$` (declaración de
 * envíos internacionales). `1250` → `"USD 1.250,00"`
 */
export function formatUsd(amount: number): string {
  return `USD ${formatAmountOnly(amount)}`
}

/** D-17 (01/12/2026): los pesos se muestran siempre con 3 decimales. `3.2` → `"3,200 kg"` */
export function formatWeightKg(kilograms: number): string {
  const value = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(kilograms)
  return `${value} kg`
}

/** Límites de peso (p. ej. «Peso máximo»): son reglas, no valores cargados; van sin decimales. `20` → `"20 kg"` */
export function formatWeightLimitKg(kilograms: number): string {
  return `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 }).format(kilograms)} kg`
}

/** D-17: cantidad máxima de decimales en un peso. */
export const WEIGHT_MAX_DECIMALS = 3

/**
 * D-24 (02/12/2026): en los inputs el decimal se escribe con PUNTO (`0.021`); en el
 * detalle se muestra con coma (`10,269 kg`, `USD 1.100,25`). Deja solo dígitos y un
 * punto (la coma se convierte en punto) y corta lo que pase de `maxDecimals`.
 * `"0,5829"` → `"0.582"`
 */
export function limitDecimalInput(value: string, maxDecimals: number): string {
  const clean = value.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const match = /^(\d*)(\.)?(\d*)/.exec(clean)
  if (match === null) return ''
  const [, whole = '', separator, decimals = ''] = match
  return separator === undefined ? whole : `${whole}.${decimals.replace(/\./g, '').slice(0, maxDecimals)}`
}

/** Input de peso: punto decimal y hasta 3 decimales. `"0,5829"` → `"0.582"` */
export function limitWeightDecimals(value: string): string {
  return limitDecimalInput(value, WEIGHT_MAX_DECIMALS)
}

/** Medidas del paquete en centímetros. `"30 x 20 x 10 cm"` */
export function formatDimensionsCm(lengthCm: number, widthCm: number, heightCm: number): string {
  return `${lengthCm} x ${widthCm} x ${heightCm} cm`
}
