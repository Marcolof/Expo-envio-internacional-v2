import { useParams, useSearchParams } from 'react-router-dom'
import correoLogo from '@/assets/img/CorreoArgentino-MiCorreo.png'
import { COUNTRIES } from '@/shared/lib/countries'
import { cn } from '@/shared/lib/cn'
import { iso3 } from '@/shared/lib/iso3'
import { formatUsd } from '@/shared/lib/formatCurrency'
import { shipmentDetails, useInternationalShipments } from '../store/internationalShipments'
import { CustomsDeclaration } from '../components/label/CustomsDeclaration'
import type { ShipmentArticle } from '../store/internationalShipments'
import { DESTINATIONS } from '../mocks/destinations.mocks'
import { PHONE_COUNTRY_CODES } from '../mocks/shipments.mocks'
import styles from './LabelPreviewPage.module.css'

/**
 * Rótulos en pestaña nueva — réplica del visor PDF del navegador con el rótulo
 * internacional (Figma 16194:37407 / 16194:37451) o, con `?documento=aduana`, la declaración de aduana.
 * Maqueta: los controles del visor no hacen nada; códigos de barras y QR son
 * dibujos generados a partir del número, no códigos legibles.
 */

/** Contenido de ejemplo cuando el envío no tiene artículos cargados en Correo, acorde a su peso. */
const exampleArticles = (weightKg: number): readonly ShipmentArticle[] => [
  { name: 'Manta de lana', code: '63.01', quantity: 2, unitPriceUsd: 150, unitWeightKg: weightKg * 0.3, origin: 'AR' },
  { name: 'Libros', code: '49.01', quantity: 5, unitPriceUsd: 30, unitWeightKg: weightKg * 0.06, origin: 'AR' },
]

/** Pseudoaleatorio estable a partir de un texto (para barras y QR de maqueta). */
function seeded(text: string) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

function Barcode({ value, width, height }: { readonly value: string; readonly width: number; readonly height: number }) {
  const rand = seeded(value)
  const bars: { x: number; w: number }[] = []
  let x = 0
  while (x < width) {
    const w = 1 + Math.floor(rand() * 3)
    if (bars.length % 2 === 0) bars.push({ x, w })
    else bars.push({ x: -1, w })
    x += w
  }
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {bars.filter((b) => b.x >= 0 && b.x + b.w <= width).map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={height} fill="#000" />
      ))}
    </svg>
  )
}

function QrCode({ value, size }: { readonly value: string; readonly size: number }) {
  const n = 25
  const cell = size / n
  const rand = seeded(value)
  const finder = (r: number, c: number) => {
    const inBox = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7
    const ring = (r0: number, c0: number) => {
      const rr = r - r0
      const cc = c - c0
      return rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4)
    }
    if (inBox(0, 0)) return { inside: true, on: ring(0, 0) }
    if (inBox(0, n - 7)) return { inside: true, on: ring(0, n - 7) }
    if (inBox(n - 7, 0)) return { inside: true, on: ring(n - 7, 0) }
    return { inside: false, on: false }
  }
  const cells: { r: number; c: number }[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const f = finder(r, c)
      const near = r < 8 && (c < 8 || c > n - 9) ? true : r > n - 9 && c < 8
      if (f.inside ? f.on : !near && rand() > 0.52) cells.push({ r, c })
    }
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {cells.map(({ r, c }) => (
        <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell + 0.2} height={cell + 0.2} fill="#000" />
      ))}
    </svg>
  )
}

