"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const root = "/local/admin";
const sections = [
  [root, "Обзор"],
  [root + "/songs", "Песни"],
  [root + "/artists", "Исполнители"],
  [root + "/moderation", "Заявки на новые песни"],
] as const;

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Разделы администрирования">
      {sections.map(([href, title]) => (
        <Link key={href} href={href} aria-current={pathname === href || (href !== root && pathname?.startsWith(href + "/")) ? "page" : undefined}>
          {title}
        </Link>
      ))}
      <Link href="/">Публичный сайт</Link>
    </nav>
  );
}
