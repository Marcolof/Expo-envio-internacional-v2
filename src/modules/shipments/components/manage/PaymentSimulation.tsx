import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import mpLogo from '@/assets/payment/mercadopago-logo.png'
import mpDinero from '@/assets/payment/mp-dinero.svg'
import mpCredito from '@/assets/payment/mp-credito.svg'
import mpMastercard from '@/assets/payment/mp-mastercard.svg'
import hcaptchaIcon from '@/assets/payment/hcaptcha.svg'
import correoLogo from '@/assets/img/CorreoArgentino-MiCorreo.png'
import styles from './PaymentSimulation.module.css'

/**
 * Simulación del pago (maqueta): verificación de seguridad y Mercado Pago.
 * Figma 15962:36492 (verificación), 15962:38854 (usuario logueado),
 * 15962:38914 (procesando) y 15962:38916 / 15960:352291 (pago acreditado).
 * Íconos: frame «icons» 15969:353691. Son réplicas para recorrer el flujo.
 */

/* --- Verificación de seguridad (Figma 15962:36492) ------------------------ */

export function SecurityCheckModal({ onPassed }: { readonly onPassed: () => void }) {
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (!checking) return
    const timer = window.setTimeout(onPassed, 700)
    return () => window.clearTimeout(timer)
  }, [checking, onPassed])

  return createPortal(
    <div className={styles.backdrop}>
      <div className={styles.securityCard} role="dialog" aria-modal="true" aria-labelledby="security-title">
        <div className={styles.securityHeader}>
          <span className={styles.securityLogo} aria-hidden="true">
            <img src={correoLogo} alt="" />
          </span>
          <span>
            <span className={styles.securityDomain}>www.correoargentino.com.ar</span>
            <strong className={styles.securityNeed}>Requiere confirmación de seguridad</strong>
          </span>
        </div>
        <div className={styles.securityBody}>
          <h2 id="security-title" className={styles.securityTitle}>
            www.correoargentino.com.ar Additional security check is required
          </h2>
          <label className={styles.captcha}>
            <input type="checkbox" checked={checking} onChange={() => setChecking(true)} disabled={checking} />
            <span>Soy humano</span>
            <span className={styles.captchaBrand}>
              <img src={hcaptchaIcon} alt="" width={30} height={30} />
              <span className={styles.captchaName}>hCaptcha</span>
              <span className={styles.captchaLinks}>Privacidad - Condiciones</span>
            </span>
          </label>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* --- Mercado Pago (Figma 15962:38854 a 38916) ----------------------------- */

type MpStep = 'CHOOSE' | 'PROCESSING' | 'DONE'

const METHODS = [
  { id: 'dinero', title: 'Dinero disponible', sub: '$ 150.000,00', icon: mpDinero, paidWith: 'Con dinero disponible', badge: 'RECOMENDADO' },
  { id: 'tarjeta', title: 'Tarjeta de Crédito', sub: 'Mercado Pago **** 1234', icon: mpMastercard, paidWith: 'Con tarjeta de crédito' },
  { id: 'credito', title: 'Mercado Crédito', sub: 'Límite disponible: $ 500.000', sub2: 'Hasta 12 cuotas', icon: mpCredito, paidWith: 'Con Mercado Crédito' },
] as const

export interface MercadoPagoCheckoutProps {
  readonly amountLabel: string
  readonly onBack: () => void
  readonly onPaid: () => void
}

function MpHeader() {
  return (
    <header className={styles.mpHeader}>
      <div className={styles.mpContainer}>
        <img src={mpLogo} alt="Mercado Pago" className={styles.mpLogo} />
        <span className={styles.mpUser}>Nombre Apellido... ⌄</span>
      </div>
    </header>
  )
}

export function MercadoPagoCheckout({ amountLabel, onBack, onPaid }: MercadoPagoCheckoutProps) {
  const [step, setStep] = useState<MpStep>('CHOOSE')
  const [methodId, setMethodId] = useState<(typeof METHODS)[number]['id']>('dinero')
  const method = METHODS.find((item) => item.id === methodId) ?? METHODS[0]

  useEffect(() => {
    if (step === 'PROCESSING') {
      const timer = window.setTimeout(() => setStep('DONE'), 1500)
      return () => window.clearTimeout(timer)
    }
    if (step === 'DONE') {
      // «En 3 segundos te llevaremos a MiCorreo.»
      const timer = window.setTimeout(onPaid, 3000)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [step, onPaid])

  return createPortal(
    <div
      className={step === 'PROCESSING' ? styles.mpPageLight : styles.mpPage}
      role="dialog"
      aria-modal="true"
      aria-label="Mercado Pago (simulado)"
    >
      <MpHeader />

      {step === 'CHOOSE' && (
        <div className={styles.mpLayout}>
          <section>
            <div className={styles.mpTitleRow}>
              <h2 className={styles.mpTitle}>¿Cómo querés pagar?</h2>
              <span className={styles.mpLink}>Ingresar un cupón ⌄</span>
            </div>
            <div className={styles.mpCard}>
              {METHODS.map((option) => (
                <label key={option.id} className={styles.mpOption}>
                  <input
                    type="radio"
                    name="mp-method"
                    className={styles.mpRadio}
                    checked={methodId === option.id}
                    onChange={() => setMethodId(option.id)}
                  />
                  <img src={option.icon} alt="" className={styles.mpIcon} />
                  <span className={styles.mpOptionText}>
                    <span>{option.title}</span>
                    <small>{option.sub}</small>
                    {'sub2' in option && <small>{option.sub2}</small>}
                  </span>
                  {'badge' in option && <span className={styles.mpBadge}>{option.badge}</span>}
                </label>
              ))}
              <span className={styles.mpOther}>
                Elegir otro medio de pago <span aria-hidden="true">›</span>
              </span>
            </div>
            <button type="button" className={styles.mpBack} onClick={onBack}>
              ← Volver a la tienda
            </button>
          </section>

          <aside>
            <p className={styles.mpMerchant}>
              <span className={styles.mpMerchantLogo} aria-hidden="true">
                <img src={correoLogo} alt="" />
              </span>
              MiCorreo
            </p>
            <div className={styles.mpCard}>
              <div className={styles.mpSummary}>
                <h3>Detalles del pago</h3>
                <p className={styles.mpRow}>
                  <span>
                    MiCorreo (p 128850367)
                    <br />
                    FACTURA
                  </span>
                  <span>{amountLabel}</span>
                </p>
                <p className={styles.mpRowTotal}>
                  <span>Pagás</span>
                  <strong>{amountLabel}</strong>
                </p>
                <button type="button" className={styles.mpPay} onClick={() => setStep('PROCESSING')}>
                  Pagar
                </button>
                <small className={styles.mpSecure}>
                  <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                    <rect x="0.5" y="5" width="9" height="6.5" rx="1" fill="#bdbdbd" />
                    <path d="M2.5 5V3.5a2.5 2.5 0 0 1 5 0V5" fill="none" stroke="#bdbdbd" strokeWidth="1.2" />
                  </svg>
                  Pago seguro
                </small>
              </div>
            </div>
          </aside>
        </div>
      )}

      {step === 'PROCESSING' && (
        <div className={styles.mpProcessing} role="status">
          <span className={styles.mpSpinner} aria-hidden="true" />
          <span className="visually-hidden">Procesando el pago</span>
        </div>
      )}

      {step === 'DONE' && (
        <>
          <div className={styles.mpBand} aria-hidden="true" />
          <div className={styles.mpDone}>
            <div className={styles.mpCard}>
              <div className={styles.mpDoneHead}>
                <span>
                  <strong className={styles.mpDoneTitle}>¡Listo! Tu pago ya se acreditó</strong>
                  <small className={styles.mpMuted}>Operación #123456789012</small>
                </span>
                <span className={styles.mpCheck} aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <path d="M4 9.5l3.2 3L14 5.5" stroke="#00a650" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>
            </div>
            <div className={styles.mpCard}>
              <div className={styles.mpDoneDetail}>
                <img src={method.icon} alt="" className={styles.mpIconSmall} />
                <span className={styles.mpDoneDetailText}>
                  <span>Pagaste {amountLabel}</span>
                  <small className={styles.mpMuted}>{method.paidWith}</small>
                  <button type="button" className={styles.mpReceipt}>
                    Ver comprobante
                  </button>
                </span>
              </div>
            </div>
            <div className={styles.mpFooter}>
              <button type="button" className={styles.mpBack} onClick={onPaid}>
                ← Volver a MiCorreo
              </button>
              <span className={styles.mpRedirect}>
                <span className={styles.mpSpinnerSmall} aria-hidden="true" />
                En 3 segundos te llevaremos a MiCorreo.
              </span>
            </div>
          </div>
        </>
      )}
    </div>,
    document.body,
  )
}
