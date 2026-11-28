import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const songPath = "/songs/35aca406-bbad-454a-9b2a-cccac4fa6f39/svet-v-okne";

test("гость получает песню с повтором припева в серверном HTML", { timeout: 60_000 }, async (t) => {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));

  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, LIVECHORDS_HTTP_TEST: "1", LIVECHORDS_LOCAL_PREVIEW: "1", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  for (const stream of [server.stdout, server.stderr]) {
    stream.on("data", (chunk) => { log += chunk; });
  }
  t.after(() => {
    server.kill();
    server.stdout.destroy();
    server.stderr.destroy();
  });

  let response;
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
    try {
      response = await fetch(origin + songPath, { signal: AbortSignal.timeout(20_000) });
      break;
    } catch {
      await delay(300);
    }
  }
  assert.equal(response?.status, 200, log);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(html, /<h1[^>]*>Свет в окне<\/h1>/);
  assert.equal((html.match(/<h3[^>]*>Припев<\/h3>/g) ?? []).length, 2);
  assert.match(html, />G<\/span>/);
  assert.match(html, /Снова[\s\S]*вместе/);

  assert.match(html, /Све́т <\/span><\/span><span[^>]*><span[^>]*><span>Dm<\/span><span>G7<\/span><\/span><span[^>]*>в окне<\/span>/);

  const wrongSlug = await fetch(origin + songPath.replace("svet-v-okne", "old"), { redirect: "manual" });
  assert.equal(wrongSlug.status, 308);
  assert.equal(new URL(wrongSlug.headers.get("location"), origin).pathname, songPath);

  const editor = await fetch(origin + "/local/editor", { signal: AbortSignal.timeout(20_000) });
  assert.equal(editor.status, 200);
  const editorHtml = (await editor.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(editorHtml, /<h1[^>]*>Новая песня<\/h1>/);
  assert.match(editorHtml, />Открыть предпросмотр<\/button>/);

  const moderation = await fetch(origin + "/local/moderation", { signal: AbortSignal.timeout(20_000) });
  assert.equal(moderation.status, 200);
  const moderationHtml = (await moderation.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(moderationHtml, /<h1[^>]*>Модерация заявки<\/h1>/);
  assert.match(moderationHtml, /role="status">На рассмотрении<\/p>/);
  assert.match(moderationHtml, />Текст и аккорды<\/h2>/);

  const requests = await fetch(origin + "/local/requests", { signal: AbortSignal.timeout(20_000) });
  assert.equal(requests.status, 200);
  const requestsHtml = (await requests.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(requestsHtml, /<h1[^>]*>Мои локальные заявки<\/h1>/);
  assert.doesNotMatch(requestsHtml, /Вечерний свет/);

  const unpublished = await fetch(origin + "/local/approved/example", { signal: AbortSignal.timeout(20_000) });
  const unpublishedHtml = (await unpublished.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(unpublishedHtml, /<h1[^>]*>Карточка недоступна<\/h1>/);
  assert.doesNotMatch(unpublishedHtml, /Вечерний свет/);

  const catalog = await fetch(origin + "/musics?sort=popular&view=grid");
  const catalogHtml = (await catalog.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(catalogHtml, /Каталог песен/);
  assert.match(catalogHtml, /class="song-grid"[\s\S]*Первый свет[\s\S]*Свет в окне/);

  const artist = await fetch(origin + "/artists/mayak");
  const artistHtml = (await artist.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(artistHtml, /<h1>Маяк<\/h1>/);
  assert.match(artistHtml, /Тихая река/);
  assert.doesNotMatch(artistHtml, /Первый свет/);

  const search = await fetch(origin + "/search?" + new URLSearchParams({ q: "капли", tab: "lyrics" }));
  const searchHtml = (await search.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(searchHtml, /После дождя/);
  assert.match(searchHtml, /На листьях блестят капли дождя/);

  const history = await fetch(origin + "/local/account/history");
  assert.equal(history.status, 200);
  const historyHtml = (await history.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(historyHtml, /<h1>История просмотров<\/h1>/);
  assert.match(historyHtml, /История пока пуста/);
  assert.doesNotMatch(historyHtml, /role="dialog"/);

  const profile = await fetch(origin + "/local/account/profile");
  assert.equal(profile.status, 200);
  const profileHtml = (await profile.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(profileHtml, /<h1>Профиль<\/h1>/);
  assert.match(profileHtml, />Войти<\/button>/);
  assert.doesNotMatch(profileHtml, /type="password"/);

  const admin = await fetch(origin + "/local/admin");
  assert.equal(admin.status, 200);
  const adminHtml = (await admin.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(adminHtml, /<h1>Обзор<\/h1>/);
  assert.match(adminHtml, /href="\/local\/admin\/songs"/);

  const registry = await fetch(origin + "/local/admin/songs?artist=mayak");
  assert.equal(registry.status, 200);
  const registryHtml = (await registry.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(registryHtml, /Тихая река/);
  assert.doesNotMatch(registryHtml, /Первый свет/);

  const record = await fetch(origin + "/local/admin" + songPath.replace(/\/[^/]+$/, ""));
  assert.equal(record.status, 200);
  const recordHtml = (await record.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(recordHtml, /<h1>Свет в окне<\/h1>/);
  assert.match(recordHtml, /Текущая версия/);

  const missing = await fetch(origin + songPath.replace("35aca406", "45aca406"));
  assert.equal(missing.status, 404);
});
