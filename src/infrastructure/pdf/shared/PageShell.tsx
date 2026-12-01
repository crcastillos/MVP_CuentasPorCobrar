import { Page, Text, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import { styles } from '../theme'

interface PageShellProps {
  version: number
  header: ReactNode
  contentTop: number
  children: ReactNode
}

export function PageShell({ version, header, contentTop, children }: PageShellProps) {
  return (
    <Page size="LETTER" style={[styles.page, { paddingTop: contentTop, paddingLeft: 27, paddingRight: 40 }]} wrap>
      <View style={styles.frame} fixed />
      <Text style={styles.version} fixed>{`Ver. ${version}`}</Text>
      <Text
        style={styles.pageNumber}
        fixed
        render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
      />
      {header}
      <View>{children}</View>
    </Page>
  )
}
