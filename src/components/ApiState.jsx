import { Alert, Button, Spinner } from '@heroui/react'

export default function ApiState({ state, empty = false, emptyText = 'Каталог пока пуст.' }) {
  if (state.loading) return <Spinner label="Загрузка…" size="sm" />
  if (state.error) {
    return (
      <Alert color="danger" description={state.error.message}
        endContent={<Button variant="light" onPress={state.retry}>Повторить</Button>} />
    )
  }
  return empty ? <p role="status">{emptyText}</p> : null
}

export function Pagination({ offset, nextOffset, onChange, loading }) {
  return (
    <div className="pagination">
      <Button data-ui-plain type="button" aria-label="Предыдущая страница" isDisabled={loading || offset === 0} onClick={() => onChange(Math.max(0, offset - 24))}>‹</Button>
      <span>Страница {Math.floor(offset / 24) + 1}</span>
      <Button data-ui-plain type="button" aria-label="Следующая страница" isDisabled={loading || nextOffset == null} onClick={() => onChange(nextOffset)}>›</Button>
    </div>
  )
}
