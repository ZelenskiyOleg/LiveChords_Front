# Правила работы с проектом

## Деплой

Перед любой выкладкой обязательно прочитай [`DEPLOY.md`](DEPLOY.md). При запросе на выкладку сначала зафиксируй все изменения релиза в Git и отправь их в GitHub. Получи опубликованный коммит из `origin/main` в чистый каталог, сверь SHA, собери и разверни его по инструкции. Выкладка из рабочей папки с локальными изменениями запрещена. Если публикация или проверка SHA не удалась, останови выкладку. После проверки сайта сообщи SHA релиза. Не переспрашивай пользователя об уже записанных путях, SSH-хосте или обычном порядке выкладки. Если инструкции не покрывают изменение backend, Keycloak или MFA, не меняй эти системы в рамках фронтенд-деплоя.

## UI component policy

Apply this policy to every page and shared UI component whenever you create, modify, or migrate the interface. Use HeroUI React v2 for UI components by default. Check component APIs exclusively against the v2 documentation.

1. **Explicit user override:** If the user requests a different component, library, or custom implementation for a specific UI element, use it for that element. Apply the HeroUI policy to the rest of the interface.
2. **HeroUI match:** Identify the required behavior and check the component API for the HeroUI version in the project. Use a matching HeroUI component, an existing wrapper backed by HeroUI, or a documented composition of HeroUI components. Use semantic HTML and existing styles for page structure and layout.
3. **No suitable HeroUI option:** If no available HeroUI component or documented composition covers the required behavior, ask the user before implementing that element. This includes components available only through HeroUI Pro when the project lacks access. Report the screen and file, the required behavior, and the HeroUI options checked. Wait for the user's decision before choosing a third-party or custom replacement. Continue independent work.

References:

- [HeroUI React component catalog](https://v2.heroui.com/docs)
- [HeroUI v2 with Vite](https://v2.heroui.com/docs/frameworks/vite)
- [HeroUI v2 with Tailwind CSS v4](https://v2.heroui.com/docs/guide/tailwind-v4)

## Migration workflow

1. **Inspect:** Read `package.json`, `package-lock.json`, and the imports in the target files. Determine the installed HeroUI version from the project. If HeroUI is absent, confirm the target version and any required dependency or configuration changes with the user before setup unless already authorized.
2. **Inventory:** Start with routes in `src/App.jsx`, screens in `src/pages/`, and shared UI in `src/components/`. For each UI element in scope, record its location, current implementation, proposed HeroUI replacement, or unresolved question for the user.
3. **Implement:** Migrate one screen or shared UI area at a time. Preserve user flows, state, validation, API contracts, and business logic. Reuse existing application components and replace their UI elements in place.
4. **Verify:** Run the applicable project checks, including `npm run lint` and `npm run build`. Exercise the affected flows. Where applicable, check keyboard operation, focus behavior, field labels, loading and error states, and supported viewport sizes.
5. **Report:** Compare the changes with the inventory. Check for remaining legacy UI imports and local UI implementations in the migrated scope. Record migrated areas, user-approved exceptions, unresolved elements, and verification results.

## Разработка и проверка

Прочитай `README.md`. Из корня выполни `npm run lint`, `node --test src/api/*.test.js src/seo/*.test.js` и `npm run build`. Для публичных страниц сравни прямое открытие с клиентским переходом, включая URL, статус и данные. В редакторе различай подтверждённую публикацию и ошибку обновления карточки. При таком сбое повторяй чтение.

## Границы изменений

Перед правками проверь ветку, `git status --short --branch` и существующие изменения. Сохраняй чужую работу. После правок проверь diff и новые файлы. Укажи выполненные проверки, результат и оставшиеся риски. Не включай в коммит посторонние файлы, секреты и персональные данные. Выполняй коммит, отправку и выпуск только в рамках поручения с учётом правил проекта.
