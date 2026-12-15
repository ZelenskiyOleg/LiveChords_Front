import { useRef, useState } from 'react'
import { Button, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Progress } from '@heroui/react'
import { Replace, Trash2, Upload } from 'lucide-react'
import { demoMode, fileSize, validateTracks } from '../api/multitracks.js'

export default function MultitrackForm({ song, item, api, onClose, onSaved }) {
  const [name, setName] = useState(item?.name ?? '')
  const [key, setKey] = useState((item ?? song).musicalKey ?? '')
  const [bpm, setBpm] = useState(String((item ?? song).bpm ?? ''))
  const [tracks, setTracks] = useState(item?.tracks ?? [])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const picker = useRef(null)
  const replace = useRef(null)
  const title = item ? 'Редактировать мультитрек' : 'Добавить мультитрек'

  function choose(index = null) {
    replace.current = index
    picker.current.multiple = index === null
    picker.current.click()
  }

  function add(files, index = null) {
    if (busy || !files.length) return
    const next = [...tracks]
    next.splice(index ?? next.length, index === null ? 0 : 1,
      ...Array.from(files, file => ({ file, name: file.name, size: file.size })))
    const message = validateTracks(next, 0)
    setError(message)
    if (!message) setTracks(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('Укажите название аранжировки.')
    if (bpm && (!Number.isFinite(+bpm) || +bpm <= 0)) return setError('Укажите положительный BPM.')
    const message = validateTracks(tracks)
    if (message) return setError(message)
    setBusy(true)
    setError('')
    setProgress(null)
    try {
      await api.save({ id: item?.id, name: name.trim(), musicalKey: key.trim(), bpm: bpm ? +bpm : null, tracks }, setProgress)
      onSaved(item ? 'Изменения сохранены' : 'Мультитрек добавлен')
    } catch (cause) {
      setError(cause?.message === 'upload' ? 'Не удалось загрузить файлы.' : demoMode
        ? 'Не удалось сохранить файлы. Проверьте свободное место в браузере.' : 'Не удалось сохранить мультитрек.')
      setBusy(false)
    }
  }

  return <Modal isOpen onClose={onClose} isDismissable={!busy} isKeyboardDismissDisabled={busy} hideCloseButton={busy} scrollBehavior="inside" size="xl">
    <ModalContent>
      <ModalHeader>{title}</ModalHeader>
      <ModalBody>
        <form id="multitrack-form" className="mt-stack" onSubmit={submit}>
          <Input autoFocus isRequired label="Название аранжировки" value={name} onValueChange={setName} isDisabled={busy} />
          <div className="mt-fields">
            <Input label="Тональность" value={key} onValueChange={setKey} isDisabled={busy} />
            <Input label="BPM" type="number" step="any" value={bpm} onValueChange={setBpm} isDisabled={busy} />
          </div>
          <input hidden ref={picker} type="file" accept=".wav,.mp3,.flac" onChange={event => {
            add(event.target.files, replace.current)
            event.target.value = ''
          }} />
          <Button variant="bordered" className="mt-drop" isDisabled={busy} onPress={() => choose()}
            onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); add(event.dataTransfer.files) }}>
            <Upload size={18} /> Выберите или перетащите файлы
          </Button>
          <small>WAV, FLAC, MP3 · 2–48 дорожек · до 512 МиБ каждая и 4 ГиБ суммарно</small>
          <strong>Дорожек: {tracks.length} · {fileSize(tracks.reduce((sum, t) => sum + t.size, 0))}</strong>
          {tracks.map((t, i) => <div className="mt-row" key={i}>
            <span>{t.name} · {fileSize(t.size)}</span>
            <Button isIconOnly size="sm" variant="light" aria-label={'Заменить ' + t.name} isDisabled={busy} onPress={() => choose(i)}><Replace size={16} /></Button>
            <Button isIconOnly size="sm" variant="light" aria-label={'Убрать ' + t.name} isDisabled={busy} onPress={() => {
              setTracks(tracks.filter((_, n) => n !== i))
              setError('')
            }}><Trash2 size={16} /></Button>
          </div>)}
        </form>
      </ModalBody>
      <ModalFooter className="mt-footer">
        {demoMode && <small>Деморежим · Сохранение только в этом браузере</small>}
        {busy && <Progress aria-label="Сохранение" isIndeterminate={progress == null} value={progress ?? 0} />}
        {error && <p role="alert">{error}</p>}
        <Button variant="light" isDisabled={busy} onPress={onClose}>Отмена</Button>
        <Button color="primary" type="submit" form="multitrack-form" isLoading={busy}>{item ? 'Сохранить' : title}</Button>
      </ModalFooter>
    </ModalContent>
  </Modal>
}
