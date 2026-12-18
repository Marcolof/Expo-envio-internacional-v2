/**
 * Provincias o estados y ciudades del país de destino (D-57, 18/12/2026, brecha 5.11).
 *
 * En DEV (ambiente QA) las dos listas vienen del backend: Provincia / estado es un select y Ciudad
 * un buscador con las ciudades de la provincia elegida, más la opción «Otros» para escribirla.
 * El prototipo no reproduce el catálogo real: trae una muestra para los países de ejemplo y una
 * lista genérica para el resto.
 */

export interface DestinationRegion {
  readonly name: string
  readonly cities: readonly string[]
}

const REGIONS: Readonly<Record<string, readonly DestinationRegion[]>> = {
  UY: [
    { name: 'Canelones', cities: ['Canelones', 'Ciudad de la Costa', 'Las Piedras', 'Pando', 'Santa Lucía'] },
    { name: 'Colonia', cities: ['Carmelo', 'Colonia del Sacramento', 'Juan Lacaze', 'Nueva Helvecia'] },
    { name: 'Maldonado', cities: ['Maldonado', 'Piriápolis', 'Punta del Este', 'San Carlos'] },
    { name: 'Montevideo', cities: ['Montevideo'] },
    { name: 'Paysandú', cities: ['Guichón', 'Paysandú', 'Quebracho'] },
    { name: 'Salto', cities: ['Constitución', 'Salto'] },
  ],
  ES: [
    { name: 'Barcelona', cities: ['Badalona', 'Barcelona', 'Hospitalet de Llobregat', 'Sabadell', 'Terrassa'] },
    { name: 'Madrid', cities: ['Alcalá de Henares', 'Alcobendas', 'Getafe', 'Leganés', 'Madrid', 'Móstoles'] },
    { name: 'Málaga', cities: ['Benalmádena', 'Fuengirola', 'Málaga', 'Marbella'] },
    { name: 'Sevilla', cities: ['Dos Hermanas', 'Sevilla', 'Utrera'] },
    { name: 'Valencia', cities: ['Gandía', 'Paterna', 'Torrent', 'Valencia'] },
  ],
  US: [
    { name: 'California', cities: ['Los Angeles', 'San Diego', 'San Francisco', 'San José'] },
    { name: 'Florida', cities: ['Jacksonville', 'Miami', 'Orlando', 'Tampa'] },
    { name: 'New York', cities: ['Buffalo', 'New York', 'Rochester'] },
    { name: 'Texas', cities: ['Austin', 'Dallas', 'Houston', 'San Antonio'] },
  ],
  BR: [
    { name: 'Bahia', cities: ['Feira de Santana', 'Salvador', 'Vitória da Conquista'] },
    { name: 'Minas Gerais', cities: ['Belo Horizonte', 'Contagem', 'Uberlândia'] },
    { name: 'Rio de Janeiro', cities: ['Niterói', 'Petrópolis', 'Rio de Janeiro'] },
    { name: 'Rio Grande do Sul', cities: ['Caxias do Sul', 'Pelotas', 'Porto Alegre'] },
    { name: 'São Paulo', cities: ['Campina do Monte Alegre', 'Campinas', 'Nova Campina', 'Santos', 'São Paulo'] },
  ],
  CL: [
    { name: 'Biobío', cities: ['Concepción', 'Los Ángeles', 'Talcahuano'] },
    { name: 'Metropolitana de Santiago', cities: ['Puente Alto', 'Santiago', 'Maipú'] },
    { name: 'Valparaíso', cities: ['Viña del Mar', 'Valparaíso', 'Quilpué'] },
  ],
  AD: [
    { name: 'Andorra la Vella', cities: ['Andorra la Vella', 'Santa Coloma'] },
    { name: 'Escaldes-Engordany', cities: ['Escaldes-Engordany'] },
    { name: 'La Massana', cities: ['Arinsal', 'La Massana'] },
  ],
  PY: [
    { name: 'Alto Paraná', cities: ['Ciudad del Este', 'Hernandarias', 'Presidente Franco'] },
    { name: 'Asunción', cities: ['Asunción'] },
    { name: 'Central', cities: ['Fernando de la Mora', 'Luque', 'San Lorenzo'] },
  ],
  IT: [
    { name: 'Lazio', cities: ['Latina', 'Roma'] },
    { name: 'Lombardia', cities: ['Bergamo', 'Brescia', 'Milano'] },
    { name: 'Piemonte', cities: ['Novara', 'Torino'] },
  ],
  MX: [
    { name: 'Ciudad de México', cities: ['Ciudad de México'] },
    { name: 'Jalisco', cities: ['Guadalajara', 'Puerto Vallarta', 'Zapopan'] },
    { name: 'Nuevo León', cities: ['Monterrey', 'San Nicolás de los Garza'] },
  ],
}

/** Muestra para los países que el prototipo no detalla. */
const GENERIC_REGIONS: readonly DestinationRegion[] = [
  { name: 'Región Capital', cities: ['Ciudad capital', 'Ciudad del puerto'] },
  { name: 'Región Norte', cities: ['Ciudad del norte', 'Villa del norte'] },
  { name: 'Región Sur', cities: ['Ciudad del sur', 'Villa del sur'] },
]

export function destinationRegions(countryCode: string): readonly DestinationRegion[] {
  return REGIONS[countryCode] ?? GENERIC_REGIONS
}

export function destinationCities(countryCode: string, region: string): readonly string[] {
  return destinationRegions(countryCode).find((r) => r.name === region)?.cities ?? []
}
