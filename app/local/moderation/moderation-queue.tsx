"use client";

import { NativeSelect } from "../../../shared/ui/native-select";
import { NativeSelectOption } from "../../../shared/ui/native-select";
import { Label } from "../../../shared/ui/label";
import { useState } from "react";
import { SongSheet } from "../../../music/song-sheet";
import { statusLabel } from "../local-requests";
import { useRequestWorkspace } from "../request-workspace";
import { ReviewDecision } from "./review-decision";

export function ModerationQueue() {
  const { requests } = useRequestWorkspace();
  const [selected, setSelected] = useState<string>();
  const request = requests.find(({ id }) => id === selected) ?? requests[requests.length - 1];
  const { song } = request;

  return (
    <>
      <div className="panel editor">
        <Label>Заявка
          <NativeSelect value={request.id} onChange={(event) => setSelected(event.target.value)}>
            {requests.map(({ id, song, decision }) => (
              <NativeSelectOption key={id} value={id}>{song.title} · {statusLabel[decision.status]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </Label>
      </div>
      <article className="panel">
        <p className="eyebrow">Заявка на новую песню</p>
        <h2>{song.title}</h2>
        <dl className="facts">
          <div><dt>Язык</dt><dd>{song.language.name}</dd></div>
          {song.key && <div><dt>Тональность</dt><dd>{song.key}</dd></div>}
          <div><dt>Вложения</dt><dd>Отсутствуют</dd></div>
        </dl>
      </article>
      <SongSheet document={song.document} />
      <ReviewDecision key={request.id} request={request} />
    </>
  );
}
