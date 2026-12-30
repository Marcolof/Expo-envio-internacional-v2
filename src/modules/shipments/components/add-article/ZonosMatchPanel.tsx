import { Button } from '@/shared/ui/Button'
import styles from './ZonosMatchPanel.module.css'

export const ZONOS_MATCH_TITLE_ID = 'zonos-match-title'

/** Panel del modal «Agregar artículo»: la declaración tiene que coincidir con la de Zonos. */
export function ZonosMatchPanel({ onConfirm }: { readonly onConfirm: () => void }) {
  return (
    <div className={styles.panel}>
      <h2 id={ZONOS_MATCH_TITLE_ID} className={styles.title}>
        Tu declaración tiene que coincidir con la de Zonos
      </h2>
      <p className={styles.text}>
        Antes de pagar, vas a declarar estos mismos artículos en el sitio de Zonos. Vas a tener a mano lo que declaraste
        acá.
      </p>
      <div className={styles.box}>
        <h3 className={styles.boxTitle}>Qué tiene que coincidir</h3>
        <p className={styles.text}>La descripción, la cantidad y el precio unitario de cada artículo.</p>
      </div>
      <Button variant="primary" fullWidth onClick={onConfirm}>
        Entendido
      </Button>
    </div>
  )
}
