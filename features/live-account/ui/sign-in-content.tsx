"use client";

import { useId, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../shared/ui/dialog";

export function SignInContent({ onRecover, onRegister }: { onRecover?: () => void; onRegister?: () => void }) {
  const id = useId();
  const [method, setMethod] = useState<"password" | "passcode">("password");
  const [notice, setNotice] = useState("");
  function choose(next: typeof method) {
    setMethod(next);
    setNotice("");
  }

  return (
    <DialogContent className="account-login">
      <DialogHeader>
        <DialogTitle>Войти в Live Account</DialogTitle>
        <DialogDescription>Выберите способ входа. Это локальный предпросмотр.</DialogDescription>
      </DialogHeader>
      <div className="login-switch" role="group" aria-label="Способ входа">
        <Button type="button" variant={method === "password" ? "secondary" : "ghost"} aria-pressed={method === "password"} onClick={() => choose("password")}>Пароль</Button>
        <Button type="button" variant={method === "passcode" ? "secondary" : "ghost"} aria-pressed={method === "passcode"} onClick={() => choose("passcode")}>Passcode</Button>
      </div>
      <form key={method} className="login-fields" onSubmit={event => {
        event.preventDefault();
        setNotice(method === "password" ? "Вход по паролю ожидает подключения Live Account." : "Проверка одноразового кода ожидает подключения Live Account.");
      }}>
        <div><Label htmlFor={id + "-email"}>Электронная почта</Label>
          <Input id={id + "-email"} type="email" required placeholder="name@example.com" autoComplete="off" /></div>
        {method === "password" ? <div>
          <Label htmlFor={id + "-password"}>Пароль</Label>
          <Input id={id + "-password"} type="password" autoComplete="off" required />
        </div> : <div>
          <Label htmlFor={id + "-code"}>Одноразовый код</Label>
          <Input id={id + "-code"} autoComplete="off" required />
        </div>}
        <Button type="submit">{method === "password" ? "Войти по паролю" : "Войти по коду"}</Button>
      </form>
      <div className="login-divider">или</div>
      <div className="login-providers">
        {["VK ID", "Яндекс ID"].map(name => <Button key={name} type="button" variant="outline" onClick={() => setNotice("Вход через " + name + " ожидает подключения Live Account.")}>{name}</Button>)}
      </div>
      {(onRecover || onRegister) && <div className="login-links">
        {onRecover && <Button type="button" variant="link" onClick={onRecover}>Забыли пароль?</Button>}
        {onRegister && <Button type="button" variant="link" onClick={onRegister}>Регистрация</Button>}
      </div>}
      <p className="login-notice" role="status">{notice || "Используйте тестовые данные. Форма работает локально."}</p>
    </DialogContent>
  );
}
