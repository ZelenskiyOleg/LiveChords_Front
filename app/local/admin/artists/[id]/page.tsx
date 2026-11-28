import Link from "next/link";
import { notFound } from "next/navigation";
import { artists, publicCatalog } from "../../../../../music/public-catalog";
import { RegistryTable } from "../../registry-table";

export default async function AdminArtist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const artist = artists.find((item) => item.id === id);
  if (!artist) notFound();
  const entries = (publicCatalog() ?? []).filter((item) => item.artist?.id === id);
  return (
    <>
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/local/admin/artists">Исполнители</Link></nav>
      <h1>{artist.name}</h1>
      <p><Link href={"/artists/" + id}>Открыть публичную страницу</Link></p>
      <h2>Песни исполнителя</h2>
      <RegistryTable name="Песни исполнителя" columns={["Название", "Язык"]}
        rows={entries.map(({ song }) => ({
          id: song.id, cells: [<Link href={"/local/admin/songs/" + song.id}>{song.title}</Link>, song.language],
        }))} />
    </>
  );
}
