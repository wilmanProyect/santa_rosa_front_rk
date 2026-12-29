import { Link, useNavigate, useParams } from 'react-router'
import { AnimalDetailPage, type AnimalExtraTab } from '@/features/animals'
import { AnimalActivityTimeline } from '@/features/audit'
import { useAuth } from '@/features/auth'
import { AnimalJustificationsCard } from '@/features/controls'
import { AnimalHealthPanel } from '@/features/health'
import { AnimalCostsPanel } from '@/features/inventory'
import { MoveAnimalButton, MovementsPanel, PlacementSummary } from '@/features/locations'
import { AnimalReproductionPanel } from '@/features/reproduction'
import {
  AnimalCommercialActions,
  AnimalCommercialSummary,
  SALES_ROUTES,
  useAnimalCommercial,
  useSalesAccess,
  type NewSalePreset,
} from '@/features/sales'
import { PERMISSIONS } from '@/shared/config/permissions'

/** Pestaña "Sanidad" de la ficha: la aporta la feature `health`. */
const HEALTH_TAB: AnimalExtraTab = {
  id: 'sanidad',
  label: 'Sanidad',
  icon: 'shield',
  render: (animal) => <AnimalHealthPanel animal={animal} />,
  visible: (animal) => !animal.isExternal,
}

/** Pestaña "Reproducción": montas y partos como madre o padre (también para reproductores externos). */
const REPRODUCTION_TAB: AnimalExtraTab = {
  id: 'reproduccion',
  label: 'Reproducción',
  icon: 'heart',
  render: (animal) => <AnimalReproductionPanel animal={animal} />,
}

/** Pestaña "Movimientos": corrales y lotes por los que pasó (feature `locations`). */
const MOVEMENTS_TAB: AnimalExtraTab = {
  id: 'movimientos',
  label: 'Movimientos',
  icon: 'pin',
  render: (animal) => <MovementsPanel animal={animal} />,
  visible: (animal) => !animal.isExternal,
}

/** Pestaña "Costos": compra + sanidad + alimento repartido del consumo por corral (feature `inventory`). */
const COSTS_TAB: AnimalExtraTab = {
  id: 'costos',
  label: 'Costos',
  icon: 'dollar',
  render: (animal) => <AnimalCostsPanel animal={animal} />,
  visible: (animal) => !animal.isExternal,
}

/** Pestaña "Historial de cambios": el registro de actividad del animal (feature `audit`). */
const HISTORY_TAB: AnimalExtraTab = {
  id: 'historial',
  label: 'Historial de cambios',
  icon: 'activity',
  render: (animal) => <AnimalActivityTimeline animalId={animal.id} />,
}

/**
 * Ficha del animal con las pestañas de otros módulos. Se conectan aquí para que `animals`
 * no dependa de `health`, `reproduction` ni `sales` (que a su vez usan el buscador de animales).
 */
export function AnimalDetailRoute() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { animalId } = useParams()
  const sales = useSalesAccess()
  const sale = useAnimalCommercial(animalId, sales.read).data?.sale
  const extraTabs = [
    ...(can(PERMISSIONS.HEALTH_READ) ? [HEALTH_TAB] : []),
    MOVEMENTS_TAB,
    ...(can(PERMISSIONS.REPRODUCTION_READ) ? [REPRODUCTION_TAB] : []),
    ...(can(PERMISSIONS.INVENTORY_READ_COSTS) ? [COSTS_TAB] : []),
    ...(can(PERMISSIONS.AUDIT_READ) ? [HISTORY_TAB] : []),
  ]
  return (
    <AnimalDetailPage
      extraTabs={extraTabs}
      // Los reproductores externos no tienen controles.
      dataSections={(animal) => !animal.isExternal && <AnimalJustificationsCard animalId={animal.id} />}
      headerInfo={(animal) => (
        <>
          <PlacementSummary animal={animal} />
          <AnimalCommercialSummary animal={animal} />
        </>
      )}
      headerActions={(animal) => (
        <>
          {can(PERMISSIONS.ANIMALS_MOVE) && <MoveAnimalButton animal={animal} />}
          <AnimalCommercialActions animal={animal} />
        </>
      )}
      // Quien puede registrar ventas vende desde ahí, no con "Registrar salida".
      onSell={
        sales.read && sales.sell
          ? (animal) =>
              navigate(SALES_ROUTES.create, { state: { animalIds: [animal.id] } satisfies NewSalePreset })
          : undefined
      }
      saleLink={
        sale && (
          <Link to={SALES_ROUTES.detail(sale.id)} className="btn btn--secondary btn--sm">
            Ver la venta
          </Link>
        )
      }
    />
  )
}
