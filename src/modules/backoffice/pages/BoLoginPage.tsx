import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import logo from '@/assets/img/correo-argentino-azul.svg'
import { SimulationPanel } from '@/demo/SimulationPanel'
import { getFlowOptions, useAutofillRequests } from '@/demo/flow/flowProgress'
import { EyeIcon } from '../components/icons'
import styles from './BoLoginPage.module.css'

/** Usuario de la maqueta (ficticio, no es una credencial real). */
const DEMO_USER = 'USUARIODEMO1'
const DEMO_PASSWORD = 'demo1234'

/**
 * Login del Backoffice (BO-INT-EXPO-000, Figma `577:12310`).
 * Maqueta: «Ingresar» entra siempre; los errores de login están a definir.
 */
export function BoLoginPage() {
  const navigate = useNavigate()
  // Con «Completar con datos de ejemplo» prendido, el login entra completo.
  const [user, setUser] = useState(() => (getFlowOptions().autofill ? DEMO_USER : ''))
  const [password, setPassword] = useState(() => (getFlowOptions().autofill ? DEMO_PASSWORD : ''))
  const [showPassword, setShowPassword] = useState(false)

  useAutofillRequests(
    () => {
      setUser(DEMO_USER)
      setPassword(DEMO_PASSWORD)
    },
    () => {
      setUser('')
      setPassword('')
    },
  )

  const submit = (event: FormEvent) => {
    event.preventDefault()
    navigate('/backoffice/envios')
  }

  return (
    <div className={styles.page}>
      <form className={styles.card} onSubmit={submit}>
        <img src={logo} alt="Correo Argentino" className={styles.logo} />
        <h1 className={styles.title}>BO Sucursales</h1>
        <p className={styles.subtitle}>Ingresá con tu usuario de sucursal</p>

        <label className={styles.field}>
          <span className={styles.legend}>Usuario</span>
          <input
            className={styles.input}
            value={user}
            placeholder="USUARIODEMO1"
            autoComplete="off"
            onChange={(event) => setUser(event.currentTarget.value)}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.legend}>Contraseña</span>
          <input
            className={styles.input}
            type={showPassword ? 'text' : 'password'}
            value={password}
            placeholder="******"
            autoComplete="off"
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
          <button
            type="button"
            className={styles.eye}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onClick={() => setShowPassword((value) => !value)}
          >
            <EyeIcon closed={showPassword} />
          </button>
        </label>

        <button type="submit" className={styles.submit}>
          Ingresar
        </button>
      </form>

      <SimulationPanel />
    </div>
  )
}
