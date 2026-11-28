import type { SongCard } from "./local-preview";
import { SongSheet } from "./song-sheet";
import { SongTools } from "./song-tools";

type CardContent = Omit<SongCard, "id" | "slug" | "version">;

export function SongCardView({ song, label }: { song: CardContent; label: string }) {
  return (
    <article>
      <header className="panel overview">
        <div className="cover" aria-hidden="true">♫</div>
        <div>
          <p className="eyebrow">{label}</p>
          <h1>{song.title}</h1>
          {song.artist && <p>{song.artist}</p>}
          <dl className="facts">
            <div><dt>Язык</dt><dd>{song.language}</dd></div>
            {song.key && <div><dt>Тональность</dt><dd>{song.key}</dd></div>}
            {song.bpm != null && <div><dt>Темп</dt><dd>{song.bpm} BPM</dd></div>}
            {song.meter && <div><dt>Размер</dt><dd>{song.meter}</dd></div>}
          </dl>
        </div>
      </header>
      <SongTools><SongSheet document={song.document} /></SongTools>
    </article>
  );
}
