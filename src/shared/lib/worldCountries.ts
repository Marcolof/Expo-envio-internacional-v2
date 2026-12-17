import { countries as FLAG_CODES } from 'country-flag-icons'

/**
 * Países del mundo para «Hecho en» (PEI-294): todos, no solo los destinos de Correo.
 * Códigos ISO 3166-1 alfa-2 (los que se informan en CDS) con el nombre en castellano
 * que da el navegador (`Intl.DisplayNames`). Argentina va primera; el resto, por nombre.
 */
export interface WorldCountry {
  readonly code: string
  readonly name: string
}

/** Códigos del paquete de banderas que no son países (territorios reservados, UE, ONU…). */
const NOT_COUNTRIES = new Set(['AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'EU', 'UN', 'EZ', 'QO', 'XK'])

const regionNames = new Intl.DisplayNames(['es'], { type: 'region' })

/** Nombre del país en castellano; si el navegador no lo conoce, el código. */
export function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

/** Sin tildes ni mayúsculas, para buscar «espana» y encontrar «España». */
export const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

const collator = new Intl.Collator('es')

export const WORLD_COUNTRIES: readonly WorldCountry[] = (() => {
  const list = FLAG_CODES.filter((code) => /^[A-Z]{2}$/.test(code) && !NOT_COUNTRIES.has(code))
    .map((code) => ({ code, name: countryName(code) }))
    .filter((country) => country.name !== country.code)
    .sort((a, b) => collator.compare(a.name, b.name))
  const argentina = list.filter((country) => country.code === 'AR')
  return [...argentina, ...list.filter((country) => country.code !== 'AR')]
})()

/** Países cuyo nombre empieza con el texto (primero) o lo contiene. */
export function searchCountries(query: string): readonly WorldCountry[] {
  const q = normalizeSearch(query)
  if (q === '') return WORLD_COUNTRIES
  const starts: WorldCountry[] = []
  const contains: WorldCountry[] = []
  for (const country of WORLD_COUNTRIES) {
    const name = normalizeSearch(country.name)
    if (name.startsWith(q)) starts.push(country)
    else if (name.includes(q)) contains.push(country)
  }
  return [...starts, ...contains]
}
