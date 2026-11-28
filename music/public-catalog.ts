import { localPreviewSong, type SongCard } from "./local-preview";

export const artists = [
  { id: "mayak", name: "Маяк" },
  { id: "obereg", name: "Оберег" },
  { id: "sever", name: "Север" },
];

export function publicCatalog() {
  const base = localPreviewSong();
  if (!base) return undefined;
  const seeds = [
    ["bcbddea5-4eeb-4394-aad0-2b1a37e156a1", "tihaya-reka", "Тихая река", "mayak", "Тихая река отражает рассвет", 35],
    ["d5639a59-d4fd-4a67-ae29-32ff29f70391", "pervyy-svet", "Первый свет", "obereg", "Над холмами разгорается заря", 85],
    ["bd1338ca-a606-4c58-bfe0-af77ee673eeb", "doroga-domoy", "Дорога домой", "sever", "Дорога домой ведёт через поле", 42],
    ["7892b052-4e11-4bf4-9de4-c7ba93505827", "teplo-ruk", "Тепло рук", "mayak", "В ладонях осталось летнее тепло", 29],
    ["16182b1c-7fd8-4da0-8683-c8c9932a40df", "veter-s-holmov", "Ветер с холмов", "sever", "Ветер с холмов шевелит траву", 11],
    ["9d7747eb-1dc8-40bf-b174-ef9fa511ec54", "posle-dozhdya", "После дождя", "obereg", "На листьях блестят капли дождя", 20],
    ["1426e94c-dcd3-42c0-805c-88b439541a95", "vesenniy-den", "Весенний день", "mayak", "День начинается с птичьих голосов", 0],
  ] as const;

  const entries = seeds.map(([id, slug, title, artistId, text, views]) => {
    const artist = artists.find((item) => item.id === artistId);
    const song: SongCard = {
      id, slug, title, artist: artist?.name, language: "Русский", version: 1,
      document: {
        schemaVersion: 1,
        sections: [{ id: "verse", label: "Куплет", lines: [{ id: "line", text, chords: [{ position: 0, symbol: "Am" }] }] }],
        performanceOrder: [{ id: "first", sectionId: "verse" }],
      },
    };
    return { song, artist, views };
  });
  return [{ song: base, artist: undefined, views: 60 }, ...entries];
}

export type CatalogEntry = NonNullable<ReturnType<typeof publicCatalog>>[number];

const normalize = (value: string) => value.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");

export function searchCatalog(entries: CatalogEntry[], input: string) {
  const query = normalize(input);
  const songs: { entry: CatalogEntry; score: number; excerpt?: string }[] = [];
  if (!query) return { songs, artists: [] };

  for (const entry of entries) {
    const title = normalize(entry.song.title);
    const artist = normalize(entry.artist?.name ?? "");
    const excerpt = entry.song.document.sections.flatMap(({ lines }) => lines)
      .find(({ text }) => normalize(text).includes(query))?.text;
    const score = title === query ? 4 : title.includes(query) ? 3 : artist.includes(query) ? 2 : excerpt ? 1 : 0;
    if (score) songs.push({ entry, score, excerpt });
  }
  songs.sort((a, b) => b.score - a.score || a.entry.song.id.localeCompare(b.entry.song.id));
  return { songs, artists: artists.filter(({ name }) => normalize(name).includes(query)) };
}

export function orderCatalog(entries: CatalogEntry[], sort?: string) {
  const byTitle = (a: CatalogEntry, b: CatalogEntry) =>
    a.song.title.localeCompare(b.song.title, "ru") || a.song.id.localeCompare(b.song.id);
  if (sort === "name") return [...entries].sort(byTitle);
  if (sort === "popular") return [...entries].sort((a, b) => b.views - a.views || byTitle(a, b));
  return entries;
}
