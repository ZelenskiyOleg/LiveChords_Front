import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'

function tourSteps(mode, expanded) {
  const version = mode === 'cover' || mode === 'translation'
  return [
    ['.editor-title-field', 'Название песни', 'Введите название так, как оно должно выглядеть в каталоге. Чтобы повторить обучение, нажмите «?» рядом с кнопкой сохранения.'],
    ['.music-settings', 'Исполнитель', 'Выберите исполнителя из списка.'],
    !version && ['.editor-musical-key', 'Тональность, темп и размер', 'Выберите тональность, укажите темп в ударах в минуту и размер такта.'],
    ['.editor-mode-bar', 'Режим редактора', 'Для ввода по строкам выберите «Визуальный». Для готовой разметки есть ChordPro. Кавер и перевод можно связать с оригиналом.'],
    version && ['.editor-original', 'Оригинал песни', 'Найдите исходную песню и выберите её из результатов поиска. Проверьте, что открыт нужный текст.'],
    !version && ['.editor-toolbar .editor-toolbar-group', 'Аккорды и импорт', 'Поставьте курсор в нужное место строки и нажмите «Аккорд». Если песня уже записана в формате ChordPro, загрузите файл через «Импорт».'],
    mode === 'chordpro' && ['.chordpro-editor-label', 'Разметка ChordPro', 'Введите текст и ставьте аккорды в квадратных скобках перед нужными слогами. Например, [Am]Вечер.'],
    mode === 'visual' && ['.composition-heading', 'Секции', 'Нажмите «+ Секция», чтобы добавить куплет, припев или другую часть песни.'],
    mode === 'visual' && ['.editor-sections', 'Слова песни', 'Раскройте секцию стрелкой и введите первую строку. Нажмите Enter, чтобы добавить следующую.'],
    mode === 'visual' && ['.composition-column', 'Порядок исполнения', 'Перетаскивайте строки вверх или вниз. Чтобы повторить припев, наведите на него и нажмите значок копирования.'],
    expanded && !version
      ? ['.editor-history-controls', 'Свойства песни', 'Сверните расширенный режим правой кнопкой панели. В свойствах выберите язык, добавьте обложку и укажите альбом.']
      : ['.editor-release', 'Свойства песни', 'Выберите язык песни. Здесь же можно загрузить обложку, указать год и выбрать альбом. Галочка в поле альбома откроет форму создания нового.'],
    (!expanded || version) && ['.editor-audio-tour', 'Медиа', 'Раскройте нужный раздел, чтобы прикрепить аудиозапись, добавить видео или ссылки на музыкальные сервисы.'],
    ['.editor-header-actions', 'Предпросмотр и сохранение', 'Проверьте карточку песни в «Предпросмотре». Когда всё будет готово, нажмите «Сохранить». Завершение обучения не сохраняет песню.'],
  ].filter(Boolean)
}

export default function EditorTour({ profileId, mode, expanded }) {
  const key = `livechords.editor.tour.${profileId}`
  const trigger = useRef(null)
  const [index, setIndex] = useState(() => {
    try { return localStorage.getItem(key) ? null : 0 } catch { return null }
  })
  const steps = tourSteps(mode, expanded)
  const [selector, title, text] = steps[index] ?? []
  const last = index === steps.length - 1

  useEffect(() => {
    if (!selector) return
    const field = trigger.current.closest('main').querySelector(selector)
    if (!field) return
    try { localStorage.setItem(key, '1') } catch { /* Ручной запуск доступен без хранилища. */ }
    field.classList.add('editor-tour-target')
    function position() {
      const rect = field.getBoundingClientRect()
      window.scrollBy({ top: rect.top - Math.max(90, (window.innerHeight - 230 - rect.height) / 2), behavior: 'instant' })
    }
    const frame = requestAnimationFrame(position)
    window.addEventListener('resize', position)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', position)
      field.classList.remove('editor-tour-target')
    }
  }, [selector, key])

  function close() {
    setIndex(null)
    trigger.current?.focus({ preventScroll: true })
  }

  return <>
    <Button ref={trigger} isIconOnly variant="bordered" aria-label="Обучение работе с редактором" onPress={() => setIndex(0)}>?</Button>
    <Modal isOpen={Boolean(selector)} onClose={close} placement="bottom" backdrop="transparent" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader className="flex-col gap-1" aria-live="polite">
          <small className="text-default-500">Шаг {index + 1} из {steps.length}</small>
          {title}
        </ModalHeader>
        <ModalBody aria-live="polite">{text}</ModalBody>
        <ModalFooter className="gap-1">
          {!last && <Button size="sm" variant="light" className="mr-auto" onPress={close}>Пропустить</Button>}
          {index > 0 && <Button size="sm" variant="flat" onPress={() => setIndex(index - 1)}>Назад</Button>}
          <Button size="sm" color="primary" onPress={last ? close : () => setIndex(index + 1)}>{last ? 'Завершить' : 'Далее'}</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  </>
}
