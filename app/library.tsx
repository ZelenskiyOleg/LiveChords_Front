import { NativeSelect } from "../shared/ui/native-select";
import { NativeSelectOption } from "../shared/ui/native-select";
import { Label } from "../shared/ui/label";
import { Button } from "../shared/ui/button";
import Link from "next/link";
import { songPath } from "../music/local-preview";
import { artists, type CatalogEntry } from "../music/public-catalog";

export function ArtistGrid({ items }: { items: typeof artists }) {
  return <div className="artist-grid">{items.map(({ id, name }) => (
    <Link key={id} href={"/artists/" + id} className="artist-tile">
      <span className="artist-avatar" aria-hidden="true">{name.slice(0, 1)}</span>
      <strong>{name}</strong>
    </Link>
  ))}</div>;
}

export function SongList({ entries, grid = false }: { entries: CatalogEntry[]; grid?: boolean }) {
  return <ul className={grid ? "song-grid" : "song-list"}>{entries.map(({ song, artist }) => (
    <li key={song.id}>
      <Link className={grid ? "song-tile" : "song-row"} href={songPath(song)}>
        <span className="song-image" aria-hidden="true">♫</span>
        <span><strong>{song.title}</strong>{artist && <small>{artist.name}</small>}</span>
      </Link>
    </li>
  ))}</ul>;
}

export function Section({ title, href, link, children }: { title: string; href?: string; link?: string; children: React.ReactNode }) {
  return <section className="library-section">
    <div className="library-heading"><h2>{title}</h2>{href && <Link href={href}>{link} →</Link>}</div>
    {children}
  </section>;
}

export function CatalogControls({ sort, view }: { sort?: string; view?: string }) {
  return <form className="catalog-controls">
    <Label>Сортировка <NativeSelect name="sort" defaultValue={sort === "name" || sort === "popular" ? sort : "new"}>
      <NativeSelectOption value="new">Новые сначала</NativeSelectOption><NativeSelectOption value="name">По названию</NativeSelectOption><NativeSelectOption value="popular">Популярные</NativeSelectOption>
    </NativeSelect></Label>
    <Label>Вид <NativeSelect name="view" defaultValue={view === "grid" ? "grid" : "list"}>
      <NativeSelectOption value="list">Список</NativeSelectOption><NativeSelectOption value="grid">Сетка</NativeSelectOption>
    </NativeSelect></Label>
    <Button type="submit">Применить</Button>
  </form>;
}
