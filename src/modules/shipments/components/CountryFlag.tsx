import * as Flags from 'country-flag-icons/react/3x2'
import type { ComponentType, SVGProps } from 'react'

type FlagComponent = ComponentType<SVGProps<SVGSVGElement> & { title?: string }>

/**
 * Bandera de un país por código ISO (PEI-294, «Hecho en»). A diferencia de
 * `PhoneCountryCodeSelect`, acá se necesitan todas las banderas: el listado es
 * de todos los países del mundo, así que se importa el paquete completo.
 * SVG reales, no emoji: en Windows los glifos de bandera no existen.
 */
export function CountryFlag({ code, className }: { readonly code: string; readonly className?: string }) {
  const Flag = (Flags as unknown as Record<string, FlagComponent | undefined>)[code]
  if (Flag === undefined) return null
  return <Flag className={className} aria-hidden="true" />
}
