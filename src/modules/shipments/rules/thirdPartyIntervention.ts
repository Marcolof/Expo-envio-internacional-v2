/**
 * Algunas posiciones arancelarias pueden tener intervención de terceros organismos. Solo con fines
 * comerciales (son los únicos artículos con posición arancelaria). La declaración se acepta en el
 * paso 1 del modal «Agregar artículo» (Figma 17307:60780 y 17273:60844).
 *
 * Maqueta: en el producto el dato lo informa el servicio de la posición arancelaria. Acá se simula
 * con los capítulos de alimentos: 09.03 (yerba mate) y 2008 (frutos secos, como la captura de DEV).
 */
const INTERVENTION_PREFIXES = ['0903', '2008'] as const

export const THIRD_PARTY_NOTICE_TITLE =
  'Esta posición arancelaria podría tener intervención de terceros organismos'
export const THIRD_PARTY_NOTICE_BODY = 'Para continuar, aceptá la siguiente declaración.'
export const THIRD_PARTY_CHECKBOX_LABEL =
  'Declaro que la posición arancelaria de la mercadería exportada no requiere intervención, autorización ni control previo de terceros organismos.'
export const THIRD_PARTY_ERROR = 'Debés aceptar la declaración para continuar.'
export const THIRD_PARTY_ACCEPTED_HELP =
  'Declaraste que la posición arancelaria de la mercadería exportada no requiere intervención, autorización ni control previo de terceros organismos.'
export const THIRD_PARTY_DETAIL_NOTICE =
  'Uno de los artículos declarados tiene una posición arancelaria que podría tener intervención de terceros organismos. La declaración se aceptó al cargar el artículo.'

export function requiresThirdPartyAgreement(harmonizedCode: string): boolean {
  const digits = harmonizedCode.replace(/\D/g, '')
  return digits !== '' && INTERVENTION_PREFIXES.some((prefix) => digits.startsWith(prefix))
}
