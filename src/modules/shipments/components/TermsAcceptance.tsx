import { Checkbox } from '@/shared/ui/Checkbox'
import styles from './TermsAcceptance.module.css'

/** Archivo de ejemplo en `public/`: para poner el definitivo, reemplazarlo con el mismo nombre. */
const TERMS_PDF = '/documentos/terminos-y-condiciones.pdf'

/** Mensajes de la Error Box: cada casilla sin aceptar suma el suyo. */
export const CUSTOMS_REPRESENTATION_ERROR =
  'Debés aceptar la representación de Correo Argentino ante el servicio aduanero para continuar.'
export const TERMS_ERROR = 'Debés aceptar los términos y condiciones para continuar.'

export interface TermsAcceptanceProps {
  /** Casilla de verificación aduanera; se oculta con la regla «Representación ante Aduana» apagada. */
  readonly showCustoms: boolean
  readonly customsAccepted: boolean
  readonly onCustomsChange: (accepted: boolean) => void
  readonly termsAccepted: boolean
  readonly onTermsChange: (accepted: boolean) => void
  /** Errores visibles del formulario: marcan en rojo la casilla que falta. */
  readonly errors: readonly string[]
}

/**
 * «Términos y condiciones» del paso Destino (Figma 17340:63590, D-67): dos aceptaciones
 * obligatorias, iguales con y sin fines comerciales.
 */
export function TermsAcceptance({
  showCustoms,
  customsAccepted,
  onCustomsChange,
  termsAccepted,
  onTermsChange,
  errors,
}: TermsAcceptanceProps) {
  return (
    <div className={styles.terms} role="group" aria-label="Términos y condiciones">
      {showCustoms && (
        <Checkbox
          id="customs-representation"
          label="El servicio aduanero puede determinar la verificación física de tu mercadería. En este caso Correo Argentino está autorizado a representarte en dicho acto, conforme a lo establecido en el artículo 80, apartado 1, del Decreto 604/2026."
          checked={customsAccepted}
          onChange={onCustomsChange}
          invalid={errors.includes(CUSTOMS_REPRESENTATION_ERROR)}
        />
      )}
      <div className={styles.termsRow}>
        <Checkbox
          id="terms-accepted"
          label="Acepto los términos y condiciones."
          checked={termsAccepted}
          onChange={onTermsChange}
          invalid={errors.includes(TERMS_ERROR)}
        />
        {/* Fuera del label: abrir el PDF no marca la casilla. */}
        <a
          className={styles.more}
          href={TERMS_PDF}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ver más sobre los términos y condiciones (PDF, se abre en otra pestaña)"
        >
          Ver más
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </a>
      </div>
    </div>
  )
}
