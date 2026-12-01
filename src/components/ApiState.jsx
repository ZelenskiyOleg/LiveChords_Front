export default function ApiState({ state, empty = false, emptyText = 'Каталог пока пуст.' }) {
  if (state.loading) return <p role="status">Загрузка…</p>
  if (state.error) {
    return (
      <div role="alert">
        <p>{state.error.message}</p>
        <button type="button" onClick={state.retry}>Повторить</button>
      </div>
    )
  }
  return empty ? <p role="status">{emptyText}</p> : null
}

export function Pagination({ offset, nextOffset, onChange, loading }) {
  return (
    <div className="pagination">
      <button type="button" aria-label="Предыдущая страница" disabled={loading || offset === 0} onClick={() => onChange(Math.max(0, offset - 24))}>‹</button>
      <span>Страница {Math.floor(offset / 24) + 1}</span>
      <button type="button" aria-label="Следующая страница" disabled={loading || nextOffset == null} onClick={() => onChange(nextOffset)}>›</button>
    </div>
  )
}
