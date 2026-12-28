import { useRef, useState, type FormEvent } from 'react'
import { getErrorMessage } from '@/shared/api/api-error'
import { formatBytes, formatDate, nullable, todayIso } from '@/shared/lib/format'
import { Alert, Button, Dialog, SelectField, TextAreaField, TextField, useToast } from '@/shared/ui'
import { inventoryApi } from '../api/inventory.api'
import { useCreateReview, useResponsibles } from '../hooks/useInventory'
import { formatQuantity } from '../lib/inventory'
import {
  CONDITION_LABELS,
  CONDITIONS,
  ITEM_PHOTO_MAX_BYTES,
  MAX_ITEM_PHOTOS,
  PHOTO_TYPES,
  type AssetCondition,
  type InventoryBatch,
  type InventoryItemDetail,
  type InventoryPhoto,
} from '../types/inventory.types'

interface ReviewFormDialogProps {
  open: boolean
  item: InventoryItemDetail
  batch: InventoryBatch
  onClose(): void
}

/** Revisión del estado de un ingreso: qué se encontró, quién la tiene, observaciones y foto. */
export function ReviewFormDialog({ open, item, batch, onClose }: ReviewFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar revisión"
      description={
        <>
          <strong>{item.name}</strong> · ingreso del {formatDate(batch.receivedOn)}
          {batch.batchNumber && ` · serie ${batch.batchNumber}`} · {formatQuantity(batch.remaining, item.unit)}
        </>
      }
      size="md"
      bare
    >
      <ReviewForm key={batch.id} item={item} batch={batch} onDone={onClose} />
    </Dialog>
  )
}

function ReviewForm({ item, batch, onDone }: { item: InventoryItemDetail; batch: InventoryBatch; onDone(): void }) {
  const toast = useToast()
  const save = useCreateReview()
  const responsibles = useResponsibles()
  const inputRef = useRef<HTMLInputElement>(null)
  const [reviewedOn, setReviewedOn] = useState(todayIso())
  const [condition, setCondition] = useState<AssetCondition>(batch.condition ?? 'GOOD')
  const [responsible, setResponsible] = useState(batch.responsible ?? '')
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<InventoryPhoto | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const full = item.photoList.length >= MAX_ITEM_PHOTOS

  async function pick(file: File | undefined) {
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return setError('La foto debe ser JPG, PNG o WEBP.')
    if (file.size > ITEM_PHOTO_MAX_BYTES) return setError('La foto no puede pasar de 15 MB.')
    setError(null)
    setUploading(true)
    try {
      // La foto queda en el artículo; la revisión la toma por su id.
      setPhoto(await inventoryApi.uploadPhoto(item.id, file))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!reviewedOn) return setError('Indique la fecha de la revisión.')
    if (reviewedOn > todayIso()) return setError('La fecha de la revisión no puede ser futura.')
    if (reviewedOn < batch.receivedOn) {
      return setError(`El ingreso es del ${formatDate(batch.receivedOn)}: la revisión no puede ser anterior.`)
    }
    setError(null)
    save.mutate(
      {
        batchId: batch.id,
        body: {
          reviewedOn,
          condition,
          responsible: nullable(responsible),
          notes: nullable(notes),
          ...(photo && { photoId: photo.id }),
        },
      },
      {
        onSuccess: () => {
          toast.show('Revisión registrada')
          onDone()
        },
      },
    )
  }

  return (
    <form className="dialog__form" onSubmit={handleSubmit} noValidate>
      <div className="dialog__body">
        {(error || save.isError) && <Alert tone="error">{error ?? getErrorMessage(save.error)}</Alert>}
        <div className="grid-2">
          <TextField
            label="Fecha de la revisión"
            type="date"
            required
            min={batch.receivedOn}
            max={todayIso()}
            value={reviewedOn}
            onChange={(e) => setReviewedOn(e.target.value)}
          />
          <SelectField
            label="Estado encontrado"
            required
            value={condition}
            onChange={(e) => setCondition(e.target.value as AssetCondition)}
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          label="Responsable"
          maxLength={120}
          list="inv-review-responsibles"
          placeholder="Quién la tiene a cargo"
          hint="Vacío: sin responsable."
          value={responsible}
          onChange={(e) => setResponsible(e.target.value)}
        />
        <datalist id="inv-review-responsibles">
          {responsibles.data?.map((r) => <option key={r} value={r} />)}
        </datalist>
        <TextAreaField
          label="Observaciones"
          maxLength={500}
          rows={3}
          placeholder="Qué se revisó, qué falla, qué se reparó"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="field">
          <label>Foto de la revisión</label>
          <div className="row">
            {photo && (
              <span className="small row" style={{ gap: 8 }}>
                <img src={photo.thumbnailUrl} alt="" width={48} height={48} style={{ objectFit: 'cover', borderRadius: 6 }} />
                <span>
                  <strong>{photo.originalName}</strong> <span className="muted">({formatBytes(photo.sizeBytes)})</span>
                </span>
              </span>
            )}
            {!photo && (
              <Button
                size="sm"
                variant="secondary"
                icon="camera"
                loading={uploading}
                disabled={full}
                onClick={() => inputRef.current?.click()}
              >
                Adjuntar foto
              </Button>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            hidden
            accept={PHOTO_TYPES.join(',')}
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <small className="field__hint">
            {full
              ? `El artículo ya tiene ${MAX_ITEM_PHOTOS} fotos: elimine alguna para adjuntar otra.`
              : 'Opcional. Queda también en las fotos del artículo.'}
          </small>
        </div>
      </div>
      <footer className="dialog__footer">
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending} disabled={uploading}>
          Registrar revisión
        </Button>
      </footer>
    </form>
  )
}
