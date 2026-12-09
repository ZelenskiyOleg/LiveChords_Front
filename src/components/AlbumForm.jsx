import { Button, Checkbox, Input, Link } from '@heroui/react'
import { useId, useRef, useState } from 'react'
import { ALBUM_COVER_TYPES, createAlbum, saveAlbumCover, validateAlbumCover } from '../api/albums.js'
import AlbumPicker from './AlbumPicker.jsx'

export default function AlbumForm({ session, album, onCoverSaved, onPrepare, initial }) {
  const titleId = useId()
  const sending = useRef(false)
  const coverInput = useRef(null)
  const [artist, setArtist] = useState(initial?.artist ?? null)
  const [cover, setCover] = useState(initial?.cover ?? null)
  const [formKey, setFormKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(null)
  const [pendingCover, setPendingCover] = useState(null)
  const [error, setError] = useState('')
  const coverOnly = Boolean(album || pendingCover)
  const draft = initial?.album
  const heading = album ? 'Обложка альбома' : 'Создать альбом'

  async function submit(event) {
    event.preventDefault()
    if (sending.current || !session.canPrepare || !session.csrfToken) return
    const form = new FormData(event.currentTarget)
    setSaved(null)
    setError('')

    if (cover || coverOnly) {
      const validation = validateAlbumCover(cover)
      if (validation) {
        setError(validation)
        return
      }
    }

    let values
    if (!coverOnly) {
      const title = form.get('title').trim()
      const label = String(form.get('label') ?? '').trim() || null
      const releaseYear = Number(form.get('releaseYear'))
      if (!artist || !title) {
        setError('Укажите название и исполнителя.')
        return
      }
      if (!Number.isInteger(releaseYear) || releaseYear < 1 || releaseYear > 9999) {
        setError('Укажите год выхода от 1 до 9999.')
        return
      }
      values = {
        title, label, artistId: artist.id,
        releaseYear,
        isSingle: form.has('isSingle'),
        songIds: [],
      }
    }

    if (onPrepare) {
      onPrepare({ album: values, cover, artist })
      return
    }

    sending.current = true
    setSaving(true)
    try {
      const target = album ?? pendingCover ?? await createAlbum(values, session.csrfToken)
      if (cover) {
        if (!album) setPendingCover(target)
        await saveAlbumCover(target.id, cover, session.csrfToken)
      }
      setSaved(target)
      setPendingCover(null)
      setCover(null)
      setArtist(null)
      setFormKey(value => value + 1)
      if (album) onCoverSaved?.()
    } catch (failure) {
      setError(failure.message)
    } finally {
      sending.current = false
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby={onPrepare ? undefined : titleId}>
      {!onPrepare && <h3 id={titleId}>{heading}</h3>}
      {pendingCover && <p role="status">Альбом создан. <Link href={`/album/${pendingCover.id}`}>Открыть «{pendingCover.title}»</Link></p>}
      <form key={formKey} className="grid max-w-lg gap-4" onSubmit={submit}>
        {!coverOnly && <>
          <Input name="title" label="Название альбома" defaultValue={draft?.title} maxLength={200} isRequired isDisabled={saving} />
          <Input name="releaseYear" label="Год выхода" defaultValue={draft ? String(draft.releaseYear) : undefined} type="number" min={1} max={9999} step={1} labelPlacement="outside" isRequired isDisabled={saving} />
          <AlbumPicker artist required selected={artist} onSelect={setArtist} disabled={saving} />
          <Input name="label" label="Лейбл" defaultValue={draft?.label} maxLength={200} isDisabled={saving} />
          <Checkbox name="isSingle" defaultSelected={draft?.isSingle} isDisabled={saving}>Сингл</Checkbox>
        </>}
        <Input ref={coverInput} type="file" label="Обложка альбома" labelPlacement="outside" accept={ALBUM_COVER_TYPES}
          description={cover ? cover.name : 'JPEG, PNG, WebP или GIF, до 10 МиБ'}
          onChange={event => setCover(event.target.files?.[0] ?? null)} isDisabled={saving} />
        {onPrepare && cover && <Button type="button" variant="light" onPress={() => {
          setCover(null)
          if (coverInput.current) coverInput.current.value = ''
        }}>Убрать обложку</Button>}
        <Button type="submit" color="primary" isLoading={saving} isDisabled={!session.csrfToken || (coverOnly && !cover)}>
          {coverOnly ? 'Загрузить обложку' : onPrepare ? 'Добавить при публикации' : 'Создать альбом'}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">{album ? 'Обложка обновлена.' : <>Альбом создан. <Link href={`/album/${saved.id}`}>Открыть «{saved.title}»</Link></>}</p>}
    </section>
  )
}