/** Íconos del visor (solo dibujo). */
const ToolbarIcon = ({ d }: { readonly d: string }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

export function LabelPreviewPage() {
  const { id } = useParams()
  const customs = useSearchParams()[0].get('documento') === 'aduana'
  const row = useInternationalShipments().find((item) => item.id === id)

  if (row === undefined) {
    return (
      <main className={styles.viewer}>
        <p className={styles.notFound}>No encontramos el envío.</p>
      </main>
    )
  }

  const details = shipmentDetails(row)
  const [countryName = '', city = ''] = row.destination.split(' - ')
  const iso = COUNTRIES.find((c) => c.label === countryName)?.value ?? '—'
  // 01/12/2026: la caja del país usa el ISO alfa-3 (USA, URY); si no está, las 3 primeras letras.
  const abbr =
    iso3(iso) ??
    countryName
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .slice(0, 3)
      .toUpperCase()
  const tracking = row.tracking ?? 'RR000000000AR'
  const dial = PHONE_COUNTRY_CODES.find((option) => option.isoCode === iso)?.dialCode
  const service = details.service.toUpperCase().startsWith('EMS') ? 'EMS' : (details.service.split(' ')[0] ?? '').toUpperCase()
  const articles = details.articles.length === 0 ? exampleArticles(details.weightKg) : details.articles
  const units = articles.reduce((sum, a) => sum + a.quantity, 0)
  const declaredKg = articles.reduce((sum, a) => sum + a.quantity * a.unitWeightKg, 0)
  const first = articles[0]
  /** La fila no guarda la dirección: es la de ejemplo de cada destino, la misma de «Ver detalle». */
  const contact = DESTINATIONS[row.destination]
  const recipientAddress = {
    company: row.commercial && iso === 'US' ? 'Houston Imports LLC' : null,
    street: contact?.address ?? 'Calle Principal 123',
    zip: contact?.postalCode ?? '10000',
    region: contact === undefined || contact.region === '-' ? city : contact.region,
    phone: contact?.phone ?? `${dial !== undefined ? `${dial} ` : ''}12345678`,
  }

  return (
    <main className={styles.viewer} aria-label="Visor de PDF (maqueta)">
      {/* Barra del visor (Figma 15972:37027) — no interactiva */}
      <header className={styles.toolbar}>
        <span className={styles.toolbarStart}>
          <ToolbarIcon d="M4 6h16M4 12h16M4 18h16" />
          <span className={styles.fileName}>../storage/app/pdfs/merge_1510045.pdf</span>
        </span>
        <span className={styles.toolbarCenter}>
          <span className={styles.pageBox}>1</span>
          <span>/&nbsp;&nbsp;1</span>
          <span className={styles.sep} />
          <span>−</span>
          <span className={styles.zoomBox}>100%</span>
          <span>+</span>
          <span className={styles.sep} />
          <ToolbarIcon d="M7 3h10v18H7z" />
          <ToolbarIcon d="M4 4h16v16H4z" />
          <span className={styles.sep} />
          <span className={styles.textIcon}>Tт</span>
          <ToolbarIcon d="M4 4h16v16H4z" />
          <span className={styles.sep} />
          <span className={styles.muted}>↶</span>
          <span className={styles.muted}>↷</span>
          <span className={styles.sep} />
          <ToolbarIcon d="M4 6h16M4 12h10M4 18h7" />
          <span>Summarize</span>
        </span>
        <span className={styles.toolbarEnd}>
          <ToolbarIcon d="M12 2l9 5v10l-9 5-9-5V7z" />
          <ToolbarIcon d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16" />
          <ToolbarIcon d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
          <ToolbarIcon d="M12 5v.01M12 12v.01M12 19v.01" />
        </span>
      </header>

      <div className={styles.body}>
        <aside className={styles.sidebar} aria-hidden="true">
          <span className={styles.thumb}>
            <span className={styles.thumbLabel} />
          </span>
          <span className={styles.thumbNumber}>1</span>
        </aside>

        <section className={styles.canvas}>
          <div className={cn(styles.page, customs && styles.pageForm)}>
            {customs ? (
              <CustomsDeclaration
                tracking={tracking}
                date={row.date}
                sender={{ name: details.sender, lines: ['Cuenaga 456787', 'CP: 1650 · San Martín', 'Buenos Aires · Argentina'] }}
                recipient={{
                  name: row.recipient,
                  lines: [
                    recipientAddress.street,
                    `CP: ${recipientAddress.zip} · ${city}`,
                    `${recipientAddress.region} · ${countryName}`,
                    `Tel. ${recipientAddress.phone}`,
                  ],
                }}
                articles={articles}
                category={row.category}
                weightKg={details.weightKg}
                barcode={<Barcode value={tracking} width={150} height={26} />}
              />
            ) : (
            /* Rótulo internacional (Figma 16194:37451) */
            <article className={styles.label} aria-label="Rótulo del envío">
              <div className={styles.head}>
                <span className={styles.logo}>
                  <img src={correoLogo} alt="Correo Argentino" />
                </span>
                <strong className={styles.service}>{service}</strong>
                <em className={styles.modality}>INTERNACIONAL</em>
              </div>

              <div className={styles.codes}>
                <QrCode value={tracking} size={77} />
                <div className={styles.codesMiddle}>
                  <span className={styles.t75}>F.PAGADO 0001848463</span>
                  <span className={styles.t48}>VENDEDOR 0001848463</span>
                  <Barcode value={`C${tracking}`} width={77} height={22} />
                  <span className={styles.t75}>CLIENTE 88888888</span>
                  <strong className={styles.t89}>PBA-DP4D</strong>
                </div>
                <div className={styles.countryBox}>
                  <span className={styles.iso}>{iso}</span>
                  <span className={styles.t48}>PAÍS DESTINO</span>
                  <strong className={styles.abbr}>{abbr}</strong>
                </div>
              </div>

              <div className={styles.block}>
                <strong className={styles.t82}>REMITENTE</strong>
                <span className={styles.t82}>{details.sender}</span>
                {/* Caso de ejemplo (01/12): domicilio del remitente. */}
                <span className={styles.t82}>Cuenaga 456787</span>
                <span className={styles.t82}>
                  <strong>CP: 1650</strong>
                </span>
                <span className={styles.t82}>San Martín</span>
                <span className={styles.t82}>BUENOS AIRES - ARGENTINA</span>
              </div>

              <div className={styles.section}>
                <Barcode value={`TN${tracking}`} width={210} height={23} />
                <strong className={styles.t96}>TN 00018484637GI4AAG0CC001</strong>
              </div>

              <div className={styles.section}>
                <strong className={styles.t102}>DESTINATARIO</strong>
                <span className={styles.t102}>{row.recipient}</span>
                {recipientAddress.company !== null && <span className={styles.t102}>{recipientAddress.company}</span>}
                <span className={styles.t102}>{recipientAddress.street}</span>
                <strong className={styles.t123}>CP: {recipientAddress.zip}</strong>
                <span className={styles.t102}>{`${city} - ${recipientAddress.region}`.toUpperCase()}</span>
                <strong className={styles.t123}>{countryName.toUpperCase()}</strong>
                <span className={styles.t102}>Tel. {recipientAddress.phone}</span>
                <span className={styles.t102}>ID fiscal 12345678900123123</span>
              </div>

              <div className={styles.sectionRow}>
                <span className={styles.tracking}>
                  <Barcode value={tracking} width={130} height={23} />
                  <strong className={styles.t89}>T&amp;T {tracking}</strong>
                </span>
                <span className={styles.weight}>
                  <strong>{details.weightKg.toFixed(3)}kg.</strong>
                  <strong>{details.measures.replace(/\s|cm/g, '').replace(/×/g, 'x')}cm</strong>
                </span>
              </div>

              <div className={styles.section}>
                <strong className={styles.t82}>CONTENIDO · {row.category.toUpperCase()}</strong>
                <span className={styles.t82}>
                  {articles.length <= 3
                    ? articles.map((a) => `${a.name} x${a.quantity}`).join(' · ')
                    : `${articles.length} artículos · ${units} u.`}
                </span>
                {first !== undefined && (
                  <span className={styles.t82}>
                    Valor declarado {formatUsd(articles.reduce((s, a) => s + a.quantity * a.unitPriceUsd, 0))} ·
                    Peso declarado {declaredKg.toLocaleString('es-AR', { maximumFractionDigits: 1 })} kg
                  </span>
                )}
              </div>
            </article>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
