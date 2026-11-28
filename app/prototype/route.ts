import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV !== "development" || process.env.LIVECHORDS_LOCAL_PREVIEW !== "1") notFound();
  const html = await readFile(path.join(process.cwd(), "app/prototype/reference.html"));
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
