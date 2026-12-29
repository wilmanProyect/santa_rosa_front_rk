import { useNavigate } from 'react-router'
import { animalLabel, type AnimalDetail } from '@/features/animals'
import { Can } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { Button } from '@/shared/ui'
import { HEALTH_ROUTES } from '../routes'
import type { HealthAnimalContext } from './HealthRecordDialog'
import { AnimalProtocolCard } from './AnimalProtocolCard'
import { HealthRecordsTable } from './HealthRecordsTable'

/** Pestaña "Sanidad" de la ficha del animal: su historial sanitario y de manejo. */
export function AnimalHealthPanel({ animal }: { animal: AnimalDetail }) {
  const navigate = useNavigate()
  const context: HealthAnimalContext = {
    id: animal.id,
    label: animalLabel(animal),
    species: animal.species,
    birthDate: animal.birthDate,
  }

  return (
    <section className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="m-0 muted">Historial sanitario y de manejo del animal.</p>
        {animal.status === 'ALIVE' && (
          <Can permissions={[PERMISSIONS.HEALTH_WRITE]}>
            <Button icon="plus" onClick={() => navigate(HEALTH_ROUTES.eventFor(animal.id))}>
              Registrar evento
            </Button>
          </Can>
        )}
      </div>
      <AnimalProtocolCard animal={animal} />
      <HealthRecordsTable animal={context} />
    </section>
  )
}
