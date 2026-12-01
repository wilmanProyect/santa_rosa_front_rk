import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'
import { Badge } from '@/shared/ui'
import { useNameCheck } from '../hooks/useAnimals'
import { ANIMAL_STATUS_LABELS, type NameDuplicate, type Species } from '../types/animal.types'

/** "161 — SOL (Vendido, externo)". */
function describe(animal: NameDuplicate): string {
  const extra = [animal.status !== 'ALIVE' ? ANIMAL_STATUS_LABELS[animal.status] : null, animal.isExternal ? 'externo' : null]
    .filter(Boolean)
    .join(', ')
  return `${[animal.earTag, animal.name].filter(Boolean).join(' — ')}${extra ? ` (${extra})` : ''}`
}

/**
 * Revisa mientras se escribe si el nombre ya lo tiene otro animal de la especie.
 * Es solo un aviso: un nombre repetido se guarda igual.
 */
export function useNameDuplicateCheck(name: string, species: Species | '', excludeId?: string) {
  const debounced = useDebouncedValue(name.trim(), 400)
  const { data } = useNameCheck(debounced, species || undefined, excludeId)
  // Mientras se escribe se ignora la respuesta de un nombre anterior.
  return data?.duplicated && debounced === name.trim() ? data : null
}

/** Aviso en rojo debajo del campo Nombre, con los animales que ya lo usan. */
export function NameDuplicateMessage({ message, animals }: { message: string | null; animals: NameDuplicate[] }) {
  return (
    <div className="small name-duplicate" role="status">
      {message ?? 'Ya hay otro animal con este nombre. Puede registrarlo igual.'}
      {animals.length > 0 && <div className="muted">{animals.map(describe).join(' · ')}</div>}
    </div>
  )
}

/** Etiqueta "Nombre repetido" de la ficha. */
export function NameDuplicateBadge({ animals }: { animals: NameDuplicate[] }) {
  if (animals.length === 0) return null
  return (
    <span title={`También se llaman así: ${animals.map(describe).join(' · ')}`}>
      <Badge tone="danger">Nombre repetido</Badge>
    </span>
  )
}
