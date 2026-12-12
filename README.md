# React + Vite

## Локальный запуск с мок-данными

Нужен Node.js 22.12 или новее. Из папки фронтенда выполните:

```powershell
npm.cmd ci
npm.cmd run dev:mock
```

Откройте [http://127.0.0.1:5173](http://127.0.0.1:5173) в браузере. Если зависимости уже установлены, достаточно второй команды.

Локальная выборка с https://n8n.ntcomp-cloud.ru хранится в mocks/data.json и mocks/media/ и включает 18 песен с аудио, 6 исполнителей и 10 альбомов. Эти файлы исключены из Git. При отсутствии выборки используется встроенный пример. В примере доступны главная, поиск, каталог, 12 вымышленных песен с текстами и аккордами, 4 исполнителя и 4 альбома. Вход, избранное и модерация требуют реального бэкенда. Обычная команда `npm.cmd run dev` использует API-прокси проекта.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Компоненты интерфейса

Интерфейс использует [HeroUI React v2](https://v2.heroui.com/docs) с Tailwind CSS 4. Правила выбора компонентов описаны в [AGENTS.md](AGENTS.md).
