export interface DestinationContact {
  readonly phone: string
  readonly address: string
  readonly postalCode: string
  readonly city: string
  readonly region: string
  readonly country: string
}

/** Datos de ejemplo por destino de las filas de Mis envíos. */
export const DESTINATIONS: Readonly<Record<string, DestinationContact>> = {
  'España - Madrid': { phone: '+34 612 345 678', address: 'Calle de Alcalá 123, 4.º B', postalCode: '28009', city: 'Madrid', region: 'Madrid', country: '🇪🇸 España' },
  'Estados Unidos - Houston': { phone: '+1 713 555 0142', address: '1200 Main St, Apt 4B', postalCode: '77002', city: 'Houston', region: 'Texas', country: '🇺🇸 Estados Unidos' },
  'Brasil - Río de Janeiro': { phone: '+55 21 91234-5678', address: 'Av. Atlântica 1702', postalCode: '22021-001', city: 'Río de Janeiro', region: 'Río de Janeiro', country: '🇧🇷 Brasil' },
  'Andorra - Andorra la Vella': { phone: '+376 812 345', address: 'Av. Meritxell 45', postalCode: 'AD500', city: 'Andorra la Vella', region: '-', country: '🇦🇩 Andorra' },
}
