/**
 * Catálogo de simulaciones del panel de la maqueta.
 *
 * NO forma parte del producto. Cada control simula la respuesta de un servicio
 * externo (ARCA, Zonos, Mercado Pago) o un dato de la cuenta, para recorrer las
 * ramas del flujo sin backend.
 *
 * Fuente: panel de control del HTML de la PM (v2, 26/11) — fuente 3 del orden
 * de verdad. Se adapta: se quita
 * lo que está fuera de alcance (masivo) y cada control declara en qué pantallas
 * tiene efecto, para que el panel muestre primero lo que sirve donde estás.
 *
 * `ready: false` = la pantalla que lo usa todavía no está en el prototipo; el
 * control se ve pero queda deshabilitado con esa aclaración.
 */

import type { FlowStepId } from '../flow/flowProgress'

export type SimulationControlType = 'select' | 'toggle'

export interface SimulationOption {
  readonly value: string
  readonly label: string
}

export interface SimulationControl {
  readonly id: string
  readonly type: SimulationControlType
  readonly label: string
  /** Para `select`. */
  readonly options?: readonly SimulationOption[]
  readonly defaultValue: string | boolean
  /** Rutas donde el control tiene efecto (prefijo de `pathname`). */
  readonly routes: readonly string[]
  /**
   * Pantallas (pasos del flujo) donde el control tiene efecto. Varias pantallas
   * comparten ruta (Gestionar): con esto «En esta pantalla» muestra sólo los
   * errores y estados de la pantalla visible. Sin `steps`, alcanza con la ruta.
   */
  readonly steps?: readonly FlowStepId[]
  /** «Para probar: …». Explica dónde se ve el efecto. */
  readonly howToTest: string
  readonly ready: boolean
}

export interface SimulationGroup {
  readonly id: string
  readonly title: string
  readonly controls: readonly SimulationControl[]
}

/** Grupo del tipo de cuenta: el panel lo muestra aparte, arriba de «Recorrer el flujo». */
export const ACCOUNT_GROUP_ID = 'tipo-cuenta'

