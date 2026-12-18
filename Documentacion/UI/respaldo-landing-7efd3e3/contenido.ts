import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { seccionesNavegacion, type ItemNavegacion, type VistaModulo } from '../layout/navegacion'

/**
 * Perfil con todos los módulos de operación del producto, para visitantes sin sesión.
 * No es una cuenta: solo sirve para que `seccionesNavegacion` liste lo que la aplicación ofrece.
 */
const catalogoProducto: AccesoCuenta = {
  administracionInnovasal: false,
  configuraciones: false,
  legado: false,
  carteraEmpresa: true,
  soloRevisionPresupuestos: false,
  presupuestos: true,
  empresa: { id: 0, nit: null, razonSocial: '' },
}

/**
 * Misma fuente que la barra lateral: un módulo que la cuenta no tiene no aparece.
 * La administración es interna y nunca se publica.
 */
export function modulosActivos(acceso: AccesoCuenta = catalogoProducto): ItemNavegacion[] {
  return seccionesNavegacion(acceso).find(seccion => seccion.id === 'operacion')?.items ?? []
}

export interface TextoModulo { lema: string; descripcion: string }

export const textosModulo: Partial<Record<VistaModulo, TextoModulo>> = {
  ventas: {
    lema: 'Del primer contacto a la propuesta',
    descripcion: 'Ordena las fichas de tus clientes y prepara propuestas claras, listas para revisar y compartir.',
  },
  cobros: {
    lema: 'Sabes qué falta por cobrar y desde cuándo',
    descripcion: 'Carga tus documentos tributarios electrónicos, registra cobros y sigue cada saldo sin hojas de cálculo aparte.',
  },
  compras: {
    lema: 'Cada compra, en su lugar',
    descripcion: 'Registra lo que compras y a quién, desde el archivo del documento o con captura manual.',
  },
  bodega: {
    lema: 'Lo que hay, dónde está y cómo se movió',
    descripcion: 'Controla productos y ubicaciones, recibe mercadería y consulta el historial de cada movimiento.',
  },
  presupuestos: {
    lema: 'Propuestas que se entienden a la primera',
    descripcion: 'Revisa las versiones enviadas y decide con el documento completo a la vista.',
  },
}

/** Una frase por función; las claves son los identificadores de la navegación. */
export const textosFuncion: Record<string, string> = {
  clientes: 'Fichas con los datos comerciales y fiscales en un solo sitio.',
  presupuestos: 'Cotizaciones con versiones, aprobación y documento en PDF.',
  registrados: 'Listado con búsqueda, filtros, estado de cobro y representación en PDF.',
  leer: 'Sube el archivo JSON de un DTE y obtén su representación gráfica.',
  reportes: 'Saldos, vencimientos, ventas y retenciones, con exportación.',
  proveedores: 'Directorio de proveedores de la empresa.',
  registroCompras: 'Captura desde JSON o de forma manual.',
  productos: 'Catálogo con su clasificación fiscal.',
  bodegas: 'Ubicaciones ordenadas por bodega y estante.',
  ingresos: 'Recepción física de lo que llega.',
  inventario: 'Cantidad disponible por producto y ubicación.',
  salidaInterna: 'Vales para entregas a equipos internos.',
  kardex: 'Historial de movimientos y saldos.',
}
