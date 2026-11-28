import Link from "next/link";
import { artists, publicCatalog } from "../../../music/public-catalog";
import { PendingCount } from "./pending-count";

export default function AdminOverview() {
  return (
    <>
      <h1>Обзор</h1>
      <dl className="admin-metrics">
        <div className="panel"><dt>Опубликованные песни</dt><dd><strong>{publicCatalog()?.length ?? 0}</strong></dd></div>
        <div className="panel"><dt>Исполнители</dt><dd><strong>{artists.length}</strong></dd></div>
        <div className="panel"><dt>Заявки на рассмотрении</dt><dd><PendingCount /></dd></div>
      </dl>
      <section className="panel">
        <h2>Быстрые действия</h2>
        <div className="structure">
          <Link href="/local/admin/moderation">Открыть очередь</Link>
          <Link href="/local/admin/songs">Каталог песен</Link>
          <Link href="/local/admin/artists">Исполнители</Link>
        </div>
      </section>
    </>
  );
}
