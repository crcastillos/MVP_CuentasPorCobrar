export interface DeleteConfirmText {
  title: string
  message: string
}

/**
 * Tres opciones de texto para confirmar el borrado.
 * Cambia `DELETE_CONFIRM_INDEX` (0, 1 o 2) para elegir la que se muestra en toda la app.
 */
export const DELETE_CONFIRM_OPTIONS: DeleteConfirmText[] = [
  {
    title: '¿Eliminar este documento?',
    message: 'Se borrará de forma permanente y no podrá recuperarse.',
  },
  {
    title: '¿Eliminar este documento?',
    message: 'El registro se eliminará de forma definitiva.',
  },
  {
    title: '¿Seguro que deseas eliminarlo?',
    message: 'El registro se borrará de forma permanente y no se podrá restaurar.',
  },
]

export const DELETE_CONFIRM_INDEX = 0

export const deleteConfirmText: DeleteConfirmText = DELETE_CONFIRM_OPTIONS[DELETE_CONFIRM_INDEX]

/** Quitar un archivo de la lista local no lo elimina del servidor. */
export const removeFromListConfirmText: DeleteConfirmText = {
  title: '¿Quitar este archivo de la lista?',
  message: 'No se borra del servidor; solo deja de mostrarse aquí.',
}
