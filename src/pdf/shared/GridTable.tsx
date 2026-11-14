import { Text, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import { styles } from '../theme'

export interface TableColumn {
  key: string
  label: string
  width: number
  align?: 'left' | 'center' | 'right'
  headerSize?: number
}

interface GridTableProps<Row extends Record<string, string>> {
  columns: TableColumn[]
  rows: Row[]
  headerHeight?: number
  rowHeight?: number
  headerSize?: number
  minRowHeight?: number
  fontSize?: number
  cellPaddingY?: number
}

const CELL_BORDER = 0.5

export function GridTable<Row extends Record<string, string>>({
  columns,
  rows,
  headerHeight = 17,
  minRowHeight = 10,
  headerSize = 7,
  fontSize = 7,
  cellPaddingY = 1.5,
}: GridTableProps<Row>) {
  const totalWidth = columns.reduce((sum, column) => sum + column.width, 0)
  return (
    <View style={[styles.table, { width: totalWidth }]}>
      <View style={{ flexDirection: 'row', minHeight: headerHeight }}>
        {columns.map((column, index) => (
          <View
            key={column.key}
            style={[
              styles.headerCell,
              {
                width: column.width,
                borderRightWidth: index === columns.length - 1 ? 0 : CELL_BORDER,
                paddingVertical: 1.5,
                paddingHorizontal: 0,
              },
            ]}
          >
            <Text style={{ fontSize: column.headerSize ?? headerSize, textAlign: 'center', lineHeight: 1.16 }}>
              {column.label}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row, rowIndex) => (
        <View
          key={rowIndex}
          style={{
            flexDirection: 'row',
            minHeight: minRowHeight,
            borderTopWidth: CELL_BORDER,
            borderColor: styles.table.borderColor,
          }}
        >
          {columns.map((column, index) => (
            <View
              key={column.key}
              style={[
                styles.cell,
                {
                  width: column.width,
                  paddingVertical: cellPaddingY,
                  borderRightWidth: index === columns.length - 1 ? 0 : CELL_BORDER,
                },
              ]}
            >
              <Text
                style={{
                  fontSize,
                  lineHeight: 1.16,
                  textAlign: column.align ?? 'left',
                }}
              >
                {row[column.key] ?? ''}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

export interface TotalsRow {
  label: string
  labelWidth: number
  values: Array<{ text: string; width: number }>
}

export function TotalsTable({ rows, rowHeight = 12 }: { rows: TotalsRow[]; rowHeight?: number }) {
  return (
    <View>
      {rows.map((row, index) => (
        <View
          key={`${row.label}-${index}`}
          style={{
            flexDirection: 'row',
            height: rowHeight,
            borderTopWidth: CELL_BORDER,
            borderColor: styles.table.borderColor,
            borderRightWidth: CELL_BORDER,
            borderLeftWidth: CELL_BORDER,
          }}
        >
          <View
            style={{
              width: row.labelWidth,
              paddingHorizontal: 2,
              justifyContent: 'center',
              borderRightWidth: CELL_BORDER,
              borderColor: styles.table.borderColor,
            }}
          >
            <Text style={{ fontSize: 7, textAlign: 'right' }}>{row.label}</Text>
          </View>
          {row.values.map((value, cellIndex) => (
            <View
              key={cellIndex}
              style={{
                width: value.width,
                paddingHorizontal: 2,
                justifyContent: 'center',
                borderRightWidth: cellIndex === row.values.length - 1 ? 0 : CELL_BORDER,
                borderColor: styles.table.borderColor,
              }}
            >
              <Text style={{ fontSize: 7, textAlign: 'right' }}>{value.text}</Text>
            </View>
          ))}
        </View>
      ))}
      <View style={{ height: 0, borderBottomWidth: CELL_BORDER, borderColor: styles.table.borderColor }} />
    </View>
  )
}

export function SectionTitle({ children, marginTop = 7, marginBottom = 5 }: { children: ReactNode; marginTop?: number; marginBottom?: number }) {
  return (
    <Text style={{ fontSize: 7, textAlign: 'center', marginTop, marginBottom }}>{children}</Text>
  )
}
