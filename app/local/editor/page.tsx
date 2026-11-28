import type { Metadata } from "next";
import { LocalEditor } from "./local-editor";

export const metadata: Metadata = { title: "Локальный редактор" };

export default function LocalEditorPage() {

  return (
    <>
      <h1>Новая песня</h1>
      <p>Локальный редактор. Изменения хранятся до закрытия или обновления страницы.</p>
      <LocalEditor languages={[{ id: "ru", name: "Русский" }, { id: "en", name: "Английский" }]} />
    </>
  );
}
