import { Link } from 'react-router-dom'
import { ArrowRight } from './library.jsx'
import { beginLogin } from '../api/auth.js'

export function LoginForm() {
  return (
    <section className="side-block" id="login" aria-labelledby="login-title">
      <h2 className="side-title" id="login-title">
        Вход в Live ID
      </h2>
      <p className="side-note">
        Войдите в Live ID, чтобы открыть все возможности Live
      </p>

      <div className="login-actions">
        <button className="btn-block" type="button" onClick={() => beginLogin('/')}>
          Войти через Live ID
        </button>
      </div>

      <div className="side-links">
        <Link to="/account">Мой аккаунт</Link>
      </div>
    </section>
  )
}

export function ArtistsCountList({ artists }) {
  return (
    <section className="side-block" aria-labelledby="side-artists-title">
      <h2 className="side-title" id="side-artists-title">
        Исполнители
      </h2>

      <div className="count-list">
        {artists.map((artist) => (
          <Link key={artist.id} to={`/artist/${artist.id}`}>
            <span className="count-name">{artist.name}</span>
            <span className="count-badge">{artist.songCount}</span>
          </Link>
        ))}
      </div>

      <div className="side-links">
        <Link to="/artists">
          Все исполнители <ArrowRight />
        </Link>
      </div>
    </section>
  )
}

export function LibraryStats({ rows }) {
  return (
    <section className="side-block" aria-labelledby="stats-title">
      <h2 className="side-title" id="stats-title">
        Статистика библиотеки
      </h2>

      {rows.map((row) => (
        <div className="stat-row" key={row.label}>
          <span>{row.label}</span>
          <b>{row.value}</b>
        </div>
      ))}
    </section>
  )
}
