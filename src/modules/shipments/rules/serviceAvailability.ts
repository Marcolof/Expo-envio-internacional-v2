import type { InternationalService } from '../types/shipment.types'

/**
 * Productos / servicios postales internacionales — D-25 (03/12/2026), definida por el usuario a
 * partir de la tabla de productos y del Manual de Productos PS-OO-001:
 *
 * | Servicio                 | Categorías                              | Peso máx. | Medidas máx.                                      |
 * |--------------------------|-----------------------------------------|-----------|---------------------------------------------------|
 * | Pequeño Paquete          | Regalo, Ayuda familiar (sin fines)      | 2 kg      | L + A + E ≤ 90 cm, ningún lado > 60, mín. 14 × 9  |
 * | Encomienda Internacional | Regalo, Ayuda familiar, Venta mercadería | 20 kg     | lado más largo ≤ 105; lado + contorno ≤ 200       |
 * | EMS Paquetería           | Regalo, Ayuda familiar, Venta mercadería | 20 kg     | ídem                                              |
 * | EMS Documentación        | Solo Documento                          | 2 kg      | sobre 30 × 40 × 5; cajas 105 / 200                |
 *
 * «Documento» queda excluido de Pequeño Paquete, Encomienda y EMS Paquetería. Sin «Muestra
 * comercial» por ahora. El rollo (L + 2Ø) no se modela: el formulario no pide la forma.
 */

export const SMALL_PACKET_MAX_KG = 2
export const DOCUMENTS_MAX_KG = 2
export const PACKAGE_MAX_WEIGHT_KG = 20
export const MAX_LONGEST_SIDE_CM = 105
export const MAX_LONGEST_PLUS_GIRTH_CM = 200
const SMALL_PACKET_MAX_SIDES_SUM_CM = 90
const SMALL_PACKET_MAX_SIDE_CM = 60
const SMALL_PACKET_MIN_LONG_CM = 14
const SMALL_PACKET_MIN_SHORT_CM = 9

export const DOCUMENT_CATEGORY = 'DOCUMENTO'

export interface PackageData {
  readonly category: string
  readonly commercial: boolean
  readonly weightKg: number | null
  /** Largo, ancho y alto en cm, o null si faltan. */
  readonly sides: readonly [number, number, number] | null
}

export interface ServiceAvailability {
  /** No corresponde a la categoría: no se muestra. */
  readonly hidden: boolean
  /** Se muestra deshabilitado con este motivo (peso o medidas). */
  readonly disabledReason: string | null
}

/** Lado más largo + contorno (2 × la suma de los otros dos lados). */
export function longestPlusGirth([a, b, c]: readonly [number, number, number]): number {
  const [longest, mid, short] = [a, b, c].sort((x, y) => y - x) as [number, number, number]
  return longest + 2 * (mid + short)
}

/** El paquete entra en algún servicio (límites generales de Encomienda / EMS). */
export function exceedsInternationalMeasures(sides: readonly [number, number, number]): boolean {
  return Math.max(...sides) > MAX_LONGEST_SIDE_CM || longestPlusGirth(sides) > MAX_LONGEST_PLUS_GIRTH_CM
}

function smallPacketMeasuresOk(sides: readonly [number, number, number]): boolean {
  const sorted = [...sides].sort((x, y) => y - x) as [number, number, number]
  return (
    sides.reduce((sum, s) => sum + s, 0) <= SMALL_PACKET_MAX_SIDES_SUM_CM &&
    sorted[0] <= SMALL_PACKET_MAX_SIDE_CM &&
    sorted[0] >= SMALL_PACKET_MIN_LONG_CM &&
    sorted[1] >= SMALL_PACKET_MIN_SHORT_CM
  )
}

export function serviceAvailability(service: InternationalService, data: PackageData): ServiceAvailability {
  const isDocument = data.category === DOCUMENT_CATEGORY
  const hidden =
    (service === 'EMS_DOCUMENTACION' && !isDocument) ||
    (service !== 'EMS_DOCUMENTACION' && isDocument) ||
    (service === 'PEQUENO_PAQUETE' && data.commercial)
  if (hidden) return { hidden: true, disabledReason: null }

  const w = data.weightKg
  if (service === 'PEQUENO_PAQUETE') {
    if (w !== null && w > SMALL_PACKET_MAX_KG) return { hidden: false, disabledReason: 'No disponible: admite hasta 2 kg.' }
    if (data.sides !== null && !smallPacketMeasuresOk(data.sides)) {
      return {
        hidden: false,
        disabledReason:
          'No disponible por las medidas: la suma de los lados hasta 90 cm, ningún lado mayor a 60 cm y como mínimo 14 × 9 cm.',
      }
    }
  }
  if (service === 'EMS_DOCUMENTACION' && w !== null && w > DOCUMENTS_MAX_KG) {
    return { hidden: false, disabledReason: 'No disponible: admite hasta 2 kg.' }
  }
  return { hidden: false, disabledReason: null }
}
