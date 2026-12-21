import type { InternationalService } from '../types/shipment.types'

/**
 * Productos / servicios postales internacionales — D-25 (03/12/2026), definida por el usuario a
 * partir de la tabla de productos y del Manual de Productos PS-OO-001:
 *
 * | Servicio                 | Categorías                              | Peso máx. | Medidas máx.                                      |
 * |--------------------------|-----------------------------------------|-----------|---------------------------------------------------|
 * | Pequeño Paquete          | Regalo, Ayuda familiar (sin fines)      | 2 kg      | L + A + E ≤ 90 cm, ningún lado > 60, mín. 14 × 9  |
 * | Encomienda Internacional | Regalo, Ayuda familiar, Venta mercadería | 20 kg     | lado más largo ≤ 105; lado + contorno ≤ 200       |
 * | EMS Paquetería           | Regalo, Ayuda familiar, Venta mercadería | 20 kg     | ídem (PM-34: L + A + E ≤ 105, ningún lado > 90)   |
 * | EMS Documentación        | Solo Documento                          | 2 kg      | sobre 30 × 40 × 5; cajas 105 / 200                |
 *
 * PM-09 (16/12/2026): por ahora solo Pequeño Paquete y EMS Paquetería (como DEV). Documento va por
 * EMS Paquetería; Encomienda y EMS Documentación no se ofrecen. Sin «Muestra
 * comercial» por ahora. El rollo (L + 2Ø) no se modela: el formulario no pide la forma.
 */

export const SMALL_PACKET_MAX_KG = 2
export const DOCUMENTS_MAX_KG = 2
export const PACKAGE_MAX_WEIGHT_KG = 20
/**
 * D-62 (21/12/2026, regla de DEV QA para EMS): el lado más largo hasta 90 cm y el lado más largo
 * más el perímetro (largo + 2 × (ancho + alto)) hasta 105 cm. Reemplaza a PM-34 (suma de lados ≤ 105).
 */
export const MAX_LENGTH_PLUS_GIRTH_CM = 105
export const MAX_SIDE_CM = 90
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

/** D-62: qué medida máxima se excede (como DEV, se informa una por vez), o null si entra. */
export function internationalMeasuresExceeded(
  sides: readonly [number, number, number],
): 'LONGEST_SIDE' | 'LENGTH_PLUS_GIRTH' | null {
  const [longest, middle, shortest] = [...sides].sort((x, y) => y - x) as [number, number, number]
  if (longest > MAX_SIDE_CM) return 'LONGEST_SIDE'
  if (longest + 2 * (middle + shortest) > MAX_LENGTH_PLUS_GIRTH_CM) return 'LENGTH_PLUS_GIRTH'
  return null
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
  // PM-09 (16/12/2026): quedan Pequeño Paquete y EMS Paquetería. Documento sale por EMS Paquetería
  // (sin EMS Documentación); Pequeño Paquete sigue siendo solo Regalo y Ayuda familiar, sin fines comerciales.
  const hidden =
    service === 'EMS_DOCUMENTACION' ||
    service === 'ENCOMIENDA_INTERNACIONAL' ||
    (service === 'PEQUENO_PAQUETE' && (isDocument || data.commercial))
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
  return { hidden: false, disabledReason: null }
}
