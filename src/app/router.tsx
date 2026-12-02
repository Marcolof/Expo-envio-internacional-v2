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
import { BackofficeShell, BoHistoryPage, BoLoginPage, BoShipmentDetailPage } from '@/modules/backoffice'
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
 *   `/backoffice/login`        → Backoffice internacional: login (BO-INT-EXPO-000).
 *   `/backoffice/envios`       → Histórico de envíos Expo (BO-INT-EXPO-107).
 *   `/backoffice/envios/:id`   → Detalle del envío en el BO (mismo ID que Mis envíos).
 * Cualquier otra URL vuelve al alta nacional.
 */
export function AppRouter() {
  return (
    <Routes>
      <Route path="rotulo/:id" element={<LabelPreviewPage />} />
      <Route path="backoffice/login" element={<BoLoginPage />} />
      <Route path="backoffice" element={<BackofficeShell />}>
        <Route index element={<Navigate to="/backoffice/login" replace />} />
        <Route path="envios" element={<BoHistoryPage />} />
        <Route path="envios/:id" element={<BoShipmentDetailPage />} />
        <Route path="*" element={<Navigate to="/backoffice/envios" replace />} />
      </Route>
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
