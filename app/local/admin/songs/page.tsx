import { NativeSelect } from "../../../../shared/ui/native-select";
import { NativeSelectOption } from "../../../../shared/ui/native-select";
import { Label } from "../../../../shared/ui/label";
import { Button } from "../../../../shared/ui/button";
import { Input } from "../../../../shared/ui/input";
import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { artists, orderCatalog, publicCatalog } from "../../../../music/public-catalog";
import { queryText, RegistryTable } from "../registry-table";

export const metadata: Metadata = { title: "Песни" };

export default async function SongRegistry({ searchParams }: { searchParams: Promise<{ q?: string; artist?: string }> }) {
  const params = await searchParams;
  const text = queryText(params.q);
  const artistId = artists.find(({ id }) => id === params.artist)?.id ?? "";
  const entries = orderCatalog(publicCatalog() ?? [], "name").filter(({ song, artist }) =>
    (!artistId || artist?.id === artistId) &&
    song.title.toLocaleLowerCase("ru").includes(text.toLocaleLowerCase("ru")));

  return (
    <>
      <h1>Песни</h1>
      <Form className="catalog-controls" action="/local/admin/songs">
        <Label>Название <Input name="q" defaultValue={text} type="search" /></Label>
        <Label>Исполнитель <NativeSelect name="artist" defaultValue={artistId}>
          <NativeSelectOption value="">Все исполнители</NativeSelectOption>
          {artists.map(({ id, name }) => <NativeSelectOption value={id} key={id}>{name}</NativeSelectOption>)}
        </NativeSelect></Label>
        <Button type="submit">Найти</Button>
        {(text || artistId) && <Link href="/local/admin/songs">Сбросить</Link>}
      </Form>
      <p>Найдено: {entries.length}</p>
      <RegistryTable name="Реестр песен" columns={["Название", "Исполнитель", "Язык", "Статус", "Версия"]}
        rows={entries.map(({ song, artist }) => ({
          id: song.id,
          cells: [<Link href={"/local/admin/songs/" + song.id}>{song.title}</Link>, artist?.name ?? "—", song.language, "Опубликована", song.version],
        }))} />
    </>
  );
}
