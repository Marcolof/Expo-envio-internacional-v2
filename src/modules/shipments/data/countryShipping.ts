/**
 * Rango geográfico y soporte de Zonos por país (código ISO de `shared/lib/countries`).
 *
 * Rango: nombres de Figma (D-10, 30/11): «País limítrofe» (Uruguay, Brasil, Chile,
 * Paraguay y Bolivia), «Países de Europa» (FP-20, 16/12/2026: rango de la nota de Figma) y
 * «Países del resto del mundo» (el resto). Los demás rangos de la nota (resto de Sudamérica,
 * resto de América) no se usan todavía.
 * Zonos: ejemplo tomado de la tabla del HTML de la PM v2 (fuente retirada en D-34; ver PM-29).
 * Países sin dato en esa tabla quedan sin rango (se muestra «-»).
 */

export type GeographicRange = 'País limítrofe' | 'Países de Europa' | 'Países del resto del mundo'

/**
 * Texto visible del rango. Brecha 1.4 (18/12/2026): para limítrofes manda WEB DEV (QA):
 * «Limítrofes» debajo del select y «Países Limítrofes» en el resumen. Los demás rangos
 * se muestran con su nombre.
 */
export function rangeFormLabel(range: GeographicRange): string {
  return range === 'País limítrofe' ? 'Limítrofes' : range
}

export function rangeSummaryLabel(range: GeographicRange): string {
  return range === 'País limítrofe' ? 'Países Limítrofes' : range
}

export interface CountryShippingInfo {
  readonly range: GeographicRange
  /**
   * El destino va con Zonos (D-38, 15/12/2026; reemplaza D-18). En el producto la lista es
   * dinámica (la define el backend y puede cambiar); acá es un ejemplo para recorrer los dos
   * flujos. Base: tabla de la PM, con Andorra, Brasil y Chile sin Zonos como se vio en el
   * ambiente QA. Uruguay va sin Zonos (PM-19); el caso de ejemplo con Zonos es España.
   * El panel de la maqueta («Zonos · destino») puede forzar uno u otro flujo.
   */
  readonly zonos: boolean
}

