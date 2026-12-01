import { useNavigate } from 'react-router'
import { ExportExcelButton } from '@/features/exports'
import { Can } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { Button, PageHeader } from '@/shared/ui'
import { HealthRecordsTable } from '../components/HealthRecordsTable'
import { HEALTH_ROUTES } from '../routes'

/** Registro sanitario general: eventos de todos los animales y de las instalaciones. */
export function HealthRecordsPage() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader
        eyebrow="Sanidad"
        title="Registro sanitario"
        description="Vacunaciones, desparasitaciones, tratamientos y tareas de manejo, más los eventos generales como la limpieza de corrales."
        actions={
          <>
            <ExportExcelButton />
            <Can permissions={[PERMISSIONS.HEALTH_WRITE]}>
              <Button variant="secondary" icon="users" onClick={() => navigate(HEALTH_ROUTES.batch)}>
                Aplicación masiva
              </Button>
              <Button icon="plus" onClick={() => navigate(HEALTH_ROUTES.event)}>
                Registrar evento
              </Button>
            </Can>
          </>
        }
      />
      <HealthRecordsTable />
    </>
  )
}
