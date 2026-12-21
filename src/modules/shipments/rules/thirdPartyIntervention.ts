/**
 * D-66 (21/12/2026): algunas posiciones arancelarias pueden tener intervención de terceros
 * organismos. Solo con fines comerciales (son los únicos artículos con posición arancelaria).
 *
 * Maqueta: en el producto el dato lo informa el servicio de la posición arancelaria. Acá se simula
 * con los capítulos de alimentos: 09.03 (yerba mate) y 2008 (frutos secos, como la captura de DEV).
 */
const INTERVENTION_PREFIXES = ['0903', '2008'] as const

export const THIRD_PARTY_NOTICE =
  'Esta posición arancelaria puede tener intervención de terceros organismos. Para continuar, debés aceptar el acuerdo.'
export const THIRD_PARTY_CHECKBOX_LABEL = 'Acepto el acuerdo para continuar con esta posición arancelaria.'
export const THIRD_PARTY_ERROR = 'Debés aceptar el acuerdo de la posición arancelaria para continuar.'
export const THIRD_PARTY_DETAIL_NOTICE =
  'Uno de los artículos declarados tiene una posición arancelaria que puede tener intervención de terceros organismos. El acuerdo se aceptó al declarar el contenido.'

export function requiresThirdPartyAgreement(harmonizedCode: string): boolean {
  const digits = harmonizedCode.replace(/\D/g, '')
  return digits !== '' && INTERVENTION_PREFIXES.some((prefix) => digits.startsWith(prefix))
}
