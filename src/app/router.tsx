import { Navigate, Route, Routes } from 'react-router-dom'
import {
  CheckoutPage,
  InternationalBulkShipmentPage,
  InternationalShipmentPage,
  InternationalShipmentsListPage,
  LabelPreviewPage,
  ManageShipmentPage,
  NewShipmentPage,
} from '@/modules/shipments'
import { AppShell } from './AppShell'

/**
 * Maqueta visual:
 *   `/`                        → alta de envío nacional (réplica de `/envioCla`).
 *   `/internacional`           → alta de envío internacional, carga individual.
 *   `/internacional/masivo`    → alta de envío internacional, carga masiva (estática).
 *   `/checkout`                → "Realizá tu pago" de los envíos ya cotizados.
 *   `/internacional/envios`    → Mis envíos internacional (Figma 15876:37121).
 *   `/internacional/envios/:id/gestionar` → Gestionar: Tributos · Pago · Factura E y Éxito.
 *   `/rotulo/:id`              → rótulo en pestaña nueva, sin layout (D-04).
 * Cualquier otra URL vuelve al alta nacional.
 */
export function AppRouter() {
  return (
    <Routes>
      <Route path="rotulo/:id" element={<LabelPreviewPage />} />
      <Route element={<AppShell />}>
        <Route index element={<NewShipmentPage />} />
        <Route path="internacional" element={<InternationalShipmentPage />} />
        <Route path="internacional/masivo" element={<InternationalBulkShipmentPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="internacional/envios" element={<InternationalShipmentsListPage />} />
        <Route path="internacional/envios/:id/gestionar" element={<ManageShipmentPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