export const SIMULATION_GROUPS: readonly SimulationGroup[] = [
  {
    id: 'cuenta',
    title: 'Cuenta',
    controls: [
      {
        id: 'perfil',
        type: 'select',
        label: 'Perfil del usuario',
        options: [
          { value: 'individuo', label: 'Individuo' },
          { value: 'pyme', label: 'Pyme' },
          { value: 'sucursal', label: 'Sucursal' },
          { value: 'franquicia', label: 'Franquicia' },
        ],
        defaultValue: 'individuo',
        routes: ['/'],
        howToTest: 'Cambia qué opciones de alta ve el usuario.',
        ready: false,
      },
      {
        id: 'renaper',
        type: 'toggle',
        label: 'Usuario validado ante RENAPER',
        defaultValue: true,
        routes: ['/'],
        howToTest: 'Sin validar, Internacional pide validar la identidad antes de seguir.',
        ready: false,
      },
    ],
  },
  {
    // Se muestra arriba de «Recorrer el flujo» (no en «En esta pantalla») y solo en el alta.
    id: ACCOUNT_GROUP_ID,
    title: 'Tipo de cuenta',
    controls: [
      {
        id: 'tipoCuenta',
        type: 'select',
        label: 'Tipo de cuenta',
        options: [
          { value: 'consumidor', label: 'Consumidor final · DNI validado en RENAPER' },
          { value: 'empresa', label: 'Empresa · requiere CUIT' },
        ],
        defaultValue: 'empresa',
        routes: ['/internacional'],
        steps: ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO'],
        howToTest: 'Activá «Envío con fines comerciales» en el paso 1: consumidor final ve «Cuenta con CUIT requerida».',
        ready: true,
      },
      {
        id: 'arcaValidado',
        type: 'toggle',
        label: 'CUIT validado en ARCA',
        defaultValue: true,
        routes: ['/internacional'],
        steps: ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO'],
        howToTest: 'Apagado, al activar fines comerciales se ve «Inscripción en ARCA requerida».',
        ready: true,
      },
    ],
  },
  {
    // Hay destinos con Zonos y sin Zonos. La lista es dinámica en el producto.
    id: 'zonos-destino',
    title: 'Zonos · destino',
    controls: [
      {
        id: 'zonosDestino',
        type: 'select',
        label: 'El destino va con Zonos',
        options: [
          { value: 'pais', label: 'Según el país (ejemplo: España con Zonos; Uruguay, Andorra, Brasil y Chile sin Zonos)' },
          { value: 'con', label: 'Siempre con Zonos' },
          { value: 'sin', label: 'Siempre sin Zonos' },
        ],
        defaultValue: 'pais',
        routes: ['/internacional'],
        steps: ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO'],
        howToTest: 'Sin fines comerciales y con Zonos, el paso 1 no pide artículos: solo confirmar que el contenido se declara en Zonos. El envío que se crea guarda si va con Zonos: así sigue en Mis envíos y en Gestionar (sin Zonos, Gestionar no tiene paso Tributos). Las filas de ejemplo de Mis envíos ya traen casos con y sin Zonos.',
        ready: true,
      },
    ],
  },
  {
    // 22/12/2026 (Figma 17323:68719): peso y medidas según el servicio más grande que admite el país.
    id: 'servicios-destino',
    title: 'Servicios postales · destino',
    controls: [
      {
        id: 'serviciosDestino',
        type: 'select',
        label: 'Servicios que admite el país',
        options: [
          { value: 'todos', label: 'EMS Paquetería y Pequeño Paquete (hasta 20 kg)' },
          { value: 'solo-pequeno', label: 'Solo Pequeño Paquete (hasta 2 kg)' },
        ],
        defaultValue: 'todos',
        routes: ['/internacional'],
        steps: ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO'],
        howToTest:
          'Sin fines comerciales, con Regalo o Ayuda familiar. Con «Solo Pequeño Paquete», Declaración y Paquete validan hasta 2 kg, suma de lados hasta 90 cm y lado más largo hasta 60 cm (probá 62 × 20 × 15). Para ver el límite en Declaración, elegí un destino sin Zonos, como Uruguay.',
        ready: true,
      },
    ],
  },
  {
    // Figma 17698:70673 y 17698:71205.
    id: 'destino-guardar',
    title: 'Destino · teléfono y código postal',
    controls: [
      {
        id: 'destinoValidacion',
        type: 'select',
        label: 'Al tocar «Guardar»',
        options: [
          { value: 'ok', label: 'Datos válidos' },
          { value: 'telefono', label: 'El teléfono no corresponde al código de país' },
          { value: 'codigo-postal', label: 'El código postal no corresponde a la ciudad' },
          { value: 'ambos', label: 'Los dos' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional'],
        steps: ['DESTINO'],
        howToTest:
          'Con Destino completo, tocá «Guardar»: se rechaza el dato cargado. Al cambiarlo se quita el error, y al tocar «Guardar» otra vez el envío se guarda.',
        ready: true,
      },
    ],
  },
  {
    // Figma 17307:60780.
    id: 'arca-posicion',
    title: 'ARCA · posición arancelaria',
    controls: [
      {
        id: 'arcaPosicion',
        type: 'select',
        label: 'Respuesta de ARCA',
        options: [
          { value: 'ok', label: 'Posición aceptada' },
          { value: 'rechazada', label: 'Posición no permitida' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional'],
        steps: ['DECLARACION'],
        howToTest:
          'Con fines comerciales: abrí «Agregar artículo» y elegí una posición. La primera que elijas se rechaza y no se puede pasar al paso 2; con otra, pasa. La declaración de terceros organismos se ve sin este control, con yerba mate.',
        ready: true,
      },
    ],
  },
  {
    id: 'zonos-articulos',
    title: 'Zonos · artículos',
    controls: [
      {
        id: 'zonosArticulos',
        type: 'select',
        label: 'Contenido declarado',
        options: [
          { value: 'ok', label: 'Contenido permitido para el destino' },
          { value: 'block', label: 'Contenido no permitido para el destino' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional'],
        steps: ['DECLARACION'],
        howToTest: 'Con fines comerciales y destino con Zonos, agregá un artículo en el paso 1. El bloqueo de Zonos aparece solo en ese caso. Los avisos de Zonos (requisitos, información, costos) ya no se muestran: decisión definitiva del 21/12/2026.',
        ready: true,
      },
    ],
  },
  {
    id: 'vuce',
    title: 'VUCE · posición arancelaria',
    controls: [
      {
        id: 'vuceRespuesta',
        type: 'select',
        label: 'Respuesta de VUCE',
        options: [
          { value: 'ok', label: 'Devuelve sugerencias' },
          { value: 'sin-resultados', label: 'Sin resultados (02c)' },
          { value: 'error', label: 'Error de VUCE, con Reintentar y carga a mano (02d, 02e)' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional'],
        steps: ['DECLARACION'],
        howToTest:
          'Con fines comerciales: «Agregar artículo» y escribí 3 letras o más en la descripción. Con error, «Ingresar la posición a mano» pide el código con formato 0000.00.00.000A.',
        ready: true,
      },
    ],
  },
  {
    id: 'zonos-id',
    title: 'Zonos · ID de declaración',
    controls: [
      {
        id: 'zonosConsulta',
        type: 'select',
        label: 'Consulta del ID al guardarlo',
        options: [
          { value: 'ok', label: 'ID vigente' },
          { value: 'invalid', label: 'ID incorrecto (16027:77210)' },
          { value: 'expired', label: 'ID caducado, más de 5 días (16135:38698)' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['TRIBUTOS'],
        howToTest: 'Gestionar › Tributos: ingresá un ID y tocá «Siguiente».',
        ready: true,
      },
      {
        // Pedido 03/12/2026: ejemplo con scroll de «Datos para declarar» (Figma 16418:41340).
        id: 'zonosListadoGrande',
        type: 'toggle',
        label: 'Agregar listado grande de artículos',
        defaultValue: false,
        routes: ['/internacional/envios/'],
        steps: ['TRIBUTOS'],
        howToTest: 'Gestionar › Tributos con fines comerciales: la tabla «Datos para declarar en Zonos» muestra 5 filas y el resto con scroll. Sin fines comerciales con Zonos no hay tabla: el contenido se declara en Zonos.',
        ready: true,
      },
      {
        id: 'zonosVigencia',
        type: 'select',
        label: 'ID registrado, antes de pagar',
        options: [
          { value: 'ok', label: 'Sigue vigente' },
          { value: 'expired', label: 'Venció: hay que renovarlo' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO'],
        howToTest: 'Envío con Zonos sin pagar: Pago ofrece «Renovar ID declaración». La factura validada se mantiene.',
        ready: true,
      },
      {
        id: 'zonosAsociacion',
        type: 'select',
        label: 'Asociación del N° de seguimiento',
        options: [
          { value: 'ok', label: 'ID asociado al seguimiento' },
          { value: 'invalid', label: 'ID de declaración inválido' },
          { value: 'expired', label: 'ID de declaración vencido' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO'],
        howToTest: 'Pagá un envío; si Zonos rechaza el ID, se ve el pago hecho con el ID vencido (16027:76943).',
        ready: true,
      },
    ],
  },
  {
    id: 'pago',
    title: 'Pago · Mercado Pago',
    controls: [
      {
        id: 'pagoResultado',
        type: 'select',
        label: 'Resultado del pago',
        options: [
          { value: 'ok', label: 'Pago acreditado' },
          { value: 'rejected', label: 'Pago rechazado' },
          { value: 'pending', label: 'Pago pendiente' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO'],
        howToTest: 'Figma solo define el pago acreditado; rechazo y pendiente no tienen pantalla.',
        ready: false,
      },
    ],
  },
  {
    id: 'factura-e',
    title: 'Factura E · ARCA',
    controls: [
      {
        id: 'facturaE',
        type: 'select',
        label: 'Al tocar «Validar en ARCA»',
        options: [
          { value: 'ok', label: 'Factura válida' },
          { value: 'inexistente', label: 'Factura inexistente' },
          { value: 'usada', label: 'Ya asociada a otro envío' },
          { value: 'cuit', label: 'Emitida por otro CUIT' },
          { value: 'monto', label: 'El monto no coincide con lo declarado' },
          { value: 'sin-respuesta', label: 'ARCA no responde' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO'],
        howToTest: 'Gestionar un envío con fines comerciales › Pago › «Validar en ARCA».',
        ready: true,
      },
      {
        id: 'facturaRevalidacion',
        type: 'select',
        label: 'Al tocar «Pagar»',
        options: [
          { value: 'ok', label: 'Sigue válida: va a Mercado Pago' },
          { value: 'inexistente', label: 'Factura inexistente' },
          { value: 'usada', label: 'Ya asociada a otro envío' },
          { value: 'cuit', label: 'Emitida por otro CUIT' },
          { value: 'monto', label: 'El monto no coincide con lo declarado' },
          { value: 'sin-respuesta', label: 'ARCA no responde' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO'],
        howToTest: 'Con fines comerciales: «Pagar» vuelve a validar la factura; el botón dice «Validando…». Si falla, no se cobra: la tarjeta de la factura muestra el error con el número cargado.',
        ready: true,
      },
      {
        id: 'facturaAsociacion',
        type: 'select',
        label: 'Con el pago aprobado',
        options: [
          { value: 'ok', label: 'La factura se asocia al envío' },
          { value: 'error', label: 'No se pudo asociar (con Reintentar)' },
          { value: 'rechazada', label: 'ARCA la rechaza: pide otra factura' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO', 'EXITO'],
        howToTest:
          'Con fines comerciales, pagá el envío. Con «No se pudo asociar», volvé a «La factura se asocia» y tocá «Reintentar». Con «ARCA la rechaza», ingresá un número distinto y tocá «Finalizar».',
        ready: true,
      },
    ],
  },
  {
    id: 'rotulos',
    title: 'Rótulos del envío',
    controls: [
      {
        id: 'rotulos',
        type: 'select',
        label: 'Al crear cada rótulo',
        options: [
          { value: 'ok', label: 'Los dos se crean' },
          { value: 'correo', label: 'Falla el Rótulo 1' },
          { value: 'aduana', label: 'Falla el Rótulo 2' },
          { value: 'ambos', label: 'Fallan los dos' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios'],
        steps: ['MIS_ENVIOS', 'EXITO'],
        howToTest: 'En «Pendiente de rótulos», tocá «Crear rótulos» y después «Ver». Si falla, «Reintentar» lo crea.',
        ready: true,
      },
    ],
  },
  {
    id: 'finalizar',
    title: 'Confirmación final del envío',
    controls: [
      {
        id: 'finalizar',
        type: 'select',
        label: 'Al finalizar Gestionar',
        options: [
          { value: 'ok', label: 'Envío confirmado (éxito, 15960:352598)' },
          { value: 'error', label: 'Hubo un problema (error con Reintentar, 16260:39931)' },
        ],
        defaultValue: 'ok',
        routes: ['/internacional/envios/'],
        steps: ['PAGO', 'EXITO'],
        howToTest:
          '«Siguiente» en el pago hecho. En el error, volvé a «Envío confirmado» y tocá «Reintentar».',
        ready: true,
      },
      {
        // Pantallas de espera de Gestionar.
        id: 'esperas',
        type: 'select',
        label: 'Validación de la factura y N° de seguimiento',
        options: [
          { value: 'rapida', label: 'Responden enseguida' },
          { value: 'lenta', label: 'Tardan más de lo normal' },
        ],
        defaultValue: 'rapida',
        routes: ['/internacional/envios/'],
        steps: ['PAGO', 'EXITO'],
        howToTest:
          'Al validar la factura, el botón dice «Validando…»; al pagar, «Procesando tu pago», y al finalizar, «Obteniendo datos del envío». Con «Tardan más de lo normal», la espera ofrece «Ir a Mis envíos». La fila queda en ese estado. Sin pagar, la tarjeta avisa que ARCA no respondió y conserva el número.',
        ready: true,
      },
    ],
  },
]

export type SimulationValues = Readonly<Record<string, string | boolean>>

export const DEFAULT_SIMULATION: SimulationValues = Object.fromEntries(
  SIMULATION_GROUPS.flatMap((group) => group.controls.map((control) => [control.id, control.defaultValue])),
)

/**
 * ¿El control tiene efecto en esta pantalla? Ruta con «/» final = prefijo; sin «/» final = exacta.
 * Si el control declara `steps` y se conoce el paso visible, además tiene que coincidir el paso.
 */
export function controlAppliesTo(control: SimulationControl, pathname: string, step: FlowStepId | null = null): boolean {
  const onRoute = control.routes.some((route) =>
    route.endsWith('/') && route !== '/' ? pathname.startsWith(route) : pathname === route,
  )
  if (!onRoute) return false
  return control.steps === undefined || step === null || control.steps.includes(step)
}
