# LiveChords API

Извлечено из OpenAPI-спецификации бэкенда на Homelab-сервере.

- **Хост:** `sd-prod` (`100.100.105.164`, NetBird)
- **Контейнер:** `livechords-backend-api-1` (образ `livechords-backend:b3fa320`, бинарь `/usr/local/bin/api`, Rust + axum + utoipa)
- **Адрес:** `http://192.168.1.81:8085` → контейнер `:8080`
- **Swagger UI:** `http://192.168.1.81:8085/api/swagger`
- **Спецификация:** `http://192.168.1.81:8085/api/openapi.json` (OpenAPI 3.1.0, локальная копия — `livechords-openapi.json`)
- **БД:** Postgres (`supabase-db`), схема `livechords`, миграции через sqlx
- **Всего:** 33 операции на 29 путях

## Соглашения

- Префикс всех маршрутов — `/api`.
- Авторизация — сессионная cookie. `securitySchemes` в спеке отсутствует.
- Мутирующие запросы требуют заголовок `X-CSRF-Token` (значение — `SessionView.csrfToken`) либо `Idempotency-Key`.
- Ошибки возвращают `Problem` — `{ code: string, status: string | null }`.
- Пагинация — `limit` / `offset`, ответ `Page_*` с курсором `nextOffset` (`null` = конец).

## Публичный каталог

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| GET | `/api/songs` | `q`, `limit`, `offset` (query) | `Page_SongSummary` |
| GET | `/api/songs/{id}` | `id` (path) | `PublicSong`, 404 |
| GET | `/api/songs/{id}/{slug}` | `id`, `slug` (path) | `PublicSong`, 308 (редирект на канонический slug), 404 |
| GET | `/api/artists` | `q`, `limit`, `offset` (query) | `Page_ArtistSummary` |
| GET | `/api/artists/{id}` | `id` (path) | `ArtistSummary`, 404 |
| GET | `/api/artists/{id}/songs` | `id` (path), `q`, `limit`, `offset` (query) | `Page_SongSummary`, 404 |
| GET | `/api/languages` | — | `Language[]` |

## Управление каталогом

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| POST | `/api/moderation/artists` | body `NewArtist`, `X-CSRF-Token`* | 201 `ArtistSummary`, 401, 403, 409, 422, 503 |

Создание доступно ролям Moderator и Super Admin при активной сессии Live ID; повторное подтверждение MFA не требуется. Запрос защищён CSRF и проверкой `Origin`. Имя длиной 1–160 символов; существующее имя без учёта регистра возвращает 409. Публичный каталог включает исполнителей без опубликованных песен с `songCount: 0`.

## Авторизация

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| GET | `/api/auth/login` | `returnTo` (query) | 303, 403, 503 |
| GET | `/api/auth/callback` | `state`*, `code` (query) | 303, 401, 403, 503 |
| GET | `/api/auth/session` | — | `SessionView`, 401, 503 |
| POST | `/api/auth/mfa` | `returnTo` (query), `X-CSRF-Token`* | `Authorization`, 401, 403, 503 |
| POST | `/api/auth/logout` | `X-CSRF-Token`* | 204, 401, 403, 503 |

## Заявки пользователя

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| GET | `/api/submissions` | — | `Submission[]`, 401, 503 |
| POST | `/api/submissions` | `Idempotency-Key`*, body `NewSong` | `Submission`, 401, 409, 422, 429, 503 |
| GET | `/api/submissions/{id}` | `id` (path) | `SubmissionDetail`, 401, 404, 503 |
| POST | `/api/submissions/{id}/withdraw` | `id` (path) | `Submission`, 401, 404, 409, 503 |
| POST | `/api/songs/{id}/corrections` | `id` (path), `Idempotency-Key`*, body `CorrectionInput` | `Submission`, 400, 401, 404, 409, 422, 429, 503 |

