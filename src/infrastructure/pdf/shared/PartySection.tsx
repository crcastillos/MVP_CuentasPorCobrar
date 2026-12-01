import { Text, View } from '@react-pdf/renderer'
import type { DteEmisor, DteReceptor } from '../../../domain/documents/dte'
import { formatNit, formatNrc, orDash } from '../../../shared/format'
import { nombreDepartamento, nombreDistrito, nombreMunicipio } from '../../catalogs/dteLabels'
import { styles } from '../theme'

export interface PartyField {
  label: string
  value: string
}

const addressOf = (direccion?: DteEmisor['direccion']) => {
  if (!direccion) return '-'
  const partes = [
    direccion.complemento ? String(direccion.complemento).trim().replace(/,$/, '') : null,
    nombreMunicipio(direccion.departamento, direccion.municipio)?.toUpperCase(),
    nombreDepartamento(direccion.departamento)?.toUpperCase(),
    nombreDistrito(direccion.departamento, direccion.distrito)?.toUpperCase(),
  ].filter((parte): parte is string => Boolean(parte && String(parte).trim().length))
  return partes.length ? partes.join(', ') : '-'
}

export const emisorFields = (
  emisor: DteEmisor,
  labels: { nombre: string; nit: string; establecimiento?: string },
  establecimientoNombre?: string | null,
): PartyField[] => {
  const fields: PartyField[] = [
    { label: labels.nombre, value: orDash(emisor.nombre) },
    { label: labels.nit, value: orDash(formatNit(emisor.nit)) },
    { label: 'NRC:', value: orDash(formatNrc(emisor.nrc)) },
    { label: 'Actividad económica :', value: orDash(emisor.descActividad) },
    { label: 'Dirección:', value: addressOf(emisor.direccion) },
    { label: 'Número de teléfono:', value: orDash(emisor.telefono) },
    { label: 'Correo electrónico:', value: orDash(emisor.correo) },
    { label: 'Nombre Comercial:', value: orDash(emisor.nombreComercial) },
  ]
  if (labels.establecimiento) {
    fields.push({ label: labels.establecimiento, value: orDash(establecimientoNombre) })
  }
  return fields
}

export const receptorFields = (
  receptor: DteReceptor,
  options: { nombreLabel: string; telefonoLabel: string; documento?: { etiqueta: string; valor: string } | null },
): PartyField[] => {
  const fields: PartyField[] = [{ label: options.nombreLabel, value: orDash(receptor.nombre) }]
  if (options.documento) {
    fields.push({ label: `${options.documento.etiqueta}:`, value: options.documento.valor })
  }
  if (receptor.nit) {
    fields.push({ label: 'NIT:', value: formatNit(receptor.nit) ?? '-' })
  }
  if (receptor.nrc !== undefined) {
    fields.push({ label: 'NRC:', value: orDash(formatNrc(receptor.nrc)) })
  }
  fields.push(
    { label: 'Actividad económica :', value: orDash(receptor.descActividad) },
    { label: 'Dirección:', value: addressOf(receptor.direccion) },
    { label: options.telefonoLabel, value: orDash(receptor.telefono) },
    { label: 'Correo electrónico:', value: orDash(receptor.correo) },
  )
  if (receptor.nombreComercial !== undefined) {
    fields.push({ label: 'Nombre Comercial:', value: orDash(receptor.nombreComercial) })
  }
  return fields
}

interface PartyBoxProps {
  title: string
  fields: PartyField[]
  minHeight: number
  labelWidth: number
  width?: number
}

export function PartyBox({ title, fields, minHeight, labelWidth, width = 270 }: PartyBoxProps) {
  return (
    <View style={{ width }}>
      <Text style={[styles.text, { textAlign: 'center', marginBottom: 0 }]}>{title}</Text>
      <View
        style={[
          styles.roundedBox,
          { minHeight, paddingTop: 8.4, paddingBottom: 2, paddingLeft: 4, paddingRight: 4 },
        ]}
      >
        {fields.map((field) => (
          <View key={field.label} style={{ flexDirection: 'row', marginBottom: 3.4 }}>
            <Text style={[styles.text, { width: labelWidth, textAlign: 'right', paddingRight: 4 }]}>
              {field.label}
            </Text>
            <Text style={[styles.text, { flex: 1 }]}>{field.value}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

export function PartySection({
  left,
  right,
}: {
  left: { title: string; fields: PartyField[]; minHeight: number }
  right: { title: string; fields: PartyField[]; minHeight: number }
}) {
  return (
    <View style={{ flexDirection: 'row', marginLeft: 4, width: 552 }}>
      <PartyBox title={left.title} fields={left.fields} minHeight={left.minHeight} labelWidth={82} />
      <View style={{ width: 12 }} />
      <PartyBox title={right.title} fields={right.fields} minHeight={right.minHeight} labelWidth={81} />
    </View>
  )
}
