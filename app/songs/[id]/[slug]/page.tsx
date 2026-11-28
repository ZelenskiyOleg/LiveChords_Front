import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { songPath } from "../../../../music/local-preview";
import { publicCatalog } from "../../../../music/public-catalog";
import { SongCardView } from "../../../../music/song-card-view";

import { TrackSongView } from "../../../local/account/history/track-song-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const song = publicCatalog()?.find(({ song }) => song.id === id)?.song;
  if (!song) return {};
  return { title: song.title, alternates: { canonical: songPath(song) } };
}

export default async function SongPage({ params }: Props) {
  const { id, slug } = await params;
  const song = publicCatalog()?.find(({ song }) => song.id === id)?.song;
  if (!song) notFound();
  if (song.slug !== slug) permanentRedirect(songPath(song));

  return (
    <>
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/">Песни и аккорды</Link></nav>
      <TrackSongView id={song.id} />
      <SongCardView song={song} label="Локальный пример" />
    </>
  );
}