## Модерация — черновики

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| GET | `/api/moderation/drafts` | — | `Draft[]`, 401, 403, 503 |
| POST | `/api/moderation/drafts` | body `NewSong` | 201 `Draft`, 401, 403, 503 |
| GET | `/api/moderation/drafts/{id}` | `id` (path) | `Draft`, 401, 403, 404, 503 |
| PUT | `/api/moderation/drafts/{id}` | `id` (path), body `SaveDraft` | `Draft`, 401, 403, 404, 409, 422, 503 |
| DELETE | `/api/moderation/drafts/{id}` | `id` (path) | 204, 401, 403, 404, 409, 503 |
| POST | `/api/moderation/drafts/{id}/reset` | `id` (path), body `DraftVersion` | `Draft`, 401, 403, 404, 409, 422, 503 |
| POST | `/api/moderation/drafts/{id}/submissions` | `id` (path), `Idempotency-Key`*, body `DraftVersion` | `Submission`, 401, 403, 404, 409, 422, 429, 503 |

## Модерация — песни и очередь

| Метод | Путь | Параметры | Ответ |
|---|---|---|---|
| POST | `/api/moderation/songs/{id}/draft` | `id` (path) | `Draft`, 401, 403, 404, 503 |
| POST | `/api/moderation/songs/{id}/unpublish` | `id` (path) | 204, 401, 403, 404, 409, 503 |
| POST | `/api/moderation/songs/{id}/republication` | `id` (path), `Idempotency-Key`* | `Submission`, 401, 403, 404, 409, 429, 503 |
| DELETE | `/api/moderation/songs/{id}` | `id` (path) | 204, 401, 403, 404, 503 |
| GET | `/api/moderation/submissions` | — | `SubmissionDetail[]`, 401, 403, 503 |
| GET | `/api/moderation/submissions/{id}/comparison` | `id` (path) | `CorrectionComparison`, 401, 403, 404, 503 |
| POST | `/api/moderation/submissions/{id}/decision` | `id` (path), `Idempotency-Key`*, body `Decision` | `Submission`, 401, 403, 404, 409, 422, 503 |
| POST | `/api/moderation/submissions/{id}/approve-correction` | `id` (path), `Idempotency-Key`*, body `CorrectionApproval` | `Submission`, 400, 401, 403, 404, 409, 422, 503 |

`*` — обязательный параметр.

## Ключевые схемы

```
SongSummary        { id*, slug*, title*, languageId*, languageName*,
                     artistId?, artistName?, musicalKey? }
ArtistSummary      { id*, name*, songCount* }
Page_SongSummary   { items*: SongSummary[], nextOffset?: int|null }
Page_ArtistSummary { items*: ArtistSummary[], nextOffset?: int|null }
Language           { id*, code*, name* }
NewArtist          { name* }

PublicSong         { id*, slug*, title*, version*, document*: SongDocument,
                     languageId*, languageName*, artistId?, artistName?,
                     musicalKey?, bpm?, timeSignature?, youtubeUrl? }
SongDocument       { schemaVersion*, sections*: Section[], performanceOrder*: Appearance[] }

SessionView        { profileId*, csrfToken*, displayName?, email?,
                     canModerate*, canPrepare*, adminActive* }
Submission         { id*, kind*, status*, songId?, reason? }
Problem            { code*, status? }
```

Прочие схемы: `NewSong`, `SaveDraft`, `Draft`, `DraftVersion`, `SubmissionDetail`,
`CorrectionInput`, `CorrectionApproval`, `CorrectionComparison`, `CorrectionChange`,
`CorrectionOperation`, `ComparedOperation`, `Decision`, `Action`, `Authorization`,
`Section`, `SectionContent`, `Line`, `LineContent`, `Chord`, `Snapshot`, `Appearance`.

## Состояние стенда на момент проверки

Проверено живыми запросами:

- `GET /api/languages` — **работает**, 2 записи (`ru` Русский, `en` Английский).
- `GET /api/songs`, `GET /api/artists` — **200, но пусто**: `{"items":[],"nextOffset":null}`.
- `GET /api/auth/session` — **503** `{"code":"live_account_unavailable"}`: провайдер авторизации не настроен.
- БД: `songs = 0`, `artists = 0`, `submissions = 0`, `account_profiles = 0`, `account_sessions = 0`, `languages = 2`. Миграции sqlx применены, схема `livechords` создана, контент не засеян.

**Вывод для фронтенда:** каталог с этого бэкенда пока пуст. Для переноса дизайна LiveChords на React нужен либо сид данных в `livechords.songs`/`artists`, либо моковые данные, соответствующие `SongSummary`/`PublicSong`.


