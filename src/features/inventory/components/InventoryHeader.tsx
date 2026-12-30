import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader, Tabs, type TabItem } from '@/shared/ui'
import { useInventoryAccess } from '../lib/inventory'
import { INVENTORY_ROUTES } from '../routes'

type Section = 'existencias' | 'movimientos' | 'corrales' | 'elaboracion' | 'costos'

const PATHS: Record<Section, string> = {
  existencias: INVENTORY_ROUTES.list,
  movimientos: INVENTORY_ROUTES.movements,
  corrales: INVENTORY_ROUTES.pens,
  elaboracion: INVENTORY_ROUTES.production,
  costos: INVENTORY_ROUTES.costs,
}

/** Encabezado común del inventario, con las pestañas que llevan de una sección a otra. */
export function InventoryHeader({
  current,
  title = 'Inventario',
  description,
  actions,
}: {
  current: Section
  /** Con un rubro elegido, su nombre (p. ej. «Alimentos»). */
  title?: string
  description: ReactNode
  actions?: ReactNode
}) {
  const navigate = useNavigate()
  const { seeCosts } = useInventoryAccess()
  const tabs: TabItem<Section>[] = [
    { id: 'existencias', label: 'Existencias', icon: 'layers' },
    { id: 'movimientos', label: 'Movimientos', icon: 'move' },
    { id: 'corrales', label: 'Por corral', icon: 'pin' },
    { id: 'elaboracion', label: 'Elaboración', icon: 'flask' },
    ...(seeCosts ? [{ id: 'costos' as const, label: 'Costos', icon: 'dollar' as const }] : []),
  ]
  return (
    <>
      <PageHeader eyebrow="Inventario" title={title} description={description} actions={actions} />
      <Tabs label="Inventario" tabs={tabs} value={current} onChange={(next) => navigate(PATHS[next])} />
    </>
  )
}
