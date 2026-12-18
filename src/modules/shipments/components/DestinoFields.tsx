import circleMinusIcon from '@/assets/icons/circle-minus.svg'
import circlePlusIcon from '@/assets/icons/circle-plus.svg'
import type { FieldValidationState } from '@/shared/forms/useFormValidation'
import { Input } from '@/shared/ui/Input'
import { Select } from '@/shared/ui/Select'
import { destinationCities, destinationRegions } from '../data/destinationRegions'
import { CityCombobox } from './CityCombobox'
import styles from './DestinoFields.module.css'

/**
 * Ambiente QA (15/12/2026): la dirección va separada en Calle (40) y Altura (10) porque lo exige
 * el proveedor; además hasta 2 líneas opcionales (Línea 2 y Línea 3, 50 caracteres cada una).
 * Figma todavía tiene una sola línea (pendiente de actualizar en la fase 2).
 */
export const MAX_EXTRA_ADDRESS_LINES = 2
export const ADDRESS_LINE_MAX_LENGTH = 50
export const STREET_MAX_LENGTH = 40
export const STREET_NUMBER_MAX_LENGTH = 10

export interface DestinoFieldsProps {
  /** Ya no se usa: Figma 16077:36396 no tiene «N° de orden». */
  readonly orderNumber?: string
  readonly onOrderNumberChange?: (value: string) => void
  /** País elegido en Declaración: no editable acá (doc funcional §8.4). */
  readonly destinationCountryLabel: string
  /** Código ISO del país de destino: define las provincias y ciudades (D-57). */
  readonly destinationCountryCode: string
  /** «Otros»: la ciudad se escribe a mano (D-57). */
  readonly cityOther: boolean
  readonly onCityOtherChange: (other: boolean) => void
  readonly province: string
  readonly onProvinceChange: (value: string) => void
  readonly city: string
  readonly onCityChange: (value: string) => void
  readonly postalCode: string
  readonly onPostalCodeChange: (value: string) => void
  readonly street: string
  readonly onStreetChange: (value: string) => void
  readonly streetNumber: string
  readonly onStreetNumberChange: (value: string) => void
  /** Líneas opcionales (Línea 2 y Línea 3). */
  readonly addressLines: readonly string[]
  readonly onAddressLineChange: (index: number, value: string) => void
  readonly onAddAddressLine: () => void
  readonly onRemoveAddressLine: (index: number) => void
  /** Regla FV v0.2: texto de soporte y `onBlur` de los obligatorios. */
  readonly validation?: (
    id: 'destination-province' | 'destination-city' | 'destination-postal-code' | 'destination-street' | 'destination-street-number',
  ) => FieldValidationState
}

/**
 * Domicilio de destino (Figma 5589:10467). El título "Destino" y el N° de
 * orden van en la misma fila — ese input es un "pseudo input" (línea inferior
 * sin caja, sin label, sólo placeholder), igual al que ya existía en el
 * flujo nacional (`ShipmentForm.module.css` → `.orderNumber`).
 */
