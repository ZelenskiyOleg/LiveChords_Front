# Выкладка LiveChords Frontend

## Окружение

- Локальный проект: `/Users/zelen/orca/LiveChords_Front`
- Git remote: `origin` — `https://github.com/ZelenskiyOleg/LiveChords_Front.git`
- Основная ветка: `main`
- Production SSH: `oleg@192.168.1.81`
- Каталог сборки на сервере: `/home/oleg/livechords-frontend/dist`
- Сайт: `https://n8n.ntcomp-cloud.ru`
- API работает через тот же origin под `/api/`.

## Обычный деплой

Выполняй из корня проекта после проверки изменений и синхронизации с `origin/main`:

```sh
git status --short --branch
git fetch origin main
git log -1 --oneline
```

Перед заменой production-сборки создай резервную копию на сервере:

```sh
ssh oleg@192.168.1.81 'cd /home/oleg/livechords-frontend && tar -czf dist.backup-$(date +%Y%m%d-%H%M%S).tgz dist'
```

Собери и загрузи сайт:

```sh
npm run deploy
```

Скрипт `deploy/deploy.sh` запускает `npm run build`, затем синхронизирует `dist/` по SSH через `rsync`. Адреса по умолчанию уже заданы в скрипте; переопределяй `DEPLOY_HOST`, `DEPLOY_USER` или `DEPLOY_PATH` только при целенаправленной смене окружения.

## Проверка после выкладки

```sh
curl -fsSI https://n8n.ntcomp-cloud.ru/
curl -fsS https://n8n.ntcomp-cloud.ru/ | grep -oE 'assets/index-[A-Za-z0-9_-]+\.(js|css)'
curl -fsS 'https://n8n.ntcomp-cloud.ru/api/songs?limit=1'
```

Убедись, что главная отвечает `200`, HTML ссылается на JS и CSS новой сборки, а API возвращает JSON. Если есть `coverUrl`, проверь соответствующий URL обложки отдельно. `coverUrl: null` означает, что для записи обложка не задана.

## Откат

Найди нужную копию:

```sh
ssh oleg@192.168.1.81 'cd /home/oleg/livechords-frontend && ls -lt dist.backup-*.tgz'
```

Восстанови её поверх текущего содержимого `dist` (не заменяй сам каталог: он примонтирован в Nginx контейнер):

```sh
ssh oleg@192.168.1.81 'cd /home/oleg/livechords-frontend && tar -xzf dist.backup-YYYYMMDD-HHMMSS.tgz -C .'
```

После отката повтори HTTP-проверки выше.

## Границы

Этот процесс выкладывает только frontend `dist`. Он не обновляет backend, базу данных, Keycloak, MFA, Nginx-конфигурацию или инфраструктуру. Ошибки авторизации, `forbidden` и `mfa_required` не исправляй отключением серверных проверок; диагностируй отдельно и следуй backend/Keycloak процедуре.
