import { notFound } from "next/navigation";
import { artists, orderCatalog, publicCatalog } from "../../../music/public-catalog";
import { CatalogControls, Section, SongList } from "../../library";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; view?: string }> };

export default async function Artist({ params, searchParams }: Props) {
  const { id } = await params;
  const { sort, view } = await searchParams;
  const artist = artists.find((item) => item.id === id);
  const catalog = publicCatalog();
  if (!artist || !catalog) notFound();
  const entries = catalog.filter((item) => item.artist?.id === artist.id);
  return <>
    <header className="panel overview artist-profile">
      <div className="artist-avatar" aria-hidden="true">{artist.name.slice(0, 1)}</div>
      <h1>{artist.name}</h1>
    </header>
    <Section title="Популярные песни"><SongList entries={orderCatalog(entries, "popular").filter(({ views }) => views > 0)} /></Section>
    <Section title="Все песни">
      <CatalogControls sort={sort} view={view} />
      <SongList entries={orderCatalog(entries, sort)} grid={view === "grid"} />
    </Section>
  </>;
}
