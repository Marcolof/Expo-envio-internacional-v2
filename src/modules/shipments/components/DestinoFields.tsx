import circleMinusIcon from '@/assets/icons/circle-minus.svg'
import circlePlusIcon from '@/assets/icons/circle-plus.svg'
import type { FieldValidationState } from '@/shared/forms/useFormValidation'
import { Input } from '@/shared/ui/Input'
import styles from './DestinoFields.module.css'

/** Doc funcional §8.5: hasta 3 líneas de dirección, 50 caracteres cada una. */
export const MAX_ADDRESS_LINES = 3
export const ADDRESS_LINE_MAX_LENGTH = 50

export interface DestinoFieldsProps {
  /** Ya no se usa: Figma 16077:36396 no tiene «N° de orden». */
  readonly orderNumber?: string
  readonly onOrderNumberChange?: (value: string) => void
  /** País elegido en Declaración: no editable acá (doc funcional §8.4). */
  readonly destinationCountryLabel: string
  readonly province: string
  readonly onProvinceChange: (value: string) => void
  readonly city: string
  readonly onCityChange: (value: string) => void
  readonly postalCode: string
  readonly onPostalCodeChange: (value: string) => void
  readonly addressLines: readonly string[]
  readonly onAddressLineChange: (index: number, value: string) => void
  readonly onAddAddressLine: () => void
  readonly onRemoveAddressLine: (index: number) => void
  /** Regla FV v0.2: texto de soporte y `onBlur` de los obligatorios. */
  readonly validation?: (
    id: 'destination-city' | 'destination-postal-code' | 'destination-address-1',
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
  province,
  onProvinceChange,
  city,
  onCityChange,
  postalCode,
  onPostalCodeChange,
  addressLines,
  onAddressLineChange,
  onAddAddressLine,
  onRemoveAddressLine,
  validation,
}: DestinoFieldsProps) {
  const canAddAddressLine = addressLines.length < MAX_ADDRESS_LINES

  return (
    <div className={styles.fields}>
      {/* Figma 16077:36396: sin «N° de orden»; país como campo deshabilitado. */}
      <div className={styles.header}>
        <h4 className={styles.title}>Destino</h4>
      </div>

      <Input
        id="destination-country-readonly"
        label="País de destino seleccionado:"
        value={destinationCountryLabel}
        disabled
        readOnly
      />

      <Input
        id="destination-province"
        label="Provincia/ estado"
        value={province}
        onChange={(event) => onProvinceChange(event.currentTarget.value)}
      />

      <div className={styles.row}>
        <Input
          id="destination-city"
          label="Ciudad"
          value={city}
          {...validation?.('destination-city')}
          onChange={(event) => onCityChange(event.currentTarget.value)}
        />
        <Input
          id="destination-postal-code"
          label="Código postal"
          hint="Código postal · Ej.: 11200"
          value={postalCode}
          {...validation?.('destination-postal-code')}
          onChange={(event) => onPostalCodeChange(event.currentTarget.value)}
        />
      </div>

      <div className={styles.addressLines}>
        <h5 className={styles.addressTitle}>Dirección</h5>
        <p className={styles.addressDescription}>
          Ingresá la dirección de entrega y los datos adicionales que correspondan.
        </p>

        {addressLines.map((line, index) => (
          <div key={index} className={styles.addressLineGroup}>
            <div className={styles.addressLineRow}>
              <Input
                id={`destination-address-${index + 1}`}
                label={`Línea de dirección ${index + 1}`}
                maxLength={ADDRESS_LINE_MAX_LENGTH}
                value={line}
                {...(index === 0 ? validation?.('destination-address-1') : undefined)}
                onChange={(event) => onAddressLineChange(index, event.currentTarget.value)}
                className={styles.addressLineInput}
              />
              {index > 0 && (
                <button
                  type="button"
                  className={styles.lineButton}
                  onClick={() => onRemoveAddressLine(index)}
                  aria-label={`Eliminar línea de dirección ${index + 1}`}
                >
                  <img src={circleMinusIcon} alt="" className={styles.lineIcon} />
                </button>
              )}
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
