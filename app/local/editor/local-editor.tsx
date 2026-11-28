"use client";

import { NativeSelectOption } from "../../../shared/ui/native-select";
import { Label } from "../../../shared/ui/label";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRequestWorkspace } from "../request-workspace";
import { prepareSong, type Language, type SongInput } from "../../../music/prepare-song";
import { SongSheet } from "../../../music/song-sheet";

const initial: SongInput = {
  title: "",
  language: "",
  sections: [{ id: "section-first", label: "Куплет", lines: [{ id: "line-first", source: "" }] }],
  performanceOrder: [{ id: "appearance-first", sectionId: "section-first" }],
};

export function LocalEditor({ languages }: { languages: Language[] }) {
  const { submit } = useRequestWorkspace();
  const router = useRouter();
  const [input, setInput] = useState(initial);
  const [preview, setPreview] = useState(false);
  const result = preview ? prepareSong(input, languages) : undefined;
  const issues = result?.ok === false ? result.issues : [];

  function edit(next: SongInput) {
    setInput(next);
    setPreview(false);
  }

  function reviseSection(id: string, revise: (section: SongInput["sections"][number]) => SongInput["sections"][number]) {
    edit({ ...input, sections: input.sections.map((section) => section.id === id ? revise(section) : section) });
  }

  function addSection() {
    const sectionId = crypto.randomUUID();
    edit({
      ...input,
      sections: [...input.sections, { id: sectionId, label: "", lines: [{ id: crypto.randomUUID(), source: "" }] }],
      performanceOrder: [...input.performanceOrder, { id: crypto.randomUUID(), sectionId }],
    });
  }

  function moveAppearance(index: number, step: -1 | 1) {
    const performanceOrder = [...input.performanceOrder];
    [performanceOrder[index], performanceOrder[index + step]] = [performanceOrder[index + step], performanceOrder[index]];
    edit({ ...input, performanceOrder });
  }

  function errorProps(field: string) {
    const invalid = issues.some((issue) => issue.field === field);
    return { "aria-invalid": invalid || undefined, "aria-describedby": invalid ? "editor-issues" : undefined };
  }

  return (
    <>
      <form className="panel editor" noValidate onSubmit={(event) => { event.preventDefault(); setPreview(true); }}>
        <Label>Название песни
          <Input value={input.title} required {...errorProps("title")} onChange={(event) => edit({ ...input, title: event.target.value })} />
        </Label>
        <Label>Язык
          <Input list="editor-languages" value={input.language} required {...errorProps("language")} onChange={(event) => edit({ ...input, language: event.target.value })} />
          <datalist id="editor-languages">{languages.map(({ id, name }) => <NativeSelectOption key={id} value={name} />)}</datalist>
        </Label>

        <h2>Текст и аккорды</h2>
        <p>Вставьте аккорд в квадратных скобках перед нужным фрагментом, например <code>[Am]Свет в [G]окне</code>.</p>
        {input.sections.map((section, index) => (
          <fieldset className="editor-section" key={section.id}>
            <legend>Секция {index + 1}</legend>
            <Label>Название секции
              <Input value={section.label} required {...errorProps(section.id)} onChange={(event) => reviseSection(section.id, (current) => ({ ...current, label: event.target.value }))} />
            </Label>
            {section.lines.map((line, index) => (
              <Label key={line.id}>Строка {index + 1}
                <Input value={line.source} {...errorProps(line.id)} onChange={(event) => reviseSection(section.id, (current) => ({
                  ...current,
                  lines: current.lines.map((entry) => entry.id === line.id ? { ...entry, source: event.target.value } : entry),
                }))} />
              </Label>
            ))}
            <div className="editor-actions">
              <Button type="button" onClick={() => reviseSection(section.id, (current) => ({
                ...current, lines: [...current.lines, { id: crypto.randomUUID(), source: "" }],
              }))}>Добавить строку</Button>
              <Button type="button" onClick={() => edit({
                ...input,
                performanceOrder: [...input.performanceOrder, { id: crypto.randomUUID(), sectionId: section.id }],
              })}>Повторить секцию</Button>
              <Button type="button" onClick={() => edit({
                ...input,
                sections: input.sections.filter(({ id }) => id !== section.id),
                performanceOrder: input.performanceOrder.filter(({ sectionId }) => sectionId !== section.id),
              })}>Удалить секцию</Button>
            </div>
          </fieldset>
        ))}
        <Button type="button" onClick={addSection}>Добавить секцию</Button>

        <h2>Порядок исполнения</h2>
        <ol>
          {input.performanceOrder.map(({ id, sectionId }, index) => {
            const label = input.sections.find((section) => section.id === sectionId)?.label.trim() || "Секция без названия";
            return (
              <li key={id}>
                <span>{label}</span>
                <div className="editor-actions">
                  <Button type="button" disabled={index === 0} aria-label={label + " — выше"} onClick={() => moveAppearance(index, -1)}>↑</Button>
                  <Button type="button" disabled={index === input.performanceOrder.length - 1} aria-label={label + " — ниже"} onClick={() => moveAppearance(index, 1)}>↓</Button>
                  <Button type="button" onClick={() => edit({
                    ...input, performanceOrder: input.performanceOrder.filter((item) => item.id !== id),
                  })}>Убрать из порядка</Button>
                </div>
              </li>
            );
          })}
        </ol>
        {issues.length > 0 && <ul id="editor-issues" role="alert">{issues.map(({ field, message }) => <li key={field}>{message}</li>)}</ul>}
        <Button type="submit" className="primary">Открыть предпросмотр</Button>
      </form>
      {result?.ok && (
        <article aria-label="Предпросмотр песни" aria-live="polite">
          <header className="panel">
            <h2>{result.title}</h2>
            <p>{result.language.name}</p>
            <div className="editor">
              <Button type="button" className="primary" onClick={() => {
                submit({ title: result.title, language: result.language, document: result.document });
                router.push("/local/requests");
              }}>Передать на локальную проверку</Button>
            </div>
          </header>
          <SongSheet document={result.document} />
        </article>
      )}
    </>
  );
}
