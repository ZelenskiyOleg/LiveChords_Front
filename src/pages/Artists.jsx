import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import { createArtist } from "../api/artists.js"
import useAuth from "../api/useAuth.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { ArtistCard } from "../components/library.jsx"

export default function Artists() {
  const [offset, setOffset] = useState(0)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [createdName, setCreatedName] = useState('')
  const state = usePublic(catalogPath("artists", { offset }))
  const { session, loading: authLoading, error: authError } = useAuth()
  const artists = state.data?.items ?? []
  const canManage = Boolean(session?.canModerate)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setCreatedName('')
    setSaving(true)
    try {
      const artist = await createArtist(name, session.csrfToken)
      setName('')
      setCreatedName(artist.name)
      state.retry()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page-container catalog-page">
      <div className="page-title-row">
        <div>
          <h1>Исполнители</h1>
          <p>Авторы и команды LiveChords</p>
        </div>
      </div>

      {canManage && (
        <section className="admin-panel" aria-labelledby="artist-create-title">
          <h2 id="artist-create-title">Добавить исполнителя</h2>
          <form className="editor-fields" onSubmit={submit}>
            <label>
              Имя исполнителя
              <input
                autoComplete="organization"
                maxLength={160}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например, Моя группа"
              />
            </label>
            <button className="primary-button" type="submit" disabled={saving || !name.trim()}>
              {saving ? 'Сохраняем…' : 'Добавить'}
            </button>
            {error && <p className="form-error" role="alert">{error}</p>}
            {createdName && <p role="status">Исполнитель «{createdName}» добавлен.</p>}
          </form>
        </section>
      )}

      {authError && !authLoading && <p className="form-error" role="alert">{authError}</p>}
      <ApiState state={state} empty={Boolean(state.data) && !artists.length} emptyText="Исполнители пока не добавлены." />
      <div className="artist-catalog">{artists.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}</div>
      {state.data && <Pagination offset={offset} nextOffset={state.data.nextOffset} onChange={setOffset} loading={state.loading} />}
    </main>
  )
}
