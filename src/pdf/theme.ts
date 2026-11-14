import { Font, StyleSheet } from '@react-pdf/renderer'

Font.registerHyphenationCallback((word) => {
  if (word.length <= 12 || !word.includes('-')) return [word]
  const parts = word.split('-')
  return parts.map((part, index) => (index < parts.length - 1 ? `${part}-` : part)).filter(Boolean)
})

export const PAGE_WIDTH = 612
export const PAGE_HEIGHT = 792

export const FRAME = { left: 21, top: 20, width: 569, height: 750, radius: 7 }
export const CONTENT = { left: 27, right: 572 }
export const CONTENT_WIDTH = CONTENT.right - CONTENT.left

export const FONT_SIZE = 7
export const LINE_HEIGHT = 1.16

export const colors = {
  ink: '#000000',
  muted: '#333333',
  line: '#000000',
  paper: '#ffffff',
}

export const styles = StyleSheet.create({
  page: {
    backgroundColor: colors.paper,
    color: colors.ink,
    fontFamily: 'Helvetica',
    fontSize: FONT_SIZE,
    paddingTop: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    paddingRight: 0,
  },
  frame: {
    position: 'absolute',
    left: FRAME.left,
    top: FRAME.top,
    width: FRAME.width,
    height: FRAME.height,
    borderWidth: 0.5,
    borderColor: colors.line,
    borderRadius: FRAME.radius,
  },
  version: {
    position: 'absolute',
    right: 30,
    top: 29.3,
    fontSize: FONT_SIZE,
  },
  pageNumber: {
    position: 'absolute',
    right: 42,
    bottom: 28.7,
    fontSize: FONT_SIZE,
  },
  sectionTitle: {
    fontSize: FONT_SIZE,
    textAlign: 'center',
    marginBottom: 7,
  },
  sectionTitleTight: {
    fontSize: FONT_SIZE,
    textAlign: 'center',
    marginBottom: 5,
  },
  text: { fontSize: FONT_SIZE, lineHeight: LINE_HEIGHT },
  bold: { fontFamily: 'Helvetica-Bold' },
  muted: { color: colors.muted },
  roundedBox: {
    borderWidth: 0.5,
    borderColor: colors.line,
    borderRadius: 6,
  },
  table: {
    borderWidth: 0.5,
    borderColor: colors.line,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    borderRightWidth: 0.5,
    borderColor: colors.line,
    paddingHorizontal: 2,
    paddingVertical: 1.5,
    justifyContent: 'center',
  },
  headerCell: {
    borderRightWidth: 0.5,
    borderColor: colors.line,
    paddingHorizontal: 3,
    paddingVertical: 3,
    justifyContent: 'center',
    textAlign: 'center',
  },
})
