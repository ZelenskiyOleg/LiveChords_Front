"use client";

import { NativeSelect } from "../shared/ui/native-select";
import { NativeSelectOption } from "../shared/ui/native-select";
import { Label } from "../shared/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../shared/ui/dialog";
import { Button } from "../shared/ui/button";
import { useState } from "react";
import type { ReactNode } from "react";

type Display = "all" | "text" | "chords";

export function SongTools({ children }: { children: ReactNode }) {
  const [size, setSize] = useState(100);
  const [display, setDisplay] = useState<Display>("all");
  const [reading, setReading] = useState(false);
  const [open, setOpen] = useState(false);


  return (
    <section className={reading ? "song-tools reading" : "song-tools"} aria-label="Просмотр песни">
      <div className="panel music-controls">
        <Button type="button" disabled={size <= 80} onClick={() => setSize(size - 10)} aria-label="Уменьшить шрифт">A−</Button>
        <output aria-label="Размер шрифта">{size}%</output>
        <Button type="button" disabled={size >= 150} onClick={() => setSize(size + 10)} aria-label="Увеличить шрифт">A+</Button>
        <Label>Показывать <NativeSelect value={display} onChange={(event) => setDisplay(event.target.value as Display)}>
          <NativeSelectOption value="all">Текст и аккорды</NativeSelectOption>
          <NativeSelectOption value="text">Только текст</NativeSelectOption>
          <NativeSelectOption value="chords">Только аккорды</NativeSelectOption>
        </NativeSelect></Label>
        <Button type="button" aria-pressed={reading} onClick={() => setReading(!reading)}>{reading ? "Закрыть режим чтения" : "Режим чтения"}</Button>
        <Button type="button" onClick={() => setOpen(true)}>Печать</Button>
      </div>
      <div className="song-display" data-display={display} style={{ fontSize: size + "%" }}>{children}</div>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="panel print-dialog">
        <DialogTitle>Печать песни</DialogTitle>
        <DialogDescription>На печать пойдёт текущий вид песни.</DialogDescription>
        <div className="music-controls">
          <Button type="button" onClick={() => { setOpen(false); window.print(); }}>Печатать</Button>
          <div><Button type="button" onClick={() => setOpen(false)}>Отмена</Button></div>
        </div>
      </DialogContent></Dialog>
    </section>
  );
}
