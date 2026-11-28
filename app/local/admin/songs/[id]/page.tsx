import Link from "next/link";
import { notFound } from "next/navigation";
import { publicCatalog } from "../../../../../music/public-catalog";
import { songPath } from "../../../../../music/local-preview";
import { SongSheet } from "../../../../../music/song-sheet";

export default async function AdminSong({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = publicCatalog()?.find(({ song }) => song.id === id);
  if (!entry) notFound();
  const { song, artist, views } = entry;

  return (
    <>
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/local/admin/songs">Песни</Link></nav>
      <h1>{song.title}</h1>
      <section className="panel">
        <h2>Карточка песни</h2>
        <dl className="facts">
          <div><dt>Статус</dt><dd>Опубликована</dd></div>
          <div><dt>Текущая версия</dt><dd>{song.version}</dd></div>
          <div><dt>Язык</dt><dd>{song.language}</dd></div>
          <div><dt>Просмотры в мок-каталоге</dt><dd>{views}</dd></div>
          {artist && <div><dt>Исполнитель</dt><dd><Link href={"/local/admin/artists/" + artist.id}>{artist.name}</Link></dd></div>}
        </dl>
        <Link href={songPath(song)}>Открыть публичную карточку</Link>
      </section>
      <SongSheet document={song.document} />
    </>
  );
}