## Контекст интерфейса редактора (2026-12-01)

- В редакторе создания песни не должно быть блока «Черновики», списка черновиков и кнопки «Создать черновик» — прямое требование пользователя.
- Основное действие — всегда видимая кнопка «Сохранить» рядом с заголовком редактора. Она доступна сразу после входа с правами подготовки или модерации; отсутствие серверной записи не блокирует кнопку.
- При первом сохранении используется существующий `POST /api/moderation/drafts`, при последующих — `PUT /api/moderation/drafts/{id}` с актуальной версией. Серверный термин «черновик» не выводится отдельным сценарием в UI.
- Сохранение не является публикацией песни в каталоге. Процесс модерации и публикации остаётся отдельной backend-операцией.
- Секции, строки, аккорды и порядок композиции сохраняются совместно; ChordPro и визуальный режим работают с одним материалом.
- Гости видят приглашение войти в Live ID; сервер также проверяет сессию, права и CSRF.


### Исправления редактора (2026-12-01)

- Редактор оформляется в светлой теме по требованию пользователя.
- HTML оболочки не кешируется; версии JS/CSS определяются хешами имён файлов.
- Создание, открытие, чтение и сохранение серверной записи требуют активной сессии и прав подготовки/модерации, но не повторной MFA. CSRF и Origin проверяются сервером. Для прочих административных операций требования MFA не меняются.


## Актуальный MVP (2026-12-01, заменяет прежний сценарий сохранения)

- Создавать и редактировать песни может только `super_admin`. Frontend получает `isSuperAdmin` из `/api/auth/session`, backend проверяет реальную роль в `account_profile_roles`.
- `PUT /api/admin/songs/{id}` принимает `{version, proposal: NewSong}`. Клиент генерирует UUID новой песни и передаёт `version: 0`; для изменения передаёт актуальную версию опубликованной песни. Ответ — `PublicSong`; устаревшая версия — `409`.
- «Сохранить» сразу публикует песню или обновляет опубликованную. Блока черновиков, подачи заявки и ожидания модерации в MVP нет.
- Редактирование открывается по `/editor?songId={id}` со страницы песни. После сохранения появляется ссылка на опубликованную песню.
- Все пользователи, включая гостей, могут просматривать каталог, искать по названию и словам текста и транспонировать аккорды, включая slash-бас. Сессия нужна только для управления.
- Прежние HTTP-маршруты изменения песен также ограничены супер админом, чтобы ими нельзя было обойти MVP-права.
- Схема БД не меняется. Индексируемый текст обновляется PostgreSQL из документа песни автоматически.


### Проверка и выкладка MVP

- Backend: `server/src/account.rs`, `server/src/publication.rs`, `server/src/http.rs`, `server/src/http/drafts.rs`, `server/src/http/corrections.rs`, `server/tests/mvp.rs`, `README.md`, `openapi.json`.
- Frontend: `src/pages/Editor.jsx`, `src/pages/SongDetail.jsx`, `src/components/SiteHeader.jsx`, `src/api/drafts.js`, `docs/livechords-api.md`, `docs/livechords-openapi.json`.
- Четыре изолированных PostgreSQL-теста MVP прошли. Проверены HTTP-доступ, отказ редактору/модератору, создание и обновление, 409 при старой версии, поиск по тексту и отказ пустому документу.
- Frontend: build проходит; lint содержит только прежние предупреждения в `useAuth.js` и `HeroBand.jsx`. В Orca локально проверены роли, сохранение из ChordPro с версиями 0 и 1 и slash-транспонирование `C/G → C#/G#`.
- На проде опубликована ранее сохранённая «Вся Вселенная Поёт» (`5005d4ca-ad4c-4080-a971-bf10d48ffc7e`), проверены каталог, поиск по названию и словам, публичная карточка и 401 при анонимном запросе записи.
- Production backend: `livechords-backend:mvp-published-20261201`. Перед выкладкой сохранены дамп схемы с данными, прежняя compose-конфигурация и сборка фронтенда. Полноценный вход под реальной сессией супер админа в браузере агента не выполнялся.
