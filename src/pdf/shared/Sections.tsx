import { Text, View } from '@react-pdf/renderer'
import { styles } from '../theme'
import { GridTable, SectionTitle, type TableColumn } from './GridTable'

interface TercerosProps {
  title: string
  nit: string
  nombre: string
  nombreLabel: string
  nameLabelTwoLines?: boolean
  marginTop?: number
  titleGap?: number
}

export function TercerosSection({ title, nit, nombre, nombreLabel, nameLabelTwoLines, marginTop = 3, titleGap = 4.4 }: TercerosProps) {
  return (
    <View>
      <SectionTitle marginTop={marginTop} marginBottom={titleGap}>
        {title}
      </SectionTitle>
      <View style={[styles.roundedBox, { width: 551, height: 26, marginLeft: -1 }]}>
        <Text style={{ position: 'absolute', left: 26, top: 9, width: 45, textAlign: 'right', fontSize: 7 }}>
          NIT:
        </Text>
        <Text style={{ position: 'absolute', left: 75, top: 9, fontSize: 7 }}>{nit}</Text>
        <Text
          style={{
            position: 'absolute',
            left: 205,
            top: nameLabelTwoLines ? 5.7 : 9,
            width: 134,
            textAlign: 'center',
            fontSize: 7,
            lineHeight: 1.16,
          }}
        >
          {nombreLabel}
        </Text>
        <Text style={{ position: 'absolute', left: 343, top: 9, fontSize: 7 }}>{nombre}</Text>
      </View>
    </View>
  )
}

export interface RelatedDocumentRow {
  tipo: string
  numero: string
  fecha: string
}

export function RelatedDocsSection({ rows, marginTop = 5, tableGap = 5 }: { rows: RelatedDocumentRow[]; marginTop?: number; tableGap?: number }) {
  const columns: TableColumn[] = [
    { key: 'tipo', label: 'Tipo de Documento', width: 150, align: 'center' },
    { key: 'numero', label: 'N° de Documento', width: 190, align: 'center' },
    { key: 'fecha', label: 'Fecha de Documento', width: 205, align: 'center' },
  ]
  const data: Record<string, string>[] = rows.length
    ? rows.map((row) => ({ tipo: row.tipo, numero: row.numero, fecha: row.fecha }))
    : [{ tipo: '-', numero: '-', fecha: '-' }]
  return (
    <View>
      <SectionTitle marginTop={marginTop} marginBottom={tableGap}>
        DOCUMENTOS RELACIONADOS
      </SectionTitle>
      <GridTable columns={columns} rows={data} headerHeight={12} minRowHeight={12} />
    </View>
  )
}

export interface OtherDocumentRow {
  identificacion: string
  descripcion: string
}

export function OtherDocsSection({ rows, marginTop = 4, tableGap = 5 }: { rows: OtherDocumentRow[]; marginTop?: number; tableGap?: number }) {
  const columns: TableColumn[] = [
    { key: 'identificacion', label: 'Identificación del documento', width: 190, align: 'center' },
    { key: 'descripcion', label: 'Descripción', width: 355, align: 'center' },
  ]
  const data: Record<string, string>[] = rows.length
    ? rows.map((row) => ({ identificacion: row.identificacion, descripcion: row.descripcion }))
    : [{ identificacion: '-', descripcion: '-' }]
  return (
    <View>
      <SectionTitle marginTop={marginTop} marginBottom={tableGap}>
        OTROS DOCUMENTOS ASOCIADOS
      </SectionTitle>
      <GridTable columns={columns} rows={data} headerHeight={12} minRowHeight={12} />
    </View>
  )
}
