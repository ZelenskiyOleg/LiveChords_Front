"use client";

import Link from "next/link";
import { statusLabel } from "../local-requests";
import { useRequestWorkspace } from "../request-workspace";

export default function LocalRequestsPage() {
  const { requests } = useRequestWorkspace();
  const own = requests.filter(({ id }) => id !== "example");

  return (
    <>
      <h1>Мои локальные заявки</h1>
      <p>Заявки хранятся в памяти вкладки, пока вы переходите между локальными экранами.</p>
      {own.length === 0 && <p>Здесь появятся песни, переданные на проверку из редактора.</p>}
      {own.map(({ id, song, decision }) => (
        <article className="panel" key={id}>
          <h2>{song.title}</h2>
          <p>{statusLabel[decision.status]}</p>
          {decision.status === "approved" && <p><Link href={"/local/approved/" + encodeURIComponent(id)}>Открыть карточку</Link></p>}
          {decision.status === "rejected" && <p>Причина отклонения — {decision.reason}</p>}
        </article>
      ))}
      <p><Link href="/local/admin/moderation">Перейти к локальной модерации</Link></p>
    </>
  );
}
