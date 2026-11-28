"use client";

import { Label } from "../../../shared/ui/label";
import { Button } from "../../../shared/ui/button";
import { Textarea } from "../../../shared/ui/textarea";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { statusLabel, type LocalRequest } from "../local-requests";

import { useRequestWorkspace } from "../request-workspace";

export function ReviewDecision({ request }: { request: LocalRequest }) {
  const { decide } = useRequestWorkspace();
  const { decision } = request;
  const [action, setAction] = useState<"approve" | "reject">();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const choice = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (action === "approve") confirm.current?.focus();
    if (action === "reject") reasonField.current?.focus();
    if (!action && returnFocus.current) {
      choice.current?.focus();
      returnFocus.current = false;
    }
  }, [action]);

  return (
    <section className="panel" aria-labelledby="decision-title">
      <h2 id="decision-title">Решение по заявке</h2>
      <p role="status">{statusLabel[decision.status]}</p>
      {decision.status === "approved" && (
        <p><Link href={"/local/approved/" + encodeURIComponent(request.id)}>Открыть локальный предпросмотр публикации</Link></p>
      )}
      {decision.status === "rejected" && (
        <div><h3>Причина для автора</h3><p>{decision.reason}</p></div>
      )}
      {decision.status === "pending" && !action && (
        <div className="editor editor-actions">
          <Button className="primary" ref={choice} type="button" onClick={() => setAction("approve")}>Одобрить</Button>
          <Button type="button" onClick={() => setAction("reject")}>Отклонить</Button>
        </div>
      )}
      {decision.status === "pending" && action && (
        <form className="editor" noValidate onSubmit={(event) => {
          event.preventDefault();
          const message = decide(request.id, action === "approve" ? { kind: action } : { kind: action, reason });
          if (message) {
            setError(message);
            reasonField.current?.focus();
            return;
          }
          setAction(undefined);
        }}>
          {action === "approve" ? <p>Подтвердите одобрение мок-заявки.</p> : (
            <Label>Причина для автора
              <Textarea ref={reasonField} value={reason} required rows={3}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "review-error" : undefined}
                onChange={(event) => { setReason(event.target.value); setError(""); }} />
            </Label>
          )}
          {error && <p role="alert" id="review-error">{error}</p>}
          <div className="editor-actions">
            <Button className="primary" ref={confirm} type="submit">
              {action === "approve" ? "Подтвердить одобрение" : "Подтвердить отклонение"}
            </Button>
            <Button type="button" onClick={() => {
              returnFocus.current = true;
              setAction(undefined);
              setError("");
            }}>Отмена</Button>
          </div>
        </form>
      )}
    </section>
  );
}
