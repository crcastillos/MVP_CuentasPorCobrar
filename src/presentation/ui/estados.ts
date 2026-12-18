/** Tonos de estado comunes a todos los módulos (ver estados.css). */
export type TonoEstado = 'neutro' | 'proceso' | 'atencion' | 'correcto' | 'error' | 'vencido'

/** Clase que define `--estado` y `--estado-suave`. */
export const claseTono: Record<TonoEstado, string> = {
  neutro: 'estado-neutro',
  proceso: 'estado-proceso',
  atencion: 'estado-atencion',
  correcto: 'estado-correcto',
  error: 'estado-error',
  vencido: 'estado-vencido',
}
