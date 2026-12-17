/**
 * Chrome de navegación de la maqueta (réplica visual del HTML de referencia).
 *
 * Ningún ítem navega: son datos para pintar el sidebar y el menú de usuario.
 * La única ruta real de la app es `/` (Nuevo envío | Paquetería).
 *
 * Los íconos son los PNG originales del sitio real, recortados a mano
 * (`documentation/` no lo detalla porque fue un ajuste puntual de assets, no
 * de código): cada uno traía un margen transparente distinto dentro del
 * canvas (32×32, 22×25, 22×21, 28×28, 39×39…), así que aunque comparten color
 * y estilo, se veían de tamaños distintos en el riel. Se recortó el margen
 * transparente de cada uno para que el dibujo ocupe una proporción pareja
 * de su lienzo — el archivo sigue siendo el mismo PNG de producción.
 */

import addIcon from '@/assets/icons/add.png'
import cajaIcon from '@/assets/icons/caja.png'
import enchufeIcon from '@/assets/icons/enchufe.png'
import homeIcon from '@/assets/icons/home.png'
import monedaIcon from '@/assets/icons/moneda.png'
import personaIcon from '@/assets/icons/persona.png'
import serviciosIcon from '@/assets/icons/servicios.png'

/** Única ruta de la maqueta. */
export const ROUTES = {
  newShipment: '/',
} as const

/** Ítem del riel desktop (iconos, como `#contenedorSidebarPagina`). */
export interface SidebarRailItem {
  readonly id: string
  readonly label: string
  readonly icon: string
  /** En el original sólo aparecen en el riel mobile (`d-lg-none`). */
  readonly mobileOnly?: boolean
  /** Ruta de la maqueta, si el ítem navega. */
  readonly to?: string
}

/**
 * Riel lateral del HTML de referencia:
 * Panel, Mis Envíos, Servicios, Mi Saldo, Integraciones
 * (+ Mi perfil / Nuevo envío sólo en mobile).
 */
export const SIDEBAR_RAIL: readonly SidebarRailItem[] = [
  { id: 'panel', label: 'Panel', icon: homeIcon },
  // HTML de la PM v2: Mis envíos internacionales se abre desde este ícono.
  { id: 'mis-envios', label: 'Mis Envios - Pendientes', icon: cajaIcon, to: '/internacional/envios' },
  { id: 'servicios', label: 'Servicios - Oficios judiciales', icon: serviciosIcon },
  { id: 'mi-saldo', label: 'Mi Saldo - Movimientos saldo', icon: monedaIcon },
  { id: 'integraciones', label: 'Integraciones', icon: enchufeIcon },
  { id: 'mi-perfil', label: 'Mi perfil', icon: personaIcon, mobileOnly: true },
  { id: 'nuevo-envio', label: 'Nuevo envío', icon: addIcon, mobileOnly: true },
]

/** Subítem del cajón. Solo navega si tiene `to`. */
export interface SidebarDrawerChild {
  readonly label: string
  readonly to?: string
}

/** Entrada del cajón mobile (offcanvas). */
export interface SidebarDrawerItem {
  readonly id: string
  readonly label: string
  readonly icon: string
  readonly children?: readonly SidebarDrawerChild[]
  /** En el original: `d-lg-none`. */
  readonly mobileOnly?: boolean
}

/**
 * Menú del cajón (hamburguesa), como Mi Correo QA (17/12/2026).
 * Solo «Envíos pagados» y «Envíos pendientes» navegan: los dos llevan a Mis envíos
 * internacional, porque en la pestaña Internacional no hay pagados/pendientes.
 * El resto de los ítems es decorativo.
 */
export const SIDEBAR_DRAWER: readonly SidebarDrawerItem[] = [
  { id: 'panel', label: 'Panel', icon: homeIcon },
  {
    id: 'mis-envios',
    label: 'Mis envíos',
    icon: cajaIcon,
    children: [
      { label: 'Envíos pagados', to: '/internacional/envios' },
      { label: 'Envíos pendientes', to: '/internacional/envios' },
      { label: 'Envíos de usuarios' },
    ],
  },
  {
    id: 'servicios',
    label: 'Servicios',
    icon: serviciosIcon,
    children: [{ label: 'Oficios judiciales' }, { label: 'Mis Comunicaciones Digitales' }],
  },
  {
    id: 'mi-saldo',
    label: 'Mi saldo',
    icon: monedaIcon,
    children: [{ label: 'Saldo: $*** ARS' }, { label: 'Recargar saldo' }, { label: 'Movimientos' }, { label: 'Comprobantes' }],
  },
  { id: 'integraciones', label: 'Integraciones', icon: enchufeIcon },
  {
    id: 'mi-cuenta',
    label: 'Mi cuenta',
    icon: personaIcon,
    mobileOnly: true,
    children: [
      { label: 'Mi Perfil' },
      { label: 'Agregar Usuarios' },
      { label: 'Mis Promociones' },
      { label: 'Estadísticas' },
      { label: 'Ingresar Reclamos' },
      { label: 'Cerrar sesión' },
    ],
  },
  { id: 'nuevo-envio', label: 'Nuevo envío', icon: addIcon, mobileOnly: true },
]

/** Ítems del desplegable "Mi cuenta" del header (HTML de referencia). */
export const HEADER_USER_MENU: readonly string[] = [
  'Mi Perfil',
  'Agregar Usuarios',
  'Mis Promociones',
  'Estadísticas',
  'Ingresar Reclamos',
  'Cerrar sesión',
]
