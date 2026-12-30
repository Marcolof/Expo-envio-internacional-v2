import type { ReactNode } from 'react'
import { countryName } from '@/shared/lib/worldCountries'
import { formatUsd } from '@/shared/lib/formatCurrency'
import type { ShipmentArticle } from '../../store/internationalShipments'
import styles from './CustomsDeclaration.module.css'

export interface CustomsParty {
  readonly name: string
  readonly lines: readonly string[]
}

export interface CustomsDeclarationProps {
  readonly tracking: string
  readonly date: string
  readonly sender: CustomsParty
  readonly recipient: CustomsParty
  readonly articles: readonly ShipmentArticle[]
  readonly category: string
  readonly weightKg: number
  readonly barcode: ReactNode
}

const CATEGORIES = ['Regalo', 'Documentos', 'Muestra comercial', 'Venta de mercadería', 'Devolución', 'Otro']

const kg = (value: number) => value.toLocaleString('es-AR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

function Party({ title, party }: { readonly title: string; readonly party: CustomsParty }) {
  return (
    <section className={styles.party}>
      <strong>{title}</strong>
      <span>{party.name}</span>
      {party.lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </section>
  )
}

/** Formulario de declaración de aduana que acompaña al paquete, con los datos del envío. */
export function CustomsDeclaration({ tracking, date, sender, recipient, articles, category, weightKg, barcode }: CustomsDeclarationProps) {
  const total = articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0)
  const checked = CATEGORIES.includes(category) ? category : 'Otro'
  return (
    <article className={styles.form} aria-label="Declaración de Aduana">
      <header className={styles.head}>
        <span className={styles.operator}>
          <strong>Correo Argentino</strong>
          <span>Operador designado</span>
        </span>
        <span className={styles.heading}>
          <strong>DECLARACIÓN DE ADUANA</strong>
          <span>CN 23</span>
        </span>
        <span className={styles.code}>
          {barcode}
          <strong>{tracking}</strong>
        </span>
      </header>

      <div className={styles.parties}>
        <Party title="REMITENTE" party={sender} />
        <Party title="DESTINATARIO" party={recipient} />
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Descripción del contenido</th>
            <th>Cantidad</th>
            <th>Peso neto (kg)</th>
            <th>Valor</th>
            <th>N° tarifario SA</th>
            <th>País de origen</th>
          </tr>
        </thead>
        <tbody>
          {articles.map((a) => (
            <tr key={a.name}>
              <td>{a.name}</td>
              <td>{a.quantity}</td>
              <td>{kg(a.quantity * a.unitWeightKg)}</td>
              <td>{formatUsd(a.quantity * a.unitPriceUsd)}</td>
              <td>{a.code === '' ? '—' : a.code}</td>
              <td>{a.origin === undefined ? '—' : countryName(a.origin)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{articles.reduce((sum, a) => sum + a.quantity, 0)}</td>
            <td>{kg(articles.reduce((sum, a) => sum + a.quantity * a.unitWeightKg, 0))}</td>
            <td>{formatUsd(total)}</td>
            <td colSpan={2}>Peso bruto total: {kg(weightKg)} kg</td>
          </tr>
        </tfoot>
      </table>

      <section className={styles.categories}>
        <strong>Categoría del envío</strong>
        <ul>
          {CATEGORIES.map((name) => (
            <li key={name}>
              <span className={styles.box} aria-hidden="true">
                {name === checked ? '×' : ''}
              </span>
              {name === 'Otro' && checked === 'Otro' ? `Otro: ${category}` : name}
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.foot}>
        <p>
          Certifico que los datos de esta declaración son exactos y que el envío no contiene objetos peligrosos ni prohibidos por la
          legislación o por la reglamentación postal o aduanera.
        </p>
        <span className={styles.sign}>
          <span>Fecha: {date}</span>
          <span>Firma del remitente</span>
        </span>
      </footer>
    </article>
  )
}
