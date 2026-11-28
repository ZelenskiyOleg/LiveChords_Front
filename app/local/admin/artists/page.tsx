import { Label } from "../../../../shared/ui/label";
import { Button } from "../../../../shared/ui/button";
import { Input } from "../../../../shared/ui/input";
import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { artists, publicCatalog } from "../../../../music/public-catalog";
import { queryText, RegistryTable } from "../registry-table";

export const metadata: Metadata = { title: "Исполнители" };

export default async function ArtistRegistry({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = queryText((await searchParams).q);
  const catalog = publicCatalog() ?? [];
  const items = artists.filter(({ name }) => name.toLocaleLowerCase("ru").includes(q.toLocaleLowerCase("ru")));

  return (
    <>
      <h1>Исполнители</h1>
      <Form className="catalog-controls" action="/local/admin/artists">
        <Label>Имя <Input name="q" defaultValue={q} type="search" /></Label>
        <Button type="submit">Найти</Button>
        {q && <Link href="/local/admin/artists">Сбросить</Link>}
      </Form>
      <p>Найдено: {items.length}</p>
      <RegistryTable name="Реестр исполнителей" columns={["Имя", "Опубликованные песни"]}
        rows={items.map(({ id, name }) => ({
          id, cells: [<Link href={"/local/admin/artists/" + id}>{name}</Link>, catalog.filter(({ artist }) => artist?.id === id).length],
        }))} />
    </>
  );
}
