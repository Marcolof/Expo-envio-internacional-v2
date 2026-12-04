import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'
import styles from './InternationalInfoModal.module.css'

/** D-37 (04/12/2026): pedido del cliente, texto literal. Figma 14469:65546 y 14459:54298. */
const SFC_LIMIT_NOTICE =
  'Tené en cuenta que los envíos sin fines comerciales tienen un límite de USD 5.000 mensuales por remitente (Decreto 604/2026, art. 2); si lo superás, Aduana puede frenar el paquete.'

export interface InternationalInfoModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
  /** `commercial`: Figma 14459:53985, se abre al activar «Envío con fines comerciales». */
  readonly variant?: 'default' | 'commercial'
}

/**
 * «Información a tener en cuenta» — Figma 14469:65168.
 * Se abre al entrar a Nuevo envío internacional y se vuelve a abrir desde el
 * link «Información a tener en cuenta» del paso Declaración.
 *
 * Los «(hacé click acá)» no tienen destino definido en Figma: se muestran con
 * estilo de link y sin navegación hasta que se definan las URL.
 */
export function InternationalInfoModal({ isOpen, onClose, variant = 'default' }: InternationalInfoModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      labelledById="international-info-title"
      size="md"
      footer={
        <div className={styles.footer}>
          <div className={styles.action}>
            <Button variant="primary" fullWidth onClick={onClose}>
              Entendido
            </Button>
          </div>
        </div>
      }
    >
      <h2 id="international-info-title" className={styles.title}>
        Información a tener en cuenta
      </h2>
      <div className={styles.body}>
        {/* D-37: límite de los envíos sin fines comerciales. Sin fines: primer párrafo; con fines: al final. */}
        {variant === 'default' && <p className={styles.lead}>{SFC_LIMIT_NOTICE}</p>}
        {variant === 'commercial' && (
          <>
            <p className={styles.lead}>
              Te recordamos que la vía postal para la exportación con finalidad comercial no puede ser utilizada si la
              mercadería que pretendes exportar está:
            </p>
            <p className={styles.lead}>
              a) sometida a un régimen aduanero o a un tratamiento operativo específicamente normado para el control
              aduanero o;
              <br />
              b) alcanzada por cupos de exportación o;
              <br />
              c) se requiere de la intervención de terceros organismos para la exportación, o
              <br />
              d) la mercadería está sujeta a prohibiciones de carácter no económicas.
            </p>
            <p className={styles.lead}>
              Podés chequear el régimen legal y tributario de tu mercadería en la página de la Ventanilla Única de
              Comercio Exterior Argentina (VUCE) ingresando su descripción o su posición arancelaria:{' '}
              <span className={styles.link}>(hacé click acá)</span>
            </p>
          </>
        )}
        <p className={styles.listIntro}>También revisá y controlá aquí si:</p>
        <ul className={styles.list}>
          <li>
            Existen restricciones y/o condiciones de ingreso por la vía postal en el país de destino{' '}
            <span className={styles.link}>(hacé click acá)</span>.
          </li>
          <li>
            La existencia de vuelos para la vía postal al país de destino{' '}
            <span className={styles.link}>(hacé click acá)</span>.
          </li>
          <li>
            La lista de mercadería que la Unión Postal Universal (UPU) prohíbe enviar por la red postal
            internacional <span className={styles.link}>(hacé click acá)</span>.
          </li>
          <li>
            La lista de mercadería que, por razones de seguridad, no pueden ser transportadas por la vía aérea{' '}
            <span className={styles.link}>(hacé click acá)</span>.
          </li>
        </ul>
        {variant === 'commercial' && <p className={styles.closingNotice}>{SFC_LIMIT_NOTICE}</p>}
      </div>
    </Modal>
  )
}
