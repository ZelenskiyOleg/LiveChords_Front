import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
import type { Metadata } from "next";
import Link from "next/link";
import { publicCatalog, searchCatalog } from "../../music/public-catalog";
import { ArtistGrid, Section, SongList } from "../library";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Результаты поиска" };

const tabs = [["all", "Все"], ["songs", "Песни"], ["artists", "Исполнители"], ["lyrics", "В тексте"]] as const;

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string }> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const tab = tabs.find(([id]) => id === params.tab)?.[0] ?? "all";
  const entries = publicCatalog();
  const result = entries && searchCatalog(entries, q);
  const songs = result?.songs.filter(({ score }) => score > 1) ?? [];
  const lyrics = result?.songs.filter(({ excerpt }) => excerpt) ?? [];
  return <>
    <h1>Результаты поиска</h1>
    <form className="library-search" action="/search">
      <Input type="search" name="q" aria-label="Название, исполнитель или текст" defaultValue={q} placeholder="Название, исполнитель или текст" />
      <Button type="submit">Найти</Button>
    </form>
    <nav className="structure" aria-label="Тип результатов">{tabs.map(([id, title]) => (
      <Link key={id} aria-current={id === tab ? "page" : undefined}
        href={{ pathname: "/search", query: { q, tab: id } }}>{title}</Link>
    ))}</nav>
    {!result ? <p>Поиск ожидает подключения к API LiveChords.</p> : !q ? <p>Введите поисковый запрос.</p> : <>
      {(tab === "all" || tab === "songs") && songs.length > 0 && <Section title="Песни"><SongList entries={songs.map(({ entry }) => entry)} /></Section>}
      {(tab === "all" || tab === "artists") && result.artists.length > 0 && <Section title="Исполнители"><ArtistGrid items={result.artists} /></Section>}
      {(tab === "all" || tab === "lyrics") && lyrics.length > 0 && <Section title="Совпадения в тексте">
        {lyrics.map(({ entry, excerpt }) => <div key={entry.song.id}><SongList entries={[entry]} /><p className="excerpt">{excerpt}</p></div>)}
      </Section>}
      {!(tab === "all" ? songs.length || lyrics.length || result.artists.length :
        tab === "songs" ? songs.length : tab === "lyrics" ? lyrics.length : result.artists.length) &&
        <div className="panel"><h2>Ничего не найдено</h2><p>Попробуйте изменить запрос.</p></div>}
    </>}
  </>;
}
