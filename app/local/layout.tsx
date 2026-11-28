import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { localPreviewSong } from "../../music/local-preview";
import { RequestWorkspace } from "./request-workspace";

export const dynamic = "force-dynamic";

export default function LocalLayout({ children }: { children: ReactNode }) {
  const preview = localPreviewSong();
  if (!preview) notFound();

  return (
    <RequestWorkspace example={{
      id: "example",
      song: {
        title: "Вечерний свет",
        language: { id: "ru", name: preview.language },
        key: preview.key,
        document: preview.document,
      },
      decision: { status: "pending" },
    }}>
      <nav className="structure" aria-label="Локальный сценарий">
        <Link href="/">Главная</Link>
        <Link href="/local/account/history">Кабинет</Link>
        <Link href="/local/editor">Новая песня</Link>
        <Link href="/local/requests">Мои локальные заявки</Link>
        <Link href="/local/admin">Администрирование</Link>
      </nav>
      {children}
    </RequestWorkspace>
  );
}
