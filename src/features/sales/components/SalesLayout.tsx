import { Outlet } from 'react-router'
import { ExchangeRateNotice } from './ExchangeRate'

/** Pantallas de Comercialización, con el aviso del tipo de cambio del día arriba. */
export function SalesLayout() {
  return (
    <>
      <ExchangeRateNotice />
      <Outlet />
    </>
  )
}
