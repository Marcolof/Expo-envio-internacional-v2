# MiCorreo · Envío internacional — prototipo navegable

Prototipo de UX del flujo de **envío internacional** de MiCorreo: alta del envío,
**Mis envíos** y **Gestionar** (tributos en Zonos, pago con Mercado Pago, factura E
y rótulo).

> Es una maqueta: no hay backend, autenticación ni pagos reales. Zonos, ARCA,
> Mercado Pago y hCaptcha están simulados, y todos los montos, tarifas y datos
> son de ejemplo.

## Cómo levantarlo

Requiere Node.js 20.19 o superior.

```bash
npm install
```

```bash
npm run dev
```

Se abre en `http://localhost:4200`.

Otros comandos:

```bash
npm run typecheck
```

```bash
npm run build
```

## Panel de la maqueta

Hay un panel flotante (se abre al pasar el mouse) para recorrer el flujo
paso a paso, completar los formularios con datos de ejemplo y simular respuestas de
los servicios (ID de Zonos incorrecto o caducado, errores de factura E, falla al
confirmar, etc.). No forma parte del producto.

## Casos en Mis envíos

La lista trae un envío por estado, con y sin fines comerciales: pendiente de
declaración en Zonos, prepagado en Zonos, pendiente de pago (destino sin Zonos),
cotización vencida, pendiente de factura E, validando factura E (ARCA), obteniendo datos
del envío (generando T&T), lista para llevar a sucursal y caducado. Los destinos sin Zonos
muestran «No aplica» en Declaración Zonos (D-38).
Cada «Gestionar» abre el paso que corresponde a su estado.

## Deploy en Vercel

`vercel.json` ya está configurado: framework Vite, salida `dist` y una regla para que
todas las rutas sirvan `index.html` (la app usa rutas del lado del cliente, por ejemplo
`/internacional/envios/:id/gestionar` o `/rotulo/:id`). Al importar el repo en Vercel
no hace falta cambiar nada ni cargar variables de entorno.

## Stack

React 19 · TypeScript estricto · Vite 7 · React Router 7 · CSS Modules con design
tokens (`src/styles/tokens.css`).

```txt
src/
  app/       Raíz, router, providers y layout general
  core/      Sesión, permisos, feature flags y navegación
  modules/   Un dominio por carpeta (shipments = envíos)
  shared/    Componentes de UI y utilidades reutilizables
  demo/      Panel de la maqueta y simulaciones (no es producto)
  styles/    tokens.css y globals.css
  assets/    Fuentes, íconos e imágenes
```
