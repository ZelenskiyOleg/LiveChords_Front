import { Button, Input, Modal, ModalContent, ModalHeader } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { createArtist, updateArtist, validateArtistPhotos } from '../api/artists.js'
import '../styles/artist-form.css'
import ArtistPhoto from './ArtistPhoto.jsx'

const groups = [
  { key: 'mainPhotos', title: 'Основные фотографии', hint: 'Портреты для карточки и списка исполнителей.' },
  { key: 'backgroundPhotos', title: 'Фоновые фотографии', hint: 'Изображения для обложки исполнителя.' },
]

export default function ArtistFormDialog({ open, onClose, onCreated, session, artist = null }) {
  const dialog = useRef(null)
  const sending = useRef(false)
  const previews = useRef(new Set())
  const [name, setName] = useState(artist?.name ?? '')
  const initialRetained = () => ({ mainPhotos: artist?.mainPhotoUrls ?? [], backgroundPhotos: artist?.backgroundPhotoUrls ?? [] })
  const [retained, setRetained] = useState(initialRetained)
  const retainedCount = retained.mainPhotos.length + retained.backgroundPhotos.length
  const editing = Boolean(artist)
  const [photos, setPhotos] = useState({ mainPhotos: [], backgroundPhotos: [] })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  function reset() {
    previews.current.forEach(url => URL.revokeObjectURL(url))
    previews.current.clear()
    setName(artist?.name ?? '')
    setRetained(initialRetained())
    setPhotos({ mainPhotos: [], backgroundPhotos: [] })
    setErrors({})
  }
  useEffect(() => {
    const urls = previews.current
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [])

  function close() {
    if (sending.current) return
    reset()
    onClose()
  }
  function addPhotos(key, files) {
    if (!files.length) return
    const next = { ...photos, [key]: [...photos[key].map(item => item.file), ...files] }
    const error = validateArtistPhotos(
      key === 'mainPhotos' ? next.mainPhotos : photos.mainPhotos.map(item => item.file),
      key === 'backgroundPhotos' ? next.backgroundPhotos : photos.backgroundPhotos.map(item => item.file),
      retainedCount,
    )
    setErrors(current => ({ ...current, [key]: error, submit: '' }))
    if (error) return
    const additions = files.map(file => {
      const url = URL.createObjectURL(file)
      previews.current.add(url)
      return { file, url }
    })
    setPhotos(current => ({ ...current, [key]: [...current[key], ...additions] }))
  }
  function removePhoto(key, item) {
    URL.revokeObjectURL(item.url)
    previews.current.delete(item.url)
    setPhotos(current => ({ ...current, [key]: current[key].filter(photo => photo !== item) }))
    setErrors(current => ({ ...current, mainPhotos: '', backgroundPhotos: '', submit: '' }))
  }
  async function submit(event) {
    event.preventDefault()
    if (sending.current) return
    const nameError = !name.trim() || Array.from(name.trim()).length > 200 ? 'Введите имя длиной от 1 до 200 символов.' : ''
    const uploadError = validateArtistPhotos(photos.mainPhotos.map(item => item.file), photos.backgroundPhotos.map(item => item.file), retainedCount)
    setErrors({ name: nameError, mainPhotos: uploadError })
    if (nameError || uploadError) {
      if (nameError) dialog.current?.querySelector('#artist-name')?.focus()
      return
    }
    if (!(editing ? session?.isSuperAdmin : session?.canPrepare) || !session.csrfToken) {
      setErrors({ submit: editing ? 'Редактировать исполнителя может только суперадминистратор.' : 'Для создания исполнителя войдите в аккаунт с правом подготовки материалов.' })
      return
    }
    sending.current = true
    setSaving(true)
    try {
      const values = { name, mainPhotos: photos.mainPhotos.map(item => item.file), backgroundPhotos: photos.backgroundPhotos.map(item => item.file) }
      if (editing) {
        values.retainedMainPhotoIds = retained.mainPhotos.map(url => url.split('/').pop())
        values.retainedBackgroundPhotoIds = retained.backgroundPhotos.map(url => url.split('/').pop())
      }
      const saved = editing ? await updateArtist(artist.id, values, session.csrfToken) : await createArtist(values, session.csrfToken)
      reset()
      onCreated(saved)
    } catch (error) {
      setErrors({ [error.code === 'invalid_artist_name' ? 'name' : 'submit']: error.message })
    } finally {
      sending.current = false
      setSaving(false)
    }
  }

  return <Modal isOpen={open} onClose={close} isDismissable={false} isKeyboardDismissDisabled={saving}
    hideCloseButton classNames={{ backdrop: 'artist-form-backdrop' }}>
    <ModalContent ref={dialog} className="artist-form-dialog"
      aria-describedby="artist-form-description">
    <form onSubmit={submit} noValidate aria-busy={saving}>
      <ModalHeader as="header" className="artist-form-heading">
        <div><h2>{editing ? 'Редактировать исполнителя' : 'Добавить исполнителя'}</h2><p id="artist-form-description">{editing ? 'Измените имя, добавьте или удалите фотографии.' : 'Укажите имя и при желании добавьте фотографии.'}</p></div>
        <Button data-ui-plain type="button" className="artist-icon-button" aria-label="Закрыть форму исполнителя" isDisabled={saving} onClick={close}><X size={20} /></Button>
      </ModalHeader>
      <div className="artist-form-body">
        <div className="artist-name-field">
          <label htmlFor="artist-name">Имя исполнителя <span aria-hidden="true">*</span></label>
          <Input classNames={{ inputWrapper: "ui-field-frame" }} id="artist-name" name="name" autoFocus autoComplete="organization" isRequired value={name} isDisabled={saving} placeholder="Например, Моя группа" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'artist-name-error' : 'artist-name-hint'} onChange={event => { setName(event.target.value); setErrors(current => ({ ...current, name: '' })) }} />
          {errors.name ? <p id="artist-name-error" className="form-error" role="alert">{errors.name}</p> : <p id="artist-name-hint" className="artist-form-hint">Обязательное поле. От 1 до 200 символов.</p>}
        </div>
        <p className="artist-form-hint">JPEG, PNG или WebP. До 10 МиБ на файл, 50 МиБ и 20 фотографий суммарно.</p>
        <div className="artist-upload-columns">
          {groups.map(({ key, title, hint }) => <fieldset key={key} className={`artist-upload-group ${key}`} disabled={saving}>
            <legend>{title}</legend><p className="artist-form-hint" id={`${key}-hint`}>{hint}</p>
            <div className="artist-photo-previews">
              {retained[key].map((url, index) => <div className="artist-photo-preview" key={url}>
                <ArtistPhoto src={url} alt={`${title}, сохранённое фото ${index + 1}`} className="artist-retained-photo" />
                <Button data-ui-plain type="button" className="artist-photo-remove" aria-label={`Удалить сохранённое фото ${index + 1}, ${title.toLowerCase()}`} onClick={() => { setRetained(current => ({ ...current, [key]: current[key].filter(value => value !== url) })); setErrors({}) }}><X size={14} /></Button>
              </div>)}
              {photos[key].map((item, index) => <div className="artist-photo-preview" key={item.url}>
                <img src={item.url} alt={`${title}: ${item.file.name}`} />
                <Button data-ui-plain type="button" className="artist-photo-remove" aria-label={`Удалить ${item.file.name}, ${title.toLowerCase()}, фото ${index + 1}`} onClick={() => removePhoto(key, item)}><X size={14} /></Button>
              </div>)}
            </div>
            <input id={`${key}-input`} type="file" multiple accept="image/jpeg,image/png,image/webp" className="artist-file-input" aria-label={`Выбрать ${title.toLowerCase()}`} aria-describedby={`${key}-hint${errors[key] ? ` ${key}-error` : ''}`} aria-invalid={Boolean(errors[key])} onChange={event => { addPhotos(key, Array.from(event.target.files ?? [])); event.target.value = '' }} />
            <Button data-ui-plain type="button" className="artist-upload-button" aria-label={`Добавить ${title.toLowerCase()}`} onClick={() => document.getElementById(`${key}-input`).click()}><ImagePlus size={19} />Добавить фотографии</Button>
            {errors[key] && <p id={`${key}-error`} className="form-error" role="alert">{errors[key]}</p>}
          </fieldset>)}
        </div>
        {errors.submit && <p className="form-error" role="alert">{errors.submit}</p>}
      </div>
      <footer className="artist-form-actions"><span role="status">{saving ? editing ? 'Сохраняем изменения…' : 'Создаём исполнителя…' : ''}</span><Button data-ui-plain type="button" className="artist-cancel-button" isDisabled={saving} onClick={close}>Отмена</Button><Button data-ui-plain type="submit" className="primary-button" isDisabled={saving}>{saving ? 'Сохранение…' : editing ? 'Сохранить изменения' : 'Создать исполнителя'}</Button></footer>
    </form>
  </ModalContent>
  </Modal>
}
