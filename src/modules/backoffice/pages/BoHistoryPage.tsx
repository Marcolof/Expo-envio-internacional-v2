import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAutofillRequests } from '@/demo/flow/flowProgress'
import { cn } from '@/shared/lib/cn'
import {
  BO_DEMO_CUIT,
  BO_DEMO_RANGE,
  formatArs,
  formatUsd,
  searchByCuit,
  searchByDate,
  splitDateTime,
  useBoShipments,
} from '../data/boShipments'
import type { BoShipment } from '../data/boShipments'
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InboxIcon,
  SearchIcon,
} from '../components/icons'
import styles from './BoHistoryPage.module.css'

type SearchTab = 'cuit' | 'fecha'

/**
 * Columnas de «Tabla envíos BO» (Figma `2019:12458`, 03/12/2026). Los montos van
 * alineados a la derecha y «Total» queda fijo a la derecha mientras el resto scrollea.
 */
const COLUMNS: readonly { readonly label: string; readonly amount?: boolean }[] = [
  { label: 'Remitente' },
  { label: 'N.° cliente SAP' },
  { label: 'Tracking' },
  { label: 'DJEN' },
  { label: 'LMAN' },
  { label: 'Registrado' },
  { label: 'Servicio' },
  { label: 'N.° factura SAP' },
  { label: 'Fecha factura' },
  { label: 'Servicio postal', amount: true },
  { label: 'Tasa de gestión', amount: true },
  { label: 'Derecho de exportación', amount: true },
  { label: 'Costo de no representación', amount: true },
  { label: 'Cotización USD (BCRA)', amount: true },
  { label: 'IVA 21%', amount: true },
]

/**
 * Histórico de envíos (BO-INT-EXPO-107, Figma `577:11979`, `577:11921`, `577:12022`).
 * La búsqueda vive en la URL (`?tab=cuit&q=…` o `?tab=fecha&desde=…&hasta=…`)
 * para que «Volver» desde el detalle la conserve y el panel pueda abrir cada estado.
 */
