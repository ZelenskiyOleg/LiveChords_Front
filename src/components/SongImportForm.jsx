import { Button, Link } from '@heroui/react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createImportSubmission, previewImport, validateImportArchive } from '../api/drafts.js'

export default function SongImportForm({ session, fileInputRef }) {
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [submitImport] = useState(() => createImportSubmission(previewImport))
  const busy = useRef(false)
  const localFileRef = useRef(null)
  const archiveInput = fileInputRef ?? localFileRef
  const editorUrl = (result, track) => `/editor?importId=${encodeURIComponent(result.report.importId)}&track=${track.index}`

  async function submit(event) {
    event.preventDefault()
    if (busy.current) return
    const validation = validateImportArchive(file)
    if (validation) { setError(validation); return }
    if (!session?.canPrepare || !session.csrfToken) {
      setError('Для импорта войдите в аккаунт с правом подготовки материалов.')
      return
    }
    busy.current = true
    setSending(true)
    setError('')
    setPreview(null)
    try {
      const result = await submitImport(file, session.csrfToken)
      setPreview(result)
      if (result.tracks.length === 1) navigate(editorUrl(result, result.tracks[0]))
    } catch (cause) {
      setError(cause.message)
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  return <section aria-labelledby="song-import-title">
    <h2 id="song-import-title">Импорт песен из ZIP</h2>
    <p>Архив заполнит форму редактирования. Песня будет опубликована только после нажатия «Сохранить» в редакторе.</p>
    <form onSubmit={submit} aria-busy={sending}>
      <p><label htmlFor="song-import-archive">ZIP-архив, не более 50 МиБ</label></p>
      <Button data-ui-plain className="text-button" type="button" isDisabled={sending} onClick={() => archiveInput.current?.click()}>Выбрать ZIP</Button>
      <p>{file ? file.name : 'Файл не выбран.'}</p>
      <input ref={archiveInput} hidden id="song-import-archive" type="file" accept=".zip,application/zip,application/x-zip-compressed" disabled={sending} aria-describedby="song-import-hint" onChange={event => {
        const selected = event.target.files?.[0] ?? null
        setFile(selected)
        setPreview(null)
        setError(validateImportArchive(selected))
      }} />
      <p id="song-import-hint">Проверьте текст, аккорды и вложения перед сохранением.</p>
      <Button data-ui-plain className="primary-button" type="submit" isDisabled={sending || !file || !session?.canPrepare || !session.csrfToken}>{sending ? 'Подготовка архива…' : 'Загрузить в редактор'}</Button>
      {sending && <p role="status">Проверяем архив и аудио. Песни пока не публикуются.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
    {preview && <section aria-labelledby="song-import-result">
      <h3 id="song-import-result">Песни подготовлены для редактирования</h3>
      <p>Ничего не опубликовано. Откройте нужную песню и сохраните её в редакторе.</p>
      <ul>{preview.tracks.map(track => <li key={track.index}><Link href={editorUrl(preview, track)}>{track.song.title} — открыть редактор</Link></li>)}</ul>
      {preview.report.warnings.length > 0 && <p>В архиве есть предупреждения по аккордам. Они будут показаны в редакторе.</p>}
    </section>}
  </section>
}
