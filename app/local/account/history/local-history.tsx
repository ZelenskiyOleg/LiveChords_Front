"use client";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../../../shared/ui/dialog";
import { Button } from "../../../../shared/ui/button";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { SongList } from "../../../library";
import type { CatalogEntry } from "../../../../music/public-catalog";
import { clearHistory, emptyHistory, historyIds, historySnapshot, subscribeToHistory } from "./history-store";

export function LocalHistory({ entries }: { entries: CatalogEntry[] }) {
  const snapshot = useSyncExternalStore(subscribeToHistory, historySnapshot, emptyHistory);
  const byId = new Map(entries.map((entry) => [entry.song.id, entry]));
  const hits = historyIds(snapshot).flatMap((id) => {
    const entry = byId.get(id);
    return entry ? [entry] : [];
  });
  const [open, setOpen] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState("");

  return (
    <>
      <div className="library-heading">
        <h1>История просмотров</h1>
        {hits.length > 0 && <Button type="button" className="secondary-button" onClick={() => setOpen(true)}>Очистить историю</Button>}
      </div>
      <p>Здесь сохраняются открытия песен из мок-каталога в этой вкладке.</p>
      <p role="status" tabIndex={-1} ref={status}>{message}</p>
      {hits.length ? <SongList entries={hits} /> : (
        <div className="panel"><h2>История пока пуста</h2><p><Link href="/musics">Перейти к песням</Link></p></div>
      )}
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="panel print-dialog">
        <DialogTitle>Очистить историю?</DialogTitle>
        <DialogDescription>Все записи из истории просмотров в этой вкладке будут удалены.</DialogDescription>
        <div className="music-controls">
          <Button type="button" autoFocus onClick={() => setOpen(false)}>Отмена</Button>
          <Button type="button" onClick={() => {
            const cleared = clearHistory();
            setOpen(false);
            setMessage(cleared ? "История очищена." : "Не удалось очистить историю.");
            status.current?.focus();
          }}>Очистить</Button>
        </div>
      </DialogContent></Dialog>
    </>
  );
}
