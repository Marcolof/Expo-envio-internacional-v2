/**
 * Posición arancelaria rechazada por ARCA (Figma 17307:60780). Solo con fines comerciales, con y sin
 * Zonos. ARCA valida al elegir la posición en el paso 1 del modal «Agregar artículo»: si la rechaza,
 * se ve el mensaje y no se puede pasar al paso 2.
 *
 * Maqueta: la respuesta se elige en el panel.
 */
export const ARCA_REJECTION_TITLE = 'No es posible enviar este artículo.'
export const ARCA_REJECTION_BODY =
  'La posición arancelaria indica que el envío no está permitido por esta vía.'
