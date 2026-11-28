import type { Metadata } from "next";
import { publicCatalog } from "../../../../music/public-catalog";
import { LocalHistory } from "./local-history";

export const metadata: Metadata = { title: "История просмотров" };

export default function HistoryPage() {
  return <LocalHistory entries={publicCatalog() ?? []} />;
}
