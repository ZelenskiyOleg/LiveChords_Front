import type { Metadata } from "next";
import { ApprovedSong } from "./approved-song";

export const metadata: Metadata = { title: "Локальный предпросмотр публикации" };

export default async function ApprovedSongPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ApprovedSong id={id} />;
}
