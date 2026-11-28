import Link from "next/link";

export default function NotFound() {
  return (
    <section className="panel">
      <h1>Страница не найдена</h1>
      <p><Link href="/">К песням и аккордам</Link></p>
    </section>
  );
}
