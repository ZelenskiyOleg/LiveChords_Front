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
