import { useAuth } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'

/** Qué puede hacer el usuario en Comercialización (varias acciones exigen además ver precios). */
export function useSalesAccess() {
  const { can } = useAuth()
  const seePrices = can(PERMISSIONS.ANIMALS_READ_PRICE)
  const create = can(PERMISSIONS.SALES_CREATE)
  return {
    read: can(PERMISSIONS.SALES_READ),
    seePrices,
    /** Reservar, prorrogar, retirar de la oferta, editar plazo y notas. */
    manage: create,
    /** Registrar ventas y poner animales en oferta. */
    sell: create && seePrices,
    cancel: can(PERMISSIONS.SALES_CANCEL),
    /** Ver las ventas de todos los vendedores y el reporte (sin él, solo las suyas). */
    readAll: can(PERMISSIONS.SALES_READ_ALL),
    /** Devolver animales vendidos. */
    returns: can(PERMISSIONS.SALES_RETURN) && seePrices,
    collect: can(PERMISSIONS.SALES_COLLECT) && seePrices,
    /** Administrar vendedores y fijar la comisión de una oferta o una venta. */
    commissions: can(PERMISSIONS.SALES_COMMISSIONS),
    seeCommissions: can(PERMISSIONS.SALES_COMMISSIONS) && seePrices,
    customers: can(PERMISSIONS.CUSTOMERS_MANAGE),
    /** Registrar, corregir y quitar el tipo de cambio (verlo no pide permiso). */
    rates: can(PERMISSIONS.EXCHANGE_RATES_MANAGE),
  }
}
