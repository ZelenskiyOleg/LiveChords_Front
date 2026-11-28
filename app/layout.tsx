import { Button } from "../shared/ui/button";
import { Input } from "../shared/ui/input";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LiveAccountDialog } from "../features/live-account/ui/live-account-dialog";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "LiveChords", template: "%s · LiveChords" },
  description: "Публичная библиотека песен, текстов и аккордов.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <a className="skip" href="#content">К содержимому</a>
        <header className="top">
          <div className="wrap top-row">
            <Link href="/" className="brand">Live<span>Chords</span></Link>
            <nav aria-label="Каталог"><Link href="/musics">Песни</Link><Link href="/artists">Исполнители</Link></nav>
            <form className="library-search" action="/search" role="search">
              <Input name="q" type="search" aria-label="Поиск по библиотеке" placeholder="Название, исполнитель или текст" />
              <Button type="submit">Найти</Button>
            </form>
          </div>
        </header>
        <main className="wrap main" id="content">{children}</main>
      </body>
    </html>
  );
}
