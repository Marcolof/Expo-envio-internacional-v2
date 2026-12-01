import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { FlowDiagramOverlay } from './FlowDiagramOverlay'
import styles from './FlowDiagramPanel.module.css'

function ChevronIcon({ open }: { readonly open: boolean }) {
  return (
    <svg
      className={cn(styles.chevron, open && styles.chevronOpen)}
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10l5-5 5 5" />
    </svg>
  )
}

function FlowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="3" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="15" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6 9v3a3 3 0 0 0 3 3h9M14 12l3-3-3-3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Acceso flotante (esquina inferior izquierda, Figma referencia de la
 * conversación) a herramientas internas para explicarle el proyecto al
 * cliente. Hoy sólo tiene una opción. CARPETA DESCARTABLE — ver comentario
 * en `flowData.ts`: se puede borrar `src/devtools/` entero y sacar el import
 * de `AppShell.tsx` sin afectar el resto de la app.
 */
export function FlowDiagramPanel() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [diagramOpen, setDiagramOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  return (
    <div ref={rootRef} className={styles.root}>
      {menuOpen && (
        <div className={styles.menu} role="menu">
          <p className={styles.menuSubtitle}>Alcance de envío internacional</p>

          <button
            type="button"
            className={styles.menuItem}
            role="menuitem"
            onClick={() => {
              setDiagramOpen(true)
              setMenuOpen(false)
            }}
          >
            <FlowIcon />
            Ver flujo de navegación
          </button>
        </div>
      )}

      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label="Herramientas internas"
        onClick={() => setMenuOpen((current) => !current)}
      >
        <ChevronIcon open={menuOpen} />
      </button>

      {diagramOpen && <FlowDiagramOverlay onClose={() => setDiagramOpen(false)} />}
    </div>
  )
}
