import type { Metadata } from "next";
import { ModerationQueue } from "../../moderation/moderation-queue";

export const metadata: Metadata = { title: "Заявки на новые песни" };

export default function ModerationPage() {
  return (
    <>
      <h1>Модерация заявки</h1>
      <p>Решения хранятся до обновления страницы.</p>
      <ModerationQueue />
    </>
  );
}
