import Link from "next/link";
import type { ReactNode } from "react";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="account-shell">
      <aside className="panel">
        <h2>Личный кабинет</h2>
        <nav aria-label="Разделы кабинета">
          <Link href="/local/account/history">История просмотров</Link>
          <Link href="/local/requests">Мои заявки</Link>
          <Link href="/local/account/profile">Профиль</Link>
        </nav>
      </aside>
      <section className="account-content">{children}</section>
    </div>
  );
}
