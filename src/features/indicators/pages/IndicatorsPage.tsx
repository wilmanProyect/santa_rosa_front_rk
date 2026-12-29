import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { SPECIES_LABELS, type Species } from '@/features/animals'
import { useAuth } from '@/features/auth'
import { PERMISSIONS } from '@/shared/config/permissions'
import { PageHeader, SelectField, Tabs, type TabItem } from '@/shared/ui'
import { GrowthTab } from '../components/GrowthTab'
import { HealthCostsTab } from '../components/HealthCostsTab'
import { HerdTab } from '../components/HerdTab'
import { InventoryTab } from '../components/InventoryTab'
import { MortalityTab } from '../components/MortalityTab'
import './indicators.css'

type TabId = 'rebano' | 'inventario' | 'crecimiento' | 'mortalidad' | 'costos'

const BASE_TABS: TabItem<TabId>[] = [
  { id: 'rebano', label: 'Rebaño', icon: 'animal' },
  { id: 'inventario', label: 'Inventario', icon: 'chart' },
  { id: 'crecimiento', label: 'Crecimiento', icon: 'scale' },
  { id: 'mortalidad', label: 'Mortalidad', icon: 'activity' },
]
const COSTS_TAB: TabItem<TabId> = { id: 'costos', label: 'Costos sanitarios', icon: 'syringe' }

/** Tablero de solo lectura calculado con los datos ya cargados. */
export function IndicatorsPage() {
  const { can } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [species, setSpecies] = useState<Species | ''>('')

  // Costos sanitarios exige además health:read.
  const tabs = can(PERMISSIONS.HEALTH_READ) ? [...BASE_TABS, COSTS_TAB] : BASE_TABS
  const requested = searchParams.get('tab') as TabId | null
  const tab = tabs.some((t) => t.id === requested) ? requested! : 'rebano'
  const setTab = (next: TabId) => setSearchParams(next === 'rebano' ? {} : { tab: next }, { replace: true })

  // En Crecimiento la especie es obligatoria: ovinos y caprinos crecen distinto.
  const growth = tab === 'crecimiento'
  const growthSpecies: Species = species || 'SHEEP'

  return (
    <div className="indicators">
      <PageHeader
        eyebrow="Dashboard"
        title="Indicadores"
        description="Rebaño, inventario, crecimiento, mortalidad y costos sanitarios, calculados con los datos ya registrados."
      />

      <div className="toolbar">
        <SelectField
          label="Especie"
          className="visually-hidden-label"
          value={growth ? growthSpecies : species}
          onChange={(e) => setSpecies(e.target.value as Species | '')}
        >
          {!growth && <option value="">Todas las especies</option>}
          {(Object.keys(SPECIES_LABELS) as Species[]).map((s) => (
            <option key={s} value={s}>
              {s === 'SHEEP' ? 'Ovinos' : 'Caprinos'}
            </option>
          ))}
        </SelectField>
      </div>

      <Tabs label="Indicadores" tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'rebano' && <HerdTab species={species || undefined} />}
      {tab === 'inventario' && <InventoryTab species={species || undefined} />}
      {tab === 'crecimiento' && <GrowthTab species={growthSpecies} />}
      {tab === 'mortalidad' && <MortalityTab species={species || undefined} />}
      {tab === 'costos' && <HealthCostsTab species={species || undefined} />}
    </div>
  )
}
