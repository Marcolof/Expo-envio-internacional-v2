import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import logo from '@/assets/img/correo-argentino-azul.svg'
// Panel de la maqueta: no es producto (ver AppShell).
import { SimulationPanel } from '@/demo/SimulationPanel'
import { ChevronDownIcon } from '../components/icons'
import styles from './BackofficeShell.module.css'

/** Operador logueado (ficticio). Figma usa el mismo nombre que el remitente de ejemplo; acá se separa. */
const OPERATOR = { name: 'Martina Gómez', email: 'mgomez@correoargentino.com.ar' }

/**
 * Layout del Backoffice internacional: encabezado amarillo con el logo, «BO
 * Internacional» y el operador (Figma `Header-base`, 80 px). Sin sidebar.
 */
export function BackofficeShell() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (event: MouseEvent) => {
      if (menuRef.current !== null && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/backoffice/envios" className={styles.brand}>
          <img src={logo} alt="Correo Argentino" className={styles.logo} />
        </Link>
        <span className={styles.divider} aria-hidden="true" />
        <span className={styles.appName}>BO Internacional</span>

        <div className={styles.user} ref={menuRef}>
          <button
            type="button"
            className={styles.userButton}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className={styles.avatar} aria-hidden="true">
              {OPERATOR.name.charAt(0)}
            </span>
            <span className={styles.userText}>
              <span className={styles.userName}>{OPERATOR.name}</span>
              <span className={styles.userEmail}>{OPERATOR.email}</span>
            </span>
            <ChevronDownIcon />
          </button>
          {menuOpen && (
            <div className={styles.menu} role="menu">
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => navigate('/backoffice/login')}
              >
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <SimulationPanel />
    </div>
  )
}
