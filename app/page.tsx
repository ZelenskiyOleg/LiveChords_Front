import Link from "next/link";
import { artists, orderCatalog, publicCatalog } from "../music/public-catalog";
import { ArtistGrid, Section, SongList } from "./library";

export const dynamic = "force-dynamic";

export default function Home() {
  const entries = publicCatalog();
  return (
    <>
      <h1 className="visually-hidden">Песни и аккорды</h1>
      {entries ? <>
        <Section title="Новые песни" href="/musics" link="Все песни"><SongList entries={entries} grid /></Section>
        <Section title="Популярные песни" href="/musics?sort=popular" link="Все песни">
          <SongList entries={orderCatalog(entries, "popular").filter(({ views }) => views > 0)} />
        </Section>
        <Section title="Популярные исполнители" href="/artists" link="Все исполнители"><ArtistGrid items={artists} /></Section>
      </> : <section className="panel"><h2>Песни и аккорды</h2><p>Публичный каталог ожидает подключения к API LiveChords.</p></section>}
      <section className="panel">
        <h2>Публикация песен</h2>
        {entries && <div className="structure">
          <Link href="/local/account/history">История просмотров</Link>
          <Link href="/local/editor">Открыть локальный редактор</Link>
          <Link href="/local/requests">Мои локальные заявки</Link>
          <Link href="/local/admin">Открыть локальную админку</Link>
        </div>}
        <p>Вход и подача песни станут доступны после подключения Live Account и API LiveChords.</p>
        <p>Модерация ожидает подключения очереди заявок и подтверждения административной сессии.</p>
      </section>
    </>
  );
}
