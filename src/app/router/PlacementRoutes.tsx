import { AnimalsPage, WeighingBatchPage } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { HealthBatchPage, type LoadAnimalsSlot } from '@/features/health'
import { LoadPlacementAnimals, MoveSelectedButton, PlacementFilterFields } from '@/features/locations'
import { OfferSelectedButton, useSalesAccess } from '@/features/sales'
import { PERMISSIONS } from '@/shared/config/permissions'

/*
 * Pantallas de `animals` y `health` con los controles de ubicaciones, lotes y ventas. Se conectan aquí
 * para que esas features no dependan de `locations` ni de `sales` (que a su vez usan la de animales).
 */

/** "Cargar corral o lote" en las operaciones masivas. */
const loadPlacement: LoadAnimalsSlot = (add, disabled) => <LoadPlacementAnimals onLoad={add} disabled={disabled} />

/** Listado de animales: filtros por corral y lote, y "Mover" y "Poner en oferta" sobre la selección. */
export function AnimalsRoute() {
  const { can } = useAuth()
  const canMove = can(PERMISSIONS.ANIMALS_MOVE)
  const canOffer = useSalesAccess().sell
  return (
    <AnimalsPage
      placementFilter={(value, onChange) => <PlacementFilterFields value={value} onChange={onChange} />}
      selectionAction={
        canMove || canOffer
          ? (selected, clear) => (
              <>
                {canOffer && <OfferSelectedButton animals={selected} onOffered={clear} />}
                {canMove && <MoveSelectedButton animals={selected} onMoved={clear} />}
              </>
            )
          : undefined
      }
    />
  )
}

export function WeighingBatchRoute() {
  return <WeighingBatchPage loadAnimals={loadPlacement} />
}

export function HealthBatchRoute() {
  return <HealthBatchPage loadAnimals={loadPlacement} />
}
