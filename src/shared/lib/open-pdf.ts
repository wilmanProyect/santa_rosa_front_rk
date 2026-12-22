import type { DownloadedFile } from '@/shared/api/http-client'
import { saveBlob } from './download'

/**
 * Abre un PDF del backend en una pestaña nueva (exige el token: no sirve un enlace directo).
 * Hay que llamarla directamente desde el clic: la pestaña se abre antes de pedir el archivo
 * para que el navegador no la bloquee. Si igual la bloquea, el archivo se descarga.
 */
export async function openPdf<T extends DownloadedFile>(load: () => Promise<T>, fallbackName: string): Promise<T> {
  const tab = window.open('', '_blank')
  try {
    const file = await load()
    if (tab && !tab.closed) {
      const url = URL.createObjectURL(file.blob)
      tab.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } else {
      saveBlob(file.blob, file.fileName ?? fallbackName)
    }
    return file
  } catch (err) {
    tab?.close()
    throw err
  }
}