export function BoHistoryPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const tab: SearchTab = params.get('tab') === 'fecha' ? 'fecha' : 'cuit'
  const query = params.get('q') ?? ''
  // Sin parámetro, el rango arranca con el de ejemplo; vacío (`desde=`) es un campo borrado.
  const from = params.get('desde') ?? BO_DEMO_RANGE.from
  const to = params.get('hasta') ?? BO_DEMO_RANGE.to
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())

  /** `null` saca el parámetro de la URL. */
  const update = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params)
    Object.entries(next).forEach(([key, value]) => (value === null ? merged.delete(key) : merged.set(key, value)))
    setParams(merged, { replace: true })
  }

  /** Switch «Completar con datos de ejemplo» del panel: completa o vacía la búsqueda visible. */
  useAutofillRequests(
    () =>
      update(tab === 'cuit' ? { q: BO_DEMO_CUIT } : { desde: BO_DEMO_RANGE.from, hasta: BO_DEMO_RANGE.to }),
    () => update(tab === 'cuit' ? { q: null } : { desde: '', hasta: '' }),
  )

  const all = useBoShipments()
  const rows = useMemo(
    () => (tab === 'cuit' ? searchByCuit(all, query) : searchByDate(all, from, to)),
    [all, tab, query, from, to],
  )
  const searched = tab === 'cuit' ? query.trim() !== '' : from !== '' && to !== ''
  const invalidRange = tab === 'fecha' && from !== '' && to !== '' && to < from

  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.id)))
  const toggleOne = (tracking: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(tracking)) next.delete(tracking)
      else next.add(tracking)
      return next
    })

  const open = (row: BoShipment) =>
    navigate(`/backoffice/envios/${row.id}`, { state: { from: location.pathname + location.search } })

  return (
    <div className={styles.page}>
      <div className={styles.titleBlock}>
        <h1 className={styles.title}>Histórico de envíos</h1>
        <p className={styles.subtitle}>Consultá los envíos de exportación de un remitente.</p>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Tipo de búsqueda">
        {(
          [
            { id: 'cuit', label: 'Búsqueda por CUIT/CUIL' },
            { id: 'fecha', label: 'Búsqueda por rango de fecha' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={cn(styles.tab, tab === item.id && styles.tabActive)}
            onClick={() =>
              update(
                item.id === 'fecha'
                  ? { tab: 'fecha', desde: from, hasta: to, q: null }
                  : { tab: null, desde: null, hasta: null },
              )
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'cuit' ? (
        <div className={styles.searchRow}>
          <label className={styles.search}>
            <SearchIcon />
            <input
              className={styles.searchInput}
              value={query}
              placeholder="Buscar por CUIT/CUIL"
              inputMode="numeric"
              aria-label="Buscar por CUIT/CUIL"
              onChange={(event) => update({ q: event.currentTarget.value })}
            />
          </label>
          <button type="button" className={styles.clear} onClick={() => update({ q: null })}>
            Limpiar
          </button>
        </div>
      ) : (
        <div className={styles.dateRow}>
          {(
            [
              { key: 'desde', label: 'Desde', value: from },
              { key: 'hasta', label: 'Hasta', value: to },
            ] as const
          ).map((field) => (
            <label key={field.key} className={styles.dateField}>
              <span className={styles.legend}>{field.label}</span>
              <CalendarIcon />
              <input
                type="date"
                className={styles.dateInput}
                value={field.value}
                onChange={(event) => update({ [field.key]: event.currentTarget.value })}
              />
              <span className={styles.dateChevron}>
                <ChevronDownIcon />
              </span>
            </label>
          ))}
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.checkCell}>
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos"
                    checked={allSelected}
                    disabled={rows.length === 0}
                    onChange={toggleAll}
                  />
                </th>
                {COLUMNS.map((column) => (
                  <th key={column.label} className={cn(column.amount && styles.amount)}>
                    {column.label}
                  </th>
                ))}
                <th className={cn(styles.amount, styles.sticky)}>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const { date, time } = splitDateTime(row.registeredAt)
                return (
                  <tr key={row.id} className={styles.row} onClick={() => open(row)}>
                    <td className={styles.checkCell} onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${row.tracking}`}
                        checked={selected.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                      />
                    </td>
                    <td>
                      <span className={styles.strong}>{row.sender.name}</span>
                      <span className={styles.sub}>{row.sender.cuit}</span>
                    </td>
                    <td>{row.sender.sapClient}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.rowLink}
                        onClick={(event) => {
                          event.stopPropagation()
                          open(row)
                        }}
                      >
                        {row.tracking}
                      </button>
                    </td>
                    <td>{row.djen}</td>
                    <td>{row.lman}</td>
                    <td>
                      <span className={styles.dark}>{date}</span>
                      <span className={styles.sub}>{time}</span>
                    </td>
                    <td className={styles.service}>{row.service}</td>
                    <td>{row.sapInvoice}</td>
                    <td>{row.sapInvoiceDate}</td>
                    <td className={styles.amount}>{formatArs(row.costs.postal)}</td>
                    <td className={styles.amount}>{formatArs(row.costs.managementFee)}</td>
                    <td className={styles.amount}>{formatUsd(row.costs.exportDutyUsd)}</td>
                    <td className={styles.amount}>{formatArs(row.costs.noRepresentation)}</td>
                    <td className={styles.amount}>{formatArs(row.costs.usdRate)}</td>
                    <td className={styles.amount}>{formatArs(row.costs.vat)}</td>
                    <td className={cn(styles.amount, styles.sticky, styles.total)}>{formatArs(row.costs.total)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className={styles.empty}>
              <InboxIcon />
              <p>
                {invalidRange
                  ? 'La fecha «Hasta» es anterior a «Desde».'
                  : searched
                    ? tab === 'cuit'
                      ? 'No encontramos envíos para ese CUIT/CUIL.'
                      : 'No hay envíos registrados en esas fechas.'
                    : 'Realizá una búsqueda'}
              </p>
            </div>
          )}
        </div>

        <div className={styles.pager}>
          <span>
            {rows.length === 0
              ? 'Mostrando 0 de 0'
              : `Mostrando 1–${rows.length} de ${rows.length} • Página 1 de 1`}
          </span>
          <div className={styles.pagerRight}>
            <span>Filas por página:</span>
            <span className={styles.pageSize}>
              10 <ChevronDownIcon size={16} />
            </span>
            <button type="button" className={styles.pageButton} disabled aria-label="Página anterior">
              <ChevronLeftIcon />
            </button>
            <button type="button" className={styles.pageButton} disabled aria-label="Página siguiente">
              <ChevronRightIcon />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
