# Выкладка LiveChords Frontend

## Окружение

- Локальный проект: `/Users/zelen/orca/LiveChords_Front`
- Git remote: `origin` — `https://github.com/ZelenskiyOleg/LiveChords_Front.git`
- Основная ветка: `main`
- Production SSH: `oleg@192.168.1.81`, резервный адрес — `oleg@100.100.105.164`
- Каталог сборки на сервере: `/home/oleg/livechords-frontend/dist`
- Серверная сборка: `/home/oleg/livechords-frontend/dist-ssr`
- Сайт: `https://n8n.ntcomp-cloud.ru`
- API работает через тот же origin под `/api/`.

## Обычный деплой

Источник production — опубликованный коммит ветки `main` в GitHub. Запрос на выкладку включает коммит и отправку всех относящихся к релизу исходников, ресурсов, тестов и документации. Не публикуй секреты, локальные настройки, сборки и посторонние незавершённые изменения.

### 1. Подготовь и опубликуй релиз

Сверь рабочую копию с актуальной веткой. Если она отстаёт, перенеси правки релиза поверх `origin/main`, сохранив остальные изменения. Проверь список новых файлов и добавь в индекс только состав релиза через `git add -- <пути>`.

```sh
git fetch origin main
git status --short --branch
git log -1 --oneline origin/main
```

После подготовки индекса проверь изменения. При ошибке любого шага остановись. Выполняй команды в одной сессии оболочки.

```sh
set -e
git diff --cached --check
git diff --cached --stat
npm run lint
node --test src/api/*.test.js src/seo/*.test.js
npm run build
git commit -m "Описание изменений релиза"
release_sha=$(git rev-parse HEAD)
git push origin HEAD:main
```

Укажи содержательное сообщение коммита. Если все правки уже опубликованы, используй SHA проверенного коммита без повторного коммита. При отказе GitHub не используй принудительную отправку. Сначала согласуй изменения с актуальной веткой или дождись слияния через PR.

### 2. Получи опубликованную версию из GitHub

```sh
release_dir=$(mktemp -d)
git clone --single-branch --branch main --depth 1 "$(git remote get-url origin)" "$release_dir"
cd "$release_dir"
test "$(git rev-parse HEAD)" = "${release_sha:?Укажи SHA опубликованного релиза}"
npm ci
npm run lint
node --test src/api/*.test.js src/seo/*.test.js
test -z "$(git status --porcelain)"
```

При несовпадении SHA или ошибках проверок не меняй production. Дальнейшие команды выполняй из этого чистого клона. На сервер передаются только собранные клиентские и серверные файлы.

### 3. Создай резервную копию и разверни релиз

Перед заменой production-сборки создай резервную копию на сервере:

```sh
deploy_host=$(sh deploy/deploy.sh --print-host) &&
  ssh "oleg@$deploy_host" 'cd /home/oleg/livechords-frontend && tar -czf dist.backup-$(date +%Y%m%d-%H%M%S).tgz dist dist-ssr nginx.conf'
```

Ещё раз сверь ветку с GitHub и запусти выкладку.

```sh
git fetch origin main
test "$(git rev-parse FETCH_HEAD)" = "$release_sha"
DEPLOY_HOST="${deploy_host:?Сначала выберите адрес и создайте резервную копию}" npm run deploy
```

Скрипт `deploy/deploy.sh` запускает `npm run build`. Для production он проверяет состояние контейнера `livechords-ssr`, синхронизирует `dist/` и `dist-ssr/` по SSH и перезапускает SSR. При указании другого `DEPLOY_PATH` скрипт синхронизирует клиентский `dist/`. Без `DEPLOY_HOST` скрипт проверяет SSH на основном адресе и при недоступности пробует резервный.

## Серверный рендеринг

Контейнеры `livechords-frontend` и `livechords-ssr` подключены к Docker-сети `livechords-web`. Nginx отдаёт статику, проксирует существующие `/api/` и `/auth/`, а остальные запросы направляет в SSR. Внешний порт для SSR не публикуется.

При первичной настройке после загрузки обеих сборок создай сеть и запусти контейнер с существующим образом Node.js на production:

```sh
docker network create livechords-web
docker network connect livechords-web livechords-frontend
docker run -d --name livechords-ssr --restart unless-stopped \
  --network livechords-web --user node --read-only \
  -e LIVECHORDS_SSR_HOST=0.0.0.0 \
  -e LIVECHORDS_PUBLIC_API_ORIGIN=http://192.168.1.81:8085 \
  -v /home/oleg/livechords-frontend/dist:/app/dist:ro \
  -v /home/oleg/livechords-frontend/dist-ssr:/app/dist-ssr:ro \
  node:22.23.1-alpine3.23 node /app/dist-ssr/entry-server.js
```

Для локальной проверки выполни `npm run build` и `npm start`. SSR слушает `127.0.0.1:3000` и использует публичный API. Для запросов к собственному API задай `LIVECHORDS_PUBLIC_API_ORIGIN`. В браузере проверяй полную сборку через Nginx, который обслуживает ресурсы из `dist/`.

Перед применением `deploy/nginx.conf` сравни его с действующей конфигурацией. Конфигурация примонтирована как отдельный файл. При обновлении перезаписывай его содержимое с сохранением inode, затем выполни `docker exec livechords-frontend nginx -t` и `docker exec livechords-frontend nginx -s reload`. При откате конфигурации используй тот же порядок.

## Проверка после выкладки

```sh
curl -fsSI https://n8n.ntcomp-cloud.ru/
curl -fsS https://n8n.ntcomp-cloud.ru/ | grep -oE 'assets/index-[A-Za-z0-9_-]+\.(js|css)'
curl -fsS 'https://n8n.ntcomp-cloud.ru/api/songs?limit=1'
curl -fsS 'https://n8n.ntcomp-cloud.ru/robots.txt'
curl -fsS 'https://n8n.ntcomp-cloud.ru/sitemap.xml'
curl -fsSI 'https://n8n.ntcomp-cloud.ru/musics?page=2'
curl -sSI 'https://n8n.ntcomp-cloud.ru/song/00000000-0000-4000-8000-000000000001'
```

Сверь JS и CSS в публичном HTML с файлами из `dist/index.html` чистого клона. Проверь изменённые сценарии в браузере. В отчёте укажи ссылку на опубликованный коммит, результат проверок и имя резервной копии.

Убедись, что главная отвечает `200`, HTML ссылается на JS и CSS новой сборки, API возвращает JSON, а отсутствующая песня даёт `404`. Проверь исходный HTML опубликованной песни и хотя бы один дочерний XML из индекса Sitemap.

## Откат

Найди нужную копию:

```sh
deploy_host=$(sh deploy/deploy.sh --print-host) &&
  ssh "oleg@$deploy_host" 'cd /home/oleg/livechords-frontend && ls -lt dist.backup-*.tgz'
```

Восстанови обе сборки поверх текущего содержимого каталогов. Контейнеры используют эти каталоги через bind mount.

```sh
ssh "oleg@${deploy_host:?Сначала выберите адрес и найдите резервную копию}" 'cd /home/oleg/livechords-frontend && tar -xzf dist.backup-YYYYMMDD-HHMMSS.tgz -C . dist dist-ssr && docker restart livechords-ssr'
```

После отката повтори HTTP-проверки выше.

## Границы

Штатная выкладка обновляет клиентскую и серверную сборки фронтенда. Настройка сети, контейнера SSR и прокси Nginx нужна при первичной настройке или отдельном изменении конфигурации. Ошибки авторизации, `forbidden` и `mfa_required` диагностируй по отдельной процедуре backend или Keycloak.
