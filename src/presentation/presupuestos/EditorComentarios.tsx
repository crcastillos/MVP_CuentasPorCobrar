import { useEffect, useId } from 'react'
import type { JSONContent } from '@tiptap/core'
import { Bold } from '@tiptap/extension-bold'
import { Document } from '@tiptap/extension-document'
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { BloqueComentario } from '../../infrastructure/http/presupuestos'
import { PanelPresupuesto } from './presupuestosUi'

const ItemLista = ListItem.extend({
  addKeyboardShortcuts() {
    return {
      Enter: () => this.editor.commands.splitListItem(this.name),
      'Shift-Tab': () => this.editor.commands.liftListItem(this.name),
    }
  },
})
const extensiones = [Document, Paragraph, Text, Bold, BulletList, OrderedList, ItemLista, UndoRedo]

function aDocumento(bloques: BloqueComentario[]): JSONContent {
  const contenido: JSONContent[] = []
  for (const bloque of bloques) {
    const parrafo: JSONContent = {
      type: 'paragraph',
      content: bloque.segmentos.filter(s => s.texto).map(s => ({
        type: 'text', text: s.texto, ...(s.negrita && { marks: [{ type: 'bold' }] }),
      })),
    }
    if (bloque.formato === 'texto') {
      contenido.push(parrafo)
    } else {
      const tipo = bloque.formato === 'vineta' ? 'bulletList' : 'orderedList'
      const item = { type: 'listItem', content: [parrafo] }
      const anterior = contenido.at(-1)
      if (anterior?.type === tipo) anterior.content!.push(item)
      else contenido.push({ type: tipo, content: [item] })
    }
  }
  return { type: 'doc', content: contenido.length ? contenido : [{ type: 'paragraph' }] }
}

function segmentosDe(nodos: JSONContent[]) {
  return nodos.map(nodo => ({ texto: nodo.text ?? '', negrita: nodo.marks?.some(marca => marca.type === 'bold') ?? false }))
}

function aBloques(doc: JSONContent): BloqueComentario[] {
  return (doc.content ?? []).flatMap<BloqueComentario>(nodo => {
    if (nodo.type === 'paragraph') return [{ formato: 'texto', segmentos: segmentosDe(nodo.content ?? []) }]
    const formato = nodo.type === 'bulletList' ? 'vineta' : 'numero'
    return (nodo.content ?? []).map(item => ({
      formato,
      segmentos: (item.content ?? []).flatMap((parrafo, indice) => [
        ...(indice > 0 ? [{ texto: '\n', negrita: false }] : []),
        ...segmentosDe(parrafo.content ?? []),
      ]),
    }))
  })
}

export function EditorComentarios({ bloques, cambiar, contador, ocupado, error }: {
  bloques: BloqueComentario[]; cambiar: (bloques: BloqueComentario[]) => void; contador: number; ocupado: boolean; error?: string
}) {
  const titulo = useId()
  const ayuda = useId()
  const errorId = useId()
  const editor = useEditor({
    extensions: extensiones,
    content: aDocumento(bloques),
    editorProps: {
      attributes: {
        id: 'presupuesto-comentarios', role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': titulo, 'aria-describedby': ayuda,
        class: 'min-h-28 w-full min-w-0 px-3 py-2 text-sm leading-5 text-stitch-ink whitespace-pre-wrap [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-5 [&_ul]:pl-5',
      },
      handleDOMEvents: {
        paste(view, evento) {
          const texto = evento.clipboardData?.getData('text/plain') ?? ''
          evento.preventDefault()
          if (texto) view.pasteText(texto.replaceAll('\0', ''), evento)
          return true
        },
        drop(_view, evento) {
          evento.preventDefault()
          return true
        },
      },
    },
    onUpdate: ({ editor: actual }) => cambiar(aBloques(actual.getJSON())),
  })
  const formato = useEditorState({
    editor,
    selector: ({ editor: actual }) => ({
      negrita: actual?.isActive('bold') ?? false,
      vineta: actual?.isActive('bulletList') ?? false,
      numero: actual?.isActive('orderedList') ?? false,
    }),
  })
  useEffect(() => { editor?.setEditable(!ocupado, false) }, [editor, ocupado])
  useEffect(() => {
    if (!editor) return
    editor.setOptions({ editorProps: { ...editor.options.editorProps, attributes: {
      ...editor.options.editorProps.attributes,
      'aria-describedby': error ? `${ayuda} ${errorId}` : ayuda,
      'aria-invalid': error ? 'true' : 'false',
    } } })
  }, [editor, ayuda, error, errorId])

  const boton = 'inline-flex h-9 items-center rounded-lg border border-stitch-line-strong bg-white px-3 text-sm text-stitch-navy transition-colors hover:bg-stitch-surface-soft aria-pressed:border-stitch-teal aria-pressed:bg-stitch-teal-soft aria-pressed:text-stitch-teal-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stitch-teal disabled:opacity-50'
  return <PanelPresupuesto className="space-y-4 p-5 sm:p-6">
    <h2 id={titulo} className="text-base font-semibold text-stitch-navy">Condiciones y comentarios generales</h2>
    <div role="group" aria-label="Formato de comentarios" className="flex flex-wrap gap-2">
      <button type="button" className={boton} aria-pressed={formato?.negrita ?? false} disabled={!editor || ocupado}
        onMouseDown={e => e.preventDefault()} onClick={() => editor?.chain().focus().toggleBold().run()}>Negrita</button>
      <button type="button" className={boton} aria-pressed={formato?.vineta ?? false} disabled={!editor || ocupado}
        onMouseDown={e => e.preventDefault()} onClick={() => editor?.chain().focus().toggleBulletList().run()}>Lista con viñetas</button>
      <button type="button" className={boton} aria-pressed={formato?.numero ?? false} disabled={!editor || ocupado}
        onMouseDown={e => e.preventDefault()} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>Lista numerada</button>
    </div>
    <EditorContent editor={editor}
      className="min-w-0 rounded-lg border border-stitch-line-strong bg-white focus-within:border-stitch-teal focus-within:ring-2 focus-within:ring-stitch-teal/15" />
    <p id={ayuda} className={contador > 150 ? 'text-xs text-danger' : 'text-xs text-stitch-muted'}>
      {contador} de 150 caracteres{contador > 150 && !error && ' · Reduce el texto para guardar.'}
    </p>
    {error && <p id={errorId} role="alert" className="text-xs text-danger">{error}</p>}
  </PanelPresupuesto>
}
