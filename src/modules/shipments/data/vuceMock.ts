/**
 * Respuestas simuladas de VUCE para el modal «Agregar artículo» (Figma 12795:20185).
 *
 * VUCE devuelve sugerencias (hasta 200) a partir de la descripción y, al elegir
 * una, entrega el árbol de la posición arancelaria de a un nivel por vez. Las
 * hojas son posiciones de 11 dígitos + letra y se eligen con radio.
 *
 * Datos de ejemplo:
 * - 61.09 (remeras) y 4011.20.90.6 (neumáticos, lista larga) salen tal cual de Figma.
 * - Las demás sugerencias muestran el desplegable de Figma; su árbol es mínimo,
 *   con hojas de ejemplo para poder terminar el recorrido. No son posiciones verificadas.
 */

export interface HsNode {
  readonly code: string
  readonly label: string
  /** Sin hijos = posición final (se elige con radio). */
  readonly children?: readonly HsNode[]
}

export interface VuceSuggestion {
  /** Capítulo o grupo que VUCE muestra arriba de la sugerencia. */
  readonly group: string
  readonly title: string
  /** Palabras que hacen que la sugerencia aparezca primero. */
  readonly keywords: readonly string[]
  readonly root: HsNode
}

/** Unidad de medida informada por VUCE (Figma 07: «07 - Unidad»). */
export const VUCE_DEFAULT_UNIT = 'Unidad'

/** Mínimo de caracteres para consultar a VUCE. */
export const VUCE_MIN_QUERY = 3

/** Demora simulada de VUCE (estado 02b · Buscando en VUCE). */
export const VUCE_LATENCY_MS = 700

const leaf = (code: string, label: string): HsNode => ({ code, label })

export const VUCE_SUGGESTIONS: readonly VuceSuggestion[] = [
  {
    group: 'PRENDAS Y COMPLEMENTOS (ACCESORIOS) DE VESTIR, DE PUNTO',
    title: '«T-SHIRTS» Y CAMISETAS, DE PUNTO.',
    keywords: ['remera', 'camiseta', 'tshirt', 't-shirt', 'musculosa'],
    root: {
      code: '61.09',
      label: '«T-SHIRTS» Y CAMISETAS, DE PUNTO.',
      children: [
        {
          code: '6109.10.00',
          label: 'De algodón',
          children: [
            {
              code: '6109.10.00.1',
              label: '«T-shirts»',
              children: [
                leaf('6109.10.00.110Y', 'De talle superior al 16 o sus equivalentes'),
                leaf('6109.10.00.190Z', 'Las demás'),
              ],
            },
            {
              code: '6109.10.00.2',
              label: 'Camisetas interiores',
              children: [leaf('6109.10.00.210A', 'De talle superior al 16 o sus equivalentes'), leaf('6109.10.00.290B', 'Las demás')],
            },
          ],
        },
        {
          code: '6109.90.00',
          label: 'De las demás materias textiles',
          children: [leaf('6109.90.00.100W', 'De fibras sintéticas o artificiales'), leaf('6109.90.00.900X', 'Las demás')],
        },
      ],
    },
  },
  {
    group: 'CAFÉ, TÉ, YERBA MATE Y ESPECIAS',
    title: 'YERBA MATE.',
    keywords: ['yerba', 'mate'],
    root: {
      code: '0903.00',
      label: 'YERBA MATE.',
      children: [leaf('0903.00.10.000A', 'Simplemente canchada'), leaf('0903.00.90.000B', 'Las demás')],
    },
  },
  {
    group: 'CALZADO, BOTAS Y ZAPATOS',
    title: 'ZAPATOS DE CUERO.',
    keywords: ['zapato', 'zapatilla', 'calzado', 'bota'],
    root: { code: '64.01', label: 'ZAPATOS DE CUERO.', children: [leaf('6401.10.00.000C', 'Con puntera metálica'), leaf('6401.99.00.000D', 'Los demás')] },
  },
  {
    group: 'PRODUCTOS DE COSMÉTICA Y BELLEZA',
    title: 'CREMAS HIDRATANTES Y LOCIONES.',
    keywords: ['crema', 'locion', 'cosmetica', 'belleza'],
    root: { code: '33.07', label: 'CREMAS HIDRATANTES Y LOCIONES.', children: [leaf('3307.90.00.100E', 'Cremas'), leaf('3307.90.00.900F', 'Las demás')] },
  },
  {
    group: 'MUEBLES Y DECORACIÓN',
    title: 'MESAS Y SILLAS DE MADERA.',
    keywords: ['mesa', 'silla', 'mueble', 'madera'],
    root: { code: '94.02', label: 'MESAS Y SILLAS DE MADERA.', children: [leaf('9403.60.00.100G', 'Mesas'), leaf('9401.61.00.000H', 'Sillas')] },
  },
  {
    group: 'ELECTRÓNICA Y ACCESORIOS',
    title: 'AURICULARES Y ALTAVOCES.',
    keywords: ['auricular', 'parlante', 'altavoz'],
    root: { code: '85.30', label: 'AURICULARES Y ALTAVOCES.', children: [leaf('8518.30.00.000J', 'Auriculares'), leaf('8518.22.00.000K', 'Altavoces')] },
  },
  {
    group: 'PRODUCTOS DE LIMPIEZA DEL HOGAR',
    title: 'DETERGENTES Y DESINFECTANTES.',
    keywords: ['detergente', 'desinfectante', 'limpieza'],
    root: { code: '34.01', label: 'DETERGENTES Y DESINFECTANTES.', children: [leaf('3402.20.00.000L', 'Detergentes'), leaf('3808.94.00.000M', 'Desinfectantes')] },
  },
  {
    group: 'CAUCHO Y SUS MANUFACTURAS',
    title: 'RADIALES, CON DIÁMETRO DE LLANTA IGUAL A 571,5 MM (22.5").',
    keywords: ['neumatico', 'cubierta', 'goma', 'rueda'],
    root: {
      code: '4011.20.90.6',
      label: 'Radiales, con diámetro de llanta igual a 571,5 mm (22.5")',
      children: [
        leaf('4011.20.90.61', 'Con ancho seccional igual a 255 mm'),
        leaf('4011.20.90.62', 'Con ancho seccional igual a 275 mm'),
        leaf('4011.20.90.63', 'Con ancho seccional igual a 285 mm'),
        leaf('4011.20.90.64', 'Con ancho seccional igual a 295 mm'),
        leaf('4011.20.90.65', 'Con ancho seccional igual a 305 mm'),
        leaf('4011.20.90.66', 'Con ancho seccional igual a 315 mm'),
        leaf('4011.20.90.67', 'Con ancho seccional igual a 385 mm'),
        leaf('4011.20.90.68', 'Con ancho seccional igual a 425 mm'),
        leaf('4011.20.90.69', 'De los demás anchos seccionales'),
      ],
    },
  },
]

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Como en Figma, VUCE devuelve varias sugerencias: las que coinciden van primero. */
export function searchVuce(query: string): readonly VuceSuggestion[] {
  const q = normalize(query)
  const matches = (s: VuceSuggestion) => s.keywords.some((k) => q.includes(k) || k.includes(q))
  return [...VUCE_SUGGESTIONS.filter(matches), ...VUCE_SUGGESTIONS.filter((s) => !matches(s))]
}
