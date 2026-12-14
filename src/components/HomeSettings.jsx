import { Alert, Button } from '@heroui/react'
import { useState } from 'react'
import { request } from '../api/drafts.js'
import usePublic from '../api/usePublic.js'
import AlbumPicker from './AlbumPicker.jsx'
import ApiState from './ApiState.jsx'

const path = '/api/moderation/home'

export default function HomeSettings({ session }) {
  const state = usePublic(path)
  return state.data
    ? <GroupSelection initial={state.data} csrfToken={session.csrfToken} />
    : <ApiState state={state} />
}

function GroupSelection({ initial, csrfToken }) {
  const [settings, setSettings] = useState(initial)
  const [artists, setArtists] = useState(initial.artists)
  const [selected, setSelected] = useState(null)
  const [pending, setPending] = useState(null)
  const busy = pending !== null
  const [notice, setNotice] = useState(null)
  const duplicate = selected && artists.some(item => item.id === selected.id)
  const changed = artists.length !== settings.artists.length ||
    artists.some((item, index) => item.id !== settings.artists[index].id)

  function edit(next) {
    setArtists(next)
    setNotice(null)
  }

  async function submit(action) {
    const refresh = action === 'refresh'
    setPending(action)
    setNotice(null)
    try {
      const result = await request(path, refresh ? {
        method: 'POST', csrfToken, fallback: 'Не удалось обновить подборку.',
      } : {
        method: 'PUT', csrfToken, body: { artistIds: artists.map(item => item.id) },
        fallback: 'Не удалось сохранить список групп.',
      })
      setSettings(result)
      setArtists(result.artists)
      setNotice({ color: 'success', description: refresh
        ? 'Подборка на главной странице обновлена.'
        : settings.initialized
        ? 'Список сохранён. Можно обновить подборку сейчас или дождаться полуночи.'
        : 'Первая подборка опубликована на главной странице.' })
    } catch (error) {
      setNotice({ color: 'danger', description: error.status === 403 ? 'Недостаточно прав для изменения подборки.' : error.message })
    } finally {
      setPending(null)
    }
  }

  return (
    <section aria-labelledby="home-settings-title" className="flex flex-col gap-4">
      <h2 id="home-settings-title" className="text-xl font-semibold">Главная страница</h2>
      <p>Каждый день в 00:00 по Москве на главной появляются до 9 песен и до 12 исполнителей из этого списка.
        Сначала выбирается по одной песне от разных групп, затем остальные без повторов.</p>
      <p>{settings.initialized ? 'Подборку можно обновить вручную по сохранённому списку.' : 'Первая подборка появится сразу после сохранения.'}</p>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <AlbumPicker artist selected={selected} onSelect={setSelected} disabled={busy} />
        </div>
        <Button isDisabled={!selected || duplicate || busy} onPress={() => {
          edit([...artists, selected])
          setSelected(null)
        }}>Добавить</Button>
      </div>
      {duplicate && <p role="status">Эта группа уже в списке.</p>}
      {artists.length ? (
        <ul className="divide-y divide-divider">
          {artists.map(artist => (
            <li key={artist.id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words">{artist.name}</span>
              <Button size="sm" variant="light" color="danger" isDisabled={busy}
                aria-label={`Убрать группу «${artist.name}»`}
                onPress={() => edit(artists.filter(item => item.id !== artist.id))}>Убрать</Button>
            </li>
          ))}
        </ul>
      ) : <p role="status">Группы не выбраны. Подборка будет пустой.</p>}
      {notice && <Alert {...notice} />}
      <div className="flex flex-wrap gap-2">
        <Button color="primary" isDisabled={!changed || busy} isLoading={pending === 'save'} onPress={() => submit('save')}>
          Сохранить список
        </Button>
        {settings.initialized && (
          <Button variant="bordered" isDisabled={changed || busy} isLoading={pending === 'refresh'} onPress={() => submit('refresh')}>
            Обновить сейчас
          </Button>
        )}
      </div>
      {settings.initialized && changed && <p>Перед обновлением подборки сохраните список.</p>}
    </section>
  )
}
