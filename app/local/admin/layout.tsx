import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: { default: "Администрирование", template: "%s · Администрирование" } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="account-shell admin-shell">
      <aside className="panel"><h2>Администрирование</h2><AdminNav /></aside>
      <section className="account-content">
        <p className="eyebrow">Локальный стенд · мок-данные</p>
        {children}
      </section>
    </div>
  );
}
