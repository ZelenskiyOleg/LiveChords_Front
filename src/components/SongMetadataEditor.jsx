import { X } from 'lucide-react'
import { CalendarDate } from '@internationalized/date'
import { Button, DatePicker, HeroUIProvider, Input, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Textarea } from '@heroui/react'
import { useRef, useState } from 'react'
import { ThemeSelect } from './ThemeCatalog.jsx'
import { useThemeCatalog, metadataThemeNames } from '../api/themes.js'
import { getPublic } from '../api/public.js'
import { METADATA_LABELS, metadataFields, metadataFromFields, metadataPatch, draftPayload, displayMetadata } from '../api/songInformation.js'
import { openMetadataDraft, saveMetadataDraft, getMetadataDraft, resetMetadataDraft, submitMetadataDraft, compareMetadataSubmission, approveMetadataSubmission } from '../api/drafts.js'

const editorMetadataLabels = { ...METADATA_LABELS, releaseYear: 'Год выпуска' }

export default function SongMetadataEditor({ renderMetadata, songId, session, fields, onChange, hasOtherChanges = () => false, disabled = false }) {
  const catalog = useThemeCatalog()
  const [draft, setDraft] = useState(null)
  const [pickedReleaseDate, setPickedReleaseDate] = useState(null)
  const [values, setValues] = useState(() => fields ?? metadataFields())
  const [submission, setSubmission] = useState('')
  const [comparison, setComparison] = useState(null)
  const [remoteDraft, setRemoteDraft] = useState(null)
  const [finished, setFinished] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(null)
  const lock = useRef(false)
  const current = songId ? values : fields ?? values
  const releaseYear = Number(current.releaseYear)
  const releaseDate = Number.isInteger(releaseYear) && releaseYear >= 1 && releaseYear <= 9999
    ? (pickedReleaseDate?.year === releaseYear ? pickedReleaseDate : new CalendarDate(releaseYear, 1, 1))
    : null
  const dirty = Boolean(draft && JSON.stringify(values) !== JSON.stringify(metadataFields(draft.proposal.metadata)))
  const canWrite = Boolean(session?.canPrepare && session.csrfToken && session.adminActive)
  const canApprove = Boolean(session?.canModerate && session.csrfToken && session.adminActive)

  const fieldsDisabled = busy || disabled || Boolean(pending) || (Boolean(songId) && (!canWrite || finished || Boolean(submission)))
  const showValue = (metadata, key) => displayMetadata(key === 'themes' ? metadataThemeNames(metadata, catalog.items) : metadata?.[key])

  function accept(next) {
    setDraft(next)
    setPickedReleaseDate(null)
    setRemoteDraft(null)
    setValues(metadataFields(next.proposal.metadata))
  }
  async function action(run) {
    if (lock.current || disabled) return
    lock.current = true; setBusy(true); setError(''); setMessage('')
    try { await run() } catch (cause) {
      setError(cause.status === 409
        ? 'Конфликт версии или состояния заявки. Ввод сохранён. Проверьте актуальные данные; автоматическая перезапись не выполняется.'
        : cause.message)
    } finally { lock.current = false; setBusy(false) }
  }
  async function send(operation) {
    // Тело и UUID заморожены до завершения логической операции.
    setPending(operation)
    const result = await operation.run(operation.body, operation.key)
    if (operation.type === 'submit') {
      setSubmission(result.id); setComparison(null); setMessage('Заявка отправлена. Перед новым циклом редактирования потребуется сброс черновика.')
    } else {
      setFinished(true); setMessage('Изменения одобрены. Для следующего редактирования явно сбросьте черновик.')
    }
    setPending(null)
  }
  function update(key, value) {
    const next = { ...current, [key]: value }
    setValues(next); onChange?.(next)
  }
  const yearField = (
    <div className={renderMetadata ? "editor-year-field" : undefined}>
      <HeroUIProvider locale="ru-RU">
        <DatePicker
          size="sm"
          label="Год выпуска"
          labelPlacement="outside"
          variant="bordered"
          description={renderMetadata ? undefined : "Сохраняется только год. Для записанного года календарь показывает 1 января."}
          value={releaseDate}
          isDisabled={fieldsDisabled}
          showMonthAndYearPickers
          onChange={date => {
            setPickedReleaseDate(date)
            update('releaseYear', date ? String(date.year) : '')
          }}
        />
      </HeroUIProvider>
      {releaseDate && <Button isIconOnly={Boolean(renderMetadata)} aria-label="Очистить год выпуска" size="sm" type="button" variant="light" isDisabled={fieldsDisabled} onPress={() => {
        setPickedReleaseDate(null)
        update('releaseYear', '')
      }}>{renderMetadata ? <X size={15} /> : 'Очистить год выпуска'}</Button>}
    </div>
  )
  const metadataFieldsView = (
    <fieldset aria-label="Метаданные" disabled={fieldsDisabled}>
      {current.themes && <p role="status">Ранее введённые темы: {current.themes}. Выберите их из справочника.</p>}
      <ThemeSelect catalog={catalog} ids={current.themeIds ?? []} disabled={fieldsDisabled} onChange={ids => {
        const next = { ...current, themeIds: ids }; delete next.themes
        setValues(next); onChange?.(next)
      }} />
      {['genres', 'writers'].map(key => <label key={key}>
        {editorMetadataLabels[key]}
        <Textarea size="sm" variant="bordered" minRows={1} value={current[key]} onChange={event => update(key, event.target.value)} />
      </label>)}
      {!renderMetadata && yearField}
    </fieldset>
  )
  return <section className="song-metadata-editor" aria-label="Редактирование информации о песне">
    {songId && <>
      <p>Метаданные сохраняются отдельным черновиком и публикуются после одобрения. Смешанная отправка с текстом, аккордами и медиа пока недоступна.</p>
      {!draft && <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || !canWrite} onClick={() => action(async () => { const next = await openMetadataDraft(songId, session.csrfToken); const published = await getPublic(`/api/songs/${encodeURIComponent(songId)}`); accept(next); setFinished(next.baseVersion !== published.version); if (next.baseVersion !== published.version) setMessage('Версия песни изменилась. Перед новым циклом явно сбросьте черновик, предварительно сохранив нужные правки.') })}>Открыть черновик метаданных</Button>}
    </>}
    {(!songId || draft) && <>
      {renderMetadata ? renderMetadata(yearField, metadataFieldsView) : metadataFieldsView}
      {songId && <div className="song-metadata-actions">
        <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || Boolean(pending)} onClick={() => action(async () => setRemoteDraft(await getMetadataDraft(draft.id)))}>Посмотреть актуальный черновик</Button>
        {remoteDraft && <div>
          <p>Локальная версия: {draft.version}. Актуальная версия: {remoteDraft.version}. Ваш ввод сохранён.</p>
          <dl>{Object.entries(editorMetadataLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{showValue(remoteDraft.proposal.metadata, key)}</dd></div>)}</dl>
          <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || !canWrite} onClick={() => {
            if (window.confirm('Загрузить показанную версию черновика и отменить локальные правки метаданных?')) { accept(remoteDraft); setComparison(null) }
          }}>Загрузить показанную версию и отменить локальные правки</Button>
        </div>}
        <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || !canWrite || !dirty || finished || Boolean(submission) || Boolean(pending)} onClick={() => action(async () => {
          const proposed = metadataFromFields(values)
          const next = await saveMetadataDraft(draft.id, draftPayload(draft, proposed), session.csrfToken)
          accept(next); setMessage('Метаданные сохранены в черновике.')
        })}>Сохранить метаданные</Button>
        <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || !canWrite || dirty || finished || Boolean(submission) || Boolean(pending)} onClick={() => action(async () => {
          if (hasOtherChanges()) throw new Error('В редакторе есть несохранённые изменения текста или медиа. Сохраните их отдельно; ввод метаданных сохранён.')
          const strip = proposal => Object.fromEntries(Object.entries(proposal ?? {}).filter(([key]) => key !== 'metadata'))
          if (JSON.stringify(strip(draft.proposal)) !== JSON.stringify(strip(draft.baseProposal))) throw new Error('Черновик содержит изменения других полей. Смешанная отправка недоступна. Сохраните нужные правки перед сбросом.')
          if (!Object.keys(metadataPatch(draft.baseProposal?.metadata, draft.proposal.metadata)).length) throw new Error('В черновике нет изменений метаданных для отправки.')
          await send({ type: 'submit', key: crypto.randomUUID(), body: { version: draft.version }, run: (body, key) => submitMetadataDraft(draft.id, body, session.csrfToken, key) })
        })}>Отправить на модерацию</Button>
        <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || !canWrite || dirty || Boolean(pending)} onClick={() => action(async () => {
          if (hasOtherChanges()) throw new Error('Сначала сохраните несохранённые изменения редактора. Reset заменяет рабочий черновик актуальной песней.')
          if (!window.confirm('Заменить рабочий черновик актуальной песней? Все сохранённые в черновике изменения будут удалены.')) return
          const latest = await getMetadataDraft(draft.id)
          accept(await resetMetadataDraft(draft.id, latest.version, session.csrfToken))
          setSubmission(''); setComparison(null); setFinished(false); setMessage('Черновик обновлён из актуальной песни.')
        })}>Сбросить черновик из песни</Button>
      </div>}
    </>}
    {submission && <p role="status">ID заявки: {submission}</p>}
    {songId && canApprove && <div className="song-metadata-review">
      <label>ID заявки<Input variant="bordered" value={submission} isDisabled={busy || Boolean(pending)} onChange={event => { setSubmission(event.target.value); setComparison(null) }} /></label>
      <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || !submission || Boolean(pending)} onClick={() => action(async () => { setComparison(await compareMetadataSubmission(submission)) })}>Получить актуальное сравнение</Button>
      {comparison && <>
        {comparison.operations.filter(operation => operation.kind === 'metadata').map(operation => <div key={operation.id}>
          <h3>Изменения метаданных</h3>
          <Table aria-label="Сравнение метаданных" className="song-metadata-comparison">
            <TableHeader>
              <TableColumn isRowHeader>Поле</TableColumn>
              <TableColumn>Исходное</TableColumn>
              <TableColumn>Предлагаемое</TableColumn>
              <TableColumn>Текущее</TableColumn>
            </TableHeader>
            <TableBody>
              {Object.entries(editorMetadataLabels).map(([key, label]) => (
                <TableRow key={key}>
                  <TableCell>{label}</TableCell>
                  <TableCell>{showValue(operation.original, key)}</TableCell>
                  <TableCell>{showValue(operation.proposed, key)}</TableCell>
                  <TableCell>{showValue(operation.current, key)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || finished || Boolean(pending)} onClick={() => action(() => send({ type: 'approve', key: crypto.randomUUID(), body: { comparedVersion: comparison.currentVersion, operationIds: [operation.id] }, run: (body, key) => approveMetadataSubmission(submission, body, session.csrfToken, key) }))}>Одобрить метаданные</Button>
        </div>)}
      </>}
    </div>}
    {pending && !busy && <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={!canWrite} onClick={() => action(() => send(pending))}>Повторить отправку с тем же ключом</Button>}
    {pending && !busy && <Button data-ui-plain type="button" className="editor-outline-button" onClick={() => { setPending(null); setComparison(null); setMessage('Проверьте состояние заявки перед новой отправкой: предыдущий запрос мог выполниться.') }}>Завершить повтор и проверить состояние</Button>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
