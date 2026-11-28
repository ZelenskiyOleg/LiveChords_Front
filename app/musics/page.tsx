import type { Metadata } from "next";
import { orderCatalog, publicCatalog } from "../../music/public-catalog";
import { CatalogControls, SongList } from "../library";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Каталог песен" };

export default async function Songs({ searchParams }: { searchParams: Promise<{ sort?: string; view?: string }> }) {
  const { sort, view } = await searchParams;
  const entries = publicCatalog();
  return <>
    <h1>Каталог песен</h1>
    {entries ? <>
      <div className="library-heading"><p>Песен в каталоге: {entries.length}</p><CatalogControls sort={sort} view={view} /></div>
      <SongList entries={orderCatalog(entries, sort)} grid={view === "grid"} />
    </> : <p>Каталог ожидает подключения к API LiveChords.</p>}
  </>;
}
