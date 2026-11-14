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
    title: 'Esta acción es permanente y no podrá deshacerse.',
    message: 'El documento seleccionado se eliminará definitivamente.',
  },
  {
    title: 'El registro se eliminará de forma definitiva.',
    message: 'Una vez confirmada la eliminación, no podrás recuperarlo.',
  },
  {
    title: '¿Seguro que deseas eliminarlo?',
    message: 'El registro se borrará de forma permanente y no se podrá restaurar.',
  },
]

export const DELETE_CONFIRM_INDEX = 0

export const deleteConfirmText: DeleteConfirmText = DELETE_CONFIRM_OPTIONS[DELETE_CONFIRM_INDEX]