export function DestinoFields({
  destinationCountryLabel,
  destinationCountryCode,
  cityOther,
  onCityOtherChange,
  province,
  onProvinceChange,
  city,
  onCityChange,
  postalCode,
  onPostalCodeChange,
  street,
  onStreetChange,
  streetNumber,
  onStreetNumberChange,
  addressLines,
  onAddressLineChange,
  onAddAddressLine,
  onRemoveAddressLine,
  validation,
}: DestinoFieldsProps) {
  const canAddAddressLine = addressLines.length < MAX_EXTRA_ADDRESS_LINES
  const regions = destinationRegions(destinationCountryCode)
  const cities = destinationCities(destinationCountryCode, province)

  return (
    <div className={styles.fields}>
      {/* Figma 16077:36396: sin «N° de orden»; país como campo deshabilitado. */}
      <div className={styles.header}>
        <h4 className={styles.title}>Destino</h4>
      </div>

      <Input
        id="destination-country-readonly"
        label="País de destino"
        value={destinationCountryLabel}
        disabled
        readOnly
      />

      {/* D-57 (18/12/2026, brecha 5.11): como DEV. Provincia / estado es un select; Ciudad se
          habilita al elegirla y busca en las ciudades de esa provincia, con «Otros» para escribirla. */}
      <Select
        id="destination-province"
        label="Provincia / estado"
        options={regions.map((r) => ({ value: r.name, label: r.name }))}
        value={province === '' ? '-1' : province}
        {...validation?.('destination-province')}
        onChange={(event) => {
          onProvinceChange(event.currentTarget.value)
          // Al cambiar la provincia, Ciudad se vacía (como DEV).
          onCityChange('')
          onCityOtherChange(false)
        }}
      />

      <div className={styles.row}>
        <CityCombobox
          id="destination-city"
          cities={cities}
          disabled={province === ''}
          value={city}
          onChange={onCityChange}
          other={cityOther}
          onOtherChange={onCityOtherChange}
          {...validation?.('destination-city')}
        />
        <Input
          id="destination-postal-code"
          label="Código postal"
          value={postalCode}
          {...validation?.('destination-postal-code')}
          onChange={(event) => onPostalCodeChange(event.currentTarget.value)}
        />
      </div>

      <div className={styles.addressLines}>
        <h5 className={styles.addressTitle}>Dirección</h5>
        <p className={styles.addressDescription}>
          Ingresá la calle y la altura, y los datos adicionales que correspondan.
        </p>

        <div className={styles.streetRow}>
          <div className={styles.addressLineGroup}>
            <Input
              id="destination-street"
              label="Calle"
              maxLength={STREET_MAX_LENGTH}
              value={street}
              {...validation?.('destination-street')}
              onChange={(event) => onStreetChange(event.currentTarget.value)}
            />
            <span className={styles.charCounter}>
              Caracteres {street.length}/{STREET_MAX_LENGTH}
            </span>
          </div>
          <div className={styles.addressLineGroup}>
            <Input
              id="destination-street-number"
              label="Altura"
              // Texto libre (letras y números): hay países con numeración alfanumérica (p. ej. «12B», «S/N»).
              inputMode="text"
              maxLength={STREET_NUMBER_MAX_LENGTH}
              value={streetNumber}
              {...validation?.('destination-street-number')}
              onChange={(event) => onStreetNumberChange(event.currentTarget.value)}
            />
            <span className={styles.charCounter}>
              Caracteres {streetNumber.length}/{STREET_NUMBER_MAX_LENGTH}
            </span>
          </div>
        </div>

        {addressLines.map((line, index) => (
          <div key={index} className={styles.addressLineGroup}>
            <div className={styles.addressLineRow}>
              <Input
                id={`destination-address-${index + 2}`}
                label={`Línea ${index + 2} de dirección`}
                placeholder="Opcional"
                maxLength={ADDRESS_LINE_MAX_LENGTH}
                value={line}
                onChange={(event) => onAddressLineChange(index, event.currentTarget.value)}
                className={styles.addressLineInput}
              />
              <button
                type="button"
                className={styles.lineButton}
                onClick={() => onRemoveAddressLine(index)}
                aria-label={`Eliminar línea ${index + 2}`}
              >
                <img src={circleMinusIcon} alt="" className={styles.lineIcon} />
              </button>
            </div>
            <span className={styles.charCounter}>
              Caracteres {line.length}/{ADDRESS_LINE_MAX_LENGTH}
            </span>
          </div>
        ))}

        {canAddAddressLine && (
          <button type="button" className={styles.addLine} onClick={onAddAddressLine}>
            <img src={circlePlusIcon} alt="" className={styles.addLineIcon} />
            Agregar otra línea de dirección
          </button>
        )}
      </div>
    </div>
  )
}
