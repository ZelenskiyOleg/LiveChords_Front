import type { Metadata } from "next";
import Link from "next/link";
import { artists, publicCatalog } from "../../music/public-catalog";
import { ArtistGrid } from "../library";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Исполнители" };

export default async function Artists({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const { sort } = await searchParams;
  const entries = publicCatalog();
  if (!entries) return <><h1>Исполнители</h1><p>Каталог ожидает подключения к API LiveChords.</p></>;
  const total = (id: string) => entries.filter(({ artist }) => artist?.id === id).reduce((sum, entry) => sum + entry.views, 0);
  const items = [...artists].sort((a, b) => (sort === "name" ? 0 : total(b.id) - total(a.id)) || a.name.localeCompare(b.name, "ru"));
  return <>
    <h1>Исполнители</h1>
    <nav className="structure" aria-label="Сортировка исполнителей">
      <Link href="/artists?sort=popular" aria-current={sort !== "name" ? "page" : undefined}>Популярные</Link>
      <Link href="/artists?sort=name" aria-current={sort === "name" ? "page" : undefined}>По имени</Link>
    </nav>
    <ArtistGrid items={items} />
  </>;
}
