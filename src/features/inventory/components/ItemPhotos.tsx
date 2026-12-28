import { useRef, useState } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBytes, formatDate, formatDateTime } from '@/shared/lib/format'
import { Alert, Badge, Button, ConfirmDialog, DataItem, Dialog, Icon, TextField, useToast } from '@/shared/ui'
import {
  useDeleteItemPhoto,
  useSetPrimaryItemPhoto,
  useUpdateItemPhoto,
  useUploadItemPhoto,
} from '../hooks/useInventory'
import {
  ITEM_PHOTO_MAX_BYTES,
  MAX_ITEM_PHOTOS,
  PHOTO_TYPES,
  isDurable,
  type InventoryItemDetail,
  type InventoryPhoto,
} from '../types/inventory.types'

/**
 * Fotos del artículo. Opcionales, salvo en herramientas y equipos: necesitan una antes de
 * registrar un ingreso, y con ingresos no se puede borrar la última.
 */
export function ItemPhotos({
  item,
  canEdit,
  onExpired,
}: {
  item: InventoryItemDetail
  canEdit: boolean
  /** Las URL firmadas vencieron: hay que pedir el artículo de nuevo. */
  onExpired(): void
}) {
  const toast = useToast()
  const upload = useUploadItemPhoto()
  const inputRef = useRef<HTMLInputElement>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const photos = item.photoList
  const required = isDurable(item)
  const full = photos.length >= MAX_ITEM_PHOTOS
  const current = photos.find((p) => p.id === viewing) ?? null

  async function pick(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    const room = MAX_ITEM_PHOTOS - photos.length
    const list = [...files].slice(0, room)
    let done = 0
    for (const file of list) {
      if (!PHOTO_TYPES.includes(file.type)) {
        setError(`${file.name}: la foto debe ser JPG, PNG o WEBP.`)
        continue
      }
      if (file.size > ITEM_PHOTO_MAX_BYTES) {
        setError(`${file.name}: no puede pasar de 15 MB.`)
        continue
      }
      try {
        await upload.mutateAsync({ itemId: item.id, file })
        done++
      } catch (err) {
        setError(`${file.name}: ${getErrorMessage(err)}`)
      }
    }
    if (files.length > room) setError(`Se subieron solo ${room}: el máximo es ${MAX_ITEM_PHOTOS} fotos por artículo.`)
    if (done) toast.show(done === 1 ? 'Foto subida' : `${done} fotos subidas`)
  }

  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>Fotos ({photos.length})</h2>
          <p>
            {required
              ? 'Obligatoria: sin foto no se registran ingresos. Las fotos de las revisiones también aparecen aquí.'
              : 'Opcionales.'}
          </p>
        </div>
        {canEdit && (
          <Button
            icon="camera"
            loading={upload.isPending}
            disabled={full}
            title={full ? `Máximo ${MAX_ITEM_PHOTOS} fotos` : undefined}
            onClick={() => inputRef.current?.click()}
          >
            Subir fotos
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          hidden
          multiple
          accept={PHOTO_TYPES.join(',')}
          onChange={(e) => {
            void pick(e.target.files)
            e.target.value = ''
          }}
        />
      </header>
      <div className="card__body">
        {error && <Alert tone="error">{error}</Alert>}
        {photos.length === 0 ? (
          <div className="empty">
            <Icon name="image" size={28} />
            {required
              ? `Falta la foto de la herramienta o equipo.${canEdit ? ' Súbala con «Subir fotos» antes de registrar el ingreso.' : ''}`
              : 'Sin fotos.'}
          </div>
        ) : (
          <div className="gallery">
            {photos.map((photo) => (
              <button key={photo.id} type="button" className="gallery__item" onClick={() => setViewing(photo.id)}>
                <span className="gallery__frame">
                  <img
                    src={photo.thumbnailUrl}
                    alt={photo.description ?? `Foto de ${item.name}`}
                    loading="lazy"
                    onError={() => {
                      if (Date.parse(photo.urlsExpireAt) <= Date.now()) onExpired()
                    }}
                  />
                  {photo.isPrimary && (
                    <span className="gallery__star">
                      <Icon name="star" size={12} /> Principal
                    </span>
                  )}
                </span>
                <span className="gallery__meta">
                  <strong>{photo.reviewedOn ? `Revisión ${formatDate(photo.reviewedOn)}` : formatDate(photo.uploadedAt.slice(0, 10))}</strong>
                  {photo.description && <span className="muted truncate"> · {photo.description}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={!!current}
        onClose={() => setViewing(null)}
        title={item.name}
        description={current?.description ?? undefined}
        size="lg"
      >
        {current && (
          <PhotoView
            key={current.id}
            photo={current}
            canEdit={canEdit}
            lastRequired={required && item.batches > 0 && photos.length === 1}
            onClose={() => setViewing(null)}
          />
        )}
      </Dialog>
    </section>
  )
}

function PhotoView({
  photo,
  canEdit,
  lastRequired,
  onClose,
}: {
  photo: InventoryPhoto
  canEdit: boolean
  /** Única foto de una herramienta o equipo con ingresos: no se borra. */
  lastRequired: boolean
  onClose(): void
}) {
  const toast = useToast()
  const setPrimary = useSetPrimaryItemPhoto()
  const update = useUpdateItemPhoto()
  const remove = useDeleteItemPhoto()
  const [description, setDescription] = useState(photo.description ?? '')
  const [confirm, setConfirm] = useState(false)

  return (
    <div className="viewer">
      <img
        className="viewer__image"
        src={photo.url}
        alt={photo.description ?? 'Foto del artículo'}
        width={photo.width}
        height={photo.height}
        style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
      />
      <div className="stack">
        {photo.isPrimary && (
          <Badge tone="accent">
            <Icon name="star" size={12} /> Foto principal
          </Badge>
        )}
        <dl className="data-list" style={{ gridTemplateColumns: '1fr' }}>
          {photo.reviewedOn && <DataItem label="Revisión" value={formatDate(photo.reviewedOn)} />}
          <DataItem
            label="Subida"
            value={`${photo.uploadedBy ? `${photo.uploadedBy.name} · ` : ''}${formatDateTime(photo.uploadedAt)}`}
          />
          <DataItem label="Archivo" value={`${photo.width} × ${photo.height} px · ${formatBytes(photo.sizeBytes)}`} />
        </dl>
        {canEdit && (
          <form
            className="stack stack--sm"
            onSubmit={(e) => {
              e.preventDefault()
              update.mutate(
                { id: photo.id, description: description.trim() || null },
                {
                  onSuccess: () => toast.show('Descripción guardada'),
                  onError: (err) => toast.show(getErrorMessage(err), 'error'),
                },
              )
            }}
          >
            <TextField
              label="Descripción"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              loading={update.isPending}
              disabled={description.trim() === (photo.description ?? '')}
            >
              Guardar descripción
            </Button>
          </form>
        )}
        <div className="stack stack--sm">
          <a className="btn btn--secondary btn--sm" href={photo.downloadUrl} download={photo.originalName}>
            <Icon name="download" size={16} /> Descargar original
          </a>
          {canEdit && !photo.isPrimary && (
            <Button
              variant="secondary"
              size="sm"
              icon="star"
              loading={setPrimary.isPending}
              onClick={() =>
                setPrimary.mutate(photo.id, {
                  onSuccess: () => toast.show('Ahora es la foto principal'),
                  onError: (err) => toast.show(getErrorMessage(err), 'error'),
                })
              }
            >
              Marcar como principal
            </Button>
          )}
          {canEdit && (
            <Button
              variant="ghost"
              size="sm"
              icon="trash"
              disabled={lastRequired}
              title={lastRequired ? 'Es la única foto: suba otra antes de eliminarla' : undefined}
              onClick={() => {
                remove.reset()
                setConfirm(true)
              }}
            >
              Eliminar foto
            </Button>
          )}
          {lastRequired && canEdit && (
            <small className="muted">Es la única foto: suba otra antes de eliminarla.</small>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Eliminar foto"
        message={photo.reviewedOn ? 'La revisión queda registrada, pero sin foto.' : 'Se eliminará la foto del artículo.'}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        error={remove.isError ? getErrorMessage(remove.error) : null}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(photo.id, {
            onSuccess: () => {
              toast.show('Foto eliminada')
              setConfirm(false)
              onClose()
            },
          })
        }
      />
    </div>
  )
}
