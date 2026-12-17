import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { ChatBubble } from '@/shared/layout/ChatBubble'
import { Footer } from '@/shared/layout/Footer'
import { Header } from '@/shared/layout/Header'
import { Sidebar } from '@/shared/layout/Sidebar'
// Panel de la maqueta (simulaciones + diagrama de flujo). NO es producto:
// para sacarlo, borrar este import y la línea <SimulationPanel /> de abajo.
import { SimulationPanel } from '@/demo/SimulationPanel'
import styles from './AppShell.module.css'

/**
 * Layout de la maqueta: header, sidebar y contenido.
 * Chrome visual sin navegación real.
 */
export function AppShell() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  return (
    <>
      <Header onOpenMenu={() => setIsDrawerOpen(true)} />
      <Sidebar isDrawerOpen={isDrawerOpen} onCloseDrawer={() => setIsDrawerOpen(false)} />

      <div className={styles.shell}>
        <div className={styles.main}>
          <Outlet />
        </div>
        <Footer />
      </div>

      <ChatBubble />
      <SimulationPanel />
    </>
  )
}