export const COUNTRY_SHIPPING_INFO: Readonly<Record<string, CountryShippingInfo>> = {
  AD: { range: 'Países de Europa', zonos: false },
  AE: { range: 'Países del resto del mundo', zonos: true },
  AF: { range: 'Países del resto del mundo', zonos: true },
  AG: { range: 'Países del resto del mundo', zonos: true },
  AI: { range: 'Países del resto del mundo', zonos: true },
  AL: { range: 'Países de Europa', zonos: true },
  AM: { range: 'Países del resto del mundo', zonos: true },
  AO: { range: 'Países del resto del mundo', zonos: true },
  AT: { range: 'Países de Europa', zonos: true },
  AU: { range: 'Países del resto del mundo', zonos: true },
  AW: { range: 'Países del resto del mundo', zonos: true },
  AZ: { range: 'Países del resto del mundo', zonos: false },
  BA: { range: 'Países de Europa', zonos: true },
  BB: { range: 'Países del resto del mundo', zonos: true },
  BE: { range: 'Países de Europa', zonos: true },
  BG: { range: 'Países de Europa', zonos: true },
  BH: { range: 'Países del resto del mundo', zonos: true },
  BI: { range: 'Países del resto del mundo', zonos: true },
  BJ: { range: 'Países del resto del mundo', zonos: true },
  BL: { range: 'Países del resto del mundo', zonos: false },
  BN: { range: 'Países del resto del mundo', zonos: true },
  BO: { range: 'País limítrofe', zonos: true },
  BR: { range: 'País limítrofe', zonos: false },
  BS: { range: 'Países del resto del mundo', zonos: true },
  BT: { range: 'Países del resto del mundo', zonos: true },
  BW: { range: 'Países del resto del mundo', zonos: true },
  BY: { range: 'Países de Europa', zonos: true },
  BZ: { range: 'Países del resto del mundo', zonos: true },
  CA: { range: 'Países del resto del mundo', zonos: true },
  CD: { range: 'Países del resto del mundo', zonos: false },
  CF: { range: 'Países del resto del mundo', zonos: true },
  CH: { range: 'Países de Europa', zonos: true },
  CI: { range: 'Países del resto del mundo', zonos: true },
  CK: { range: 'Países del resto del mundo', zonos: false },
  CL: { range: 'País limítrofe', zonos: false },
  CM: { range: 'Países del resto del mundo', zonos: true },
  CN: { range: 'Países del resto del mundo', zonos: true },
  CO: { range: 'Países del resto del mundo', zonos: true },
  CR: { range: 'Países del resto del mundo', zonos: true },
  CU: { range: 'Países del resto del mundo', zonos: true },
  CV: { range: 'Países del resto del mundo', zonos: false },
  CW: { range: 'Países del resto del mundo', zonos: false },
  CY: { range: 'Países de Europa', zonos: true },
  DE: { range: 'Países de Europa', zonos: true },
  DJ: { range: 'Países del resto del mundo', zonos: false },
  DK: { range: 'Países de Europa', zonos: true },
  DM: { range: 'Países del resto del mundo', zonos: true },
  DO: { range: 'Países del resto del mundo', zonos: true },
  DZ: { range: 'Países del resto del mundo', zonos: true },
  EC: { range: 'Países del resto del mundo', zonos: true },
  EE: { range: 'Países de Europa', zonos: true },
  EG: { range: 'Países del resto del mundo', zonos: true },
  ER: { range: 'Países del resto del mundo', zonos: false },
  ES: { range: 'Países de Europa', zonos: true },
  ET: { range: 'Países del resto del mundo', zonos: true },
  FI: { range: 'Países de Europa', zonos: true },
  FJ: { range: 'Países del resto del mundo', zonos: true },
  FK: { range: 'Países del resto del mundo', zonos: true },
  FM: { range: 'Países del resto del mundo', zonos: false },
  FO: { range: 'Países de Europa', zonos: false },
  FR: { range: 'Países de Europa', zonos: true },
  GA: { range: 'Países del resto del mundo', zonos: true },
  GB: { range: 'Países de Europa', zonos: true },
  GD: { range: 'Países del resto del mundo', zonos: true },
  GE: { range: 'Países del resto del mundo', zonos: false },
  GF: { range: 'Países del resto del mundo', zonos: true },
  GH: { range: 'Países del resto del mundo', zonos: true },
  GI: { range: 'Países de Europa', zonos: true },
  GL: { range: 'Países del resto del mundo', zonos: false },
  GM: { range: 'Países del resto del mundo', zonos: true },
  GN: { range: 'Países del resto del mundo', zonos: false },
  GP: { range: 'Países del resto del mundo', zonos: true },
  GQ: { range: 'Países del resto del mundo', zonos: true },
  GR: { range: 'Países de Europa', zonos: true },
  GT: { range: 'Países del resto del mundo', zonos: true },
  GU: { range: 'Países del resto del mundo', zonos: false },
  GW: { range: 'Países del resto del mundo', zonos: false },
  GY: { range: 'Países del resto del mundo', zonos: true },
  HK: { range: 'Países del resto del mundo', zonos: true },
  HN: { range: 'Países del resto del mundo', zonos: true },
  HR: { range: 'Países de Europa', zonos: true },
  HT: { range: 'Países del resto del mundo', zonos: false },
  HU: { range: 'Países de Europa', zonos: true },
  ID: { range: 'Países del resto del mundo', zonos: true },
  IE: { range: 'Países de Europa', zonos: true },
  IL: { range: 'Países del resto del mundo', zonos: true },
  IM: { range: 'Países del resto del mundo', zonos: false },
  IN: { range: 'Países del resto del mundo', zonos: true },
  IQ: { range: 'Países del resto del mundo', zonos: false },
  IR: { range: 'Países del resto del mundo', zonos: true },
  IS: { range: 'Países de Europa', zonos: true },
  IT: { range: 'Países de Europa', zonos: true },
  JE: { range: 'Países del resto del mundo', zonos: true },
  JM: { range: 'Países del resto del mundo', zonos: true },
  JO: { range: 'Países del resto del mundo', zonos: true },
  JP: { range: 'Países del resto del mundo', zonos: true },
  KE: { range: 'Países del resto del mundo', zonos: true },
  KG: { range: 'Países del resto del mundo', zonos: true },
  KH: { range: 'Países del resto del mundo', zonos: true },
  KI: { range: 'Países del resto del mundo', zonos: false },
  KM: { range: 'Países del resto del mundo', zonos: false },
  KN: { range: 'Países del resto del mundo', zonos: true },
  KP: { range: 'Países del resto del mundo', zonos: false },
  KR: { range: 'Países del resto del mundo', zonos: true },
  KW: { range: 'Países del resto del mundo', zonos: true },
  KY: { range: 'Países del resto del mundo', zonos: true },
  KZ: { range: 'Países del resto del mundo', zonos: true },
  LA: { range: 'Países del resto del mundo', zonos: true },
  LB: { range: 'Países del resto del mundo', zonos: true },
  LC: { range: 'Países del resto del mundo', zonos: true },
  LI: { range: 'Países de Europa', zonos: true },
  LK: { range: 'Países del resto del mundo', zonos: true },
  LR: { range: 'Países del resto del mundo', zonos: false },
  LS: { range: 'Países del resto del mundo', zonos: true },
  LT: { range: 'Países de Europa', zonos: true },
  LU: { range: 'Países de Europa', zonos: true },
  LV: { range: 'Países de Europa', zonos: true },
  LY: { range: 'Países del resto del mundo', zonos: false },
  MA: { range: 'Países del resto del mundo', zonos: true },
  MC: { range: 'Países de Europa', zonos: true },
  MD: { range: 'Países de Europa', zonos: true },
  ME: { range: 'Países de Europa', zonos: false },
  MG: { range: 'Países del resto del mundo', zonos: false },
  MH: { range: 'Países del resto del mundo', zonos: false },
  MK: { range: 'Países de Europa', zonos: true },
  ML: { range: 'Países del resto del mundo', zonos: true },
  MN: { range: 'Países del resto del mundo', zonos: true },
  MO: { range: 'Países del resto del mundo', zonos: true },
  MP: { range: 'Países del resto del mundo', zonos: false },
  MQ: { range: 'Países del resto del mundo', zonos: true },
  MR: { range: 'Países del resto del mundo', zonos: false },
  MS: { range: 'Países del resto del mundo', zonos: true },
  MT: { range: 'Países de Europa', zonos: true },
  MU: { range: 'Países del resto del mundo', zonos: true },
  MW: { range: 'Países del resto del mundo', zonos: true },
  MX: { range: 'Países del resto del mundo', zonos: true },
  MY: { range: 'Países del resto del mundo', zonos: true },
  MZ: { range: 'Países del resto del mundo', zonos: false },
  NA: { range: 'Países del resto del mundo', zonos: true },
  NC: { range: 'Países del resto del mundo', zonos: false },
  NE: { range: 'Países del resto del mundo', zonos: true },
  NG: { range: 'Países del resto del mundo', zonos: true },
  NI: { range: 'Países del resto del mundo', zonos: true },
  NL: { range: 'Países de Europa', zonos: true },
  NO: { range: 'Países de Europa', zonos: true },
  NP: { range: 'Países del resto del mundo', zonos: true },
  NR: { range: 'Países del resto del mundo', zonos: false },
  NU: { range: 'Países del resto del mundo', zonos: false },
  NZ: { range: 'Países del resto del mundo', zonos: true },
  OM: { range: 'Países del resto del mundo', zonos: true },
  PA: { range: 'Países del resto del mundo', zonos: true },
  PE: { range: 'Países del resto del mundo', zonos: true },
  PF: { range: 'Países del resto del mundo', zonos: true },
  PG: { range: 'Países del resto del mundo', zonos: true },
  PH: { range: 'Países del resto del mundo', zonos: true },
  PK: { range: 'Países del resto del mundo', zonos: true },
  PL: { range: 'Países de Europa', zonos: true },
  PM: { range: 'Países del resto del mundo', zonos: false },
  PR: { range: 'Países del resto del mundo', zonos: true },
  PS: { range: 'Países del resto del mundo', zonos: false },
  PT: { range: 'Países de Europa', zonos: true },
  PW: { range: 'Países del resto del mundo', zonos: true },
  PY: { range: 'País limítrofe', zonos: true },
  QA: { range: 'Países del resto del mundo', zonos: true },
  RE: { range: 'Países del resto del mundo', zonos: true },
  RO: { range: 'Países de Europa', zonos: true },
  RS: { range: 'Países de Europa', zonos: true },
  RU: { range: 'Países de Europa', zonos: true },
  RW: { range: 'Países del resto del mundo', zonos: true },
  SB: { range: 'Países del resto del mundo', zonos: false },
  SC: { range: 'Países del resto del mundo', zonos: true },
  SD: { range: 'Países del resto del mundo', zonos: false },
  SE: { range: 'Países de Europa', zonos: true },
  SG: { range: 'Países del resto del mundo', zonos: true },
  SI: { range: 'Países de Europa', zonos: true },
  SK: { range: 'Países de Europa', zonos: true },
  SL: { range: 'Países del resto del mundo', zonos: false },
  SM: { range: 'Países de Europa', zonos: false },
  SN: { range: 'Países del resto del mundo', zonos: true },
  SO: { range: 'Países del resto del mundo', zonos: false },
  SR: { range: 'Países del resto del mundo', zonos: true },
  SS: { range: 'Países del resto del mundo', zonos: false },
  ST: { range: 'Países del resto del mundo', zonos: false },
  SV: { range: 'Países del resto del mundo', zonos: true },
  SY: { range: 'Países del resto del mundo', zonos: false },
  TC: { range: 'Países del resto del mundo', zonos: true },
  TD: { range: 'Países del resto del mundo', zonos: true },
  TG: { range: 'Países del resto del mundo', zonos: true },
  TH: { range: 'Países del resto del mundo', zonos: true },
  TJ: { range: 'Países del resto del mundo', zonos: false },
  TL: { range: 'Países del resto del mundo', zonos: false },
  TM: { range: 'Países del resto del mundo', zonos: false },
  TN: { range: 'Países del resto del mundo', zonos: true },
  TO: { range: 'Países del resto del mundo', zonos: false },
  TR: { range: 'Países del resto del mundo', zonos: true },
  TT: { range: 'Países del resto del mundo', zonos: true },
  TV: { range: 'Países del resto del mundo', zonos: false },
  TW: { range: 'Países del resto del mundo', zonos: true },
  TZ: { range: 'Países del resto del mundo', zonos: true },
  UA: { range: 'Países de Europa', zonos: true },
  UG: { range: 'Países del resto del mundo', zonos: true },
  US: { range: 'Países del resto del mundo', zonos: true },
  // PM-19 (16/12/2026): Uruguay va sin Zonos, como en la reunión del 15/12 («No aplica»).
  UY: { range: 'País limítrofe', zonos: false },
  UZ: { range: 'Países del resto del mundo', zonos: true },
  VA: { range: 'Países de Europa', zonos: false },
  VC: { range: 'Países del resto del mundo', zonos: true },
  VE: { range: 'Países del resto del mundo', zonos: true },
  VG: { range: 'Países del resto del mundo', zonos: true },
  VN: { range: 'Países del resto del mundo', zonos: true },
  VU: { range: 'Países del resto del mundo', zonos: true },
  WF: { range: 'Países del resto del mundo', zonos: false },
  WS: { range: 'Países del resto del mundo', zonos: false },
  YE: { range: 'Países del resto del mundo', zonos: false },
  YT: { range: 'Países del resto del mundo', zonos: true },
  ZA: { range: 'Países del resto del mundo', zonos: true },
  ZM: { range: 'Países del resto del mundo', zonos: true },
  ZW: { range: 'Países del resto del mundo', zonos: true },
}

/**
 * Países no disponibles para envíos internacionales. Figma (11695:15177) usa
 * Ucrania como ejemplo; la lista real sale de la tabla propia de países (PEI-107).
 */
export const UNAVAILABLE_COUNTRIES: ReadonlySet<string> = new Set(['UA'])

/**
 * D-38: ¿el destino va con Zonos? `override` viene del panel de la maqueta
 * («pais» = según la tabla, «con» o «sin»). Un país sin dato se toma con Zonos.
 */
export function countryUsesZonos(countryCode: string, override: string = 'pais'): boolean {
  if (override === 'con') return true
  if (override === 'sin') return false
  return COUNTRY_SHIPPING_INFO[countryCode]?.zonos ?? true
}
