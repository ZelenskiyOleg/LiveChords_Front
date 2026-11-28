"use client";

import Link from "next/link";
import { SongCardView } from "../../../../music/song-card-view";
import { approvedLocalSong } from "../../local-requests";
import { useRequestWorkspace } from "../../request-workspace";

export function ApprovedSong({ id }: { id: string }) {
  const { requests } = useRequestWorkspace();
  const song = approvedLocalSong(requests, id);
  if (!song) {
    return (
      <section className="panel">
        <h1>Карточка недоступна</h1>
        <p>В локальном разделе карточка открывается после одобрения заявки.</p>
        <p><Link href="/local/admin/moderation">К локальной модерации</Link></p>
      </section>
    );
  }

  return <SongCardView song={{ ...song, language: song.language.name }} label="Локальный предпросмотр публикации" />;
}
