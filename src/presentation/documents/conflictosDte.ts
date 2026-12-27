import { ApiError } from '../../infrastructure/http/client'

export function mensajeConflictoDte(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  switch (error.codigo) {
    case 'POSIBLE_VENTA_PENDIENTE':
      return 'Este DTE podría corresponder a una venta pendiente. Revisa Facturación antes de registrar otra venta. Tu archivo sigue en la lista.'
    case 'POSIBLE_DTE_EXISTENTE':
      return 'Esta venta podría corresponder a un DTE importado. Revisa Cuentas por cobrar → DTE registrados. Tu captura se conserva.'
    case 'IDENTIFICADORES_FISCALES_DUPLICADOS':
      return 'El código de generación o número de control ya pertenece a otro documento. Revisa DTE registrados antes de continuar.'
  }
  if (error.campo?.toLowerCase() === 'emisor') return 'El emisor no coincide con la identidad fiscal de la empresa. Revisa el archivo seleccionado.'
  if (error.campo?.toLowerCase() === 'totalpagar' || /totalPagar/i.test(error.message) && error.status === 400)
    return 'El total a pagar no es válido. Revisa el importe en el archivo original; no se guardó el documento.'
  return undefined
}

