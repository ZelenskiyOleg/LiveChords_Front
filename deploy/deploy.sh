#!/bin/sh
set -eu

DEPLOY_HOST=${DEPLOY_HOST:-192.168.1.81}
DEPLOY_USER=${DEPLOY_USER:-oleg}
DEPLOY_PATH=${DEPLOY_PATH:-/home/oleg/livechords-frontend/dist}

case "$DEPLOY_HOST$DEPLOY_USER$DEPLOY_PATH" in
  *[!A-Za-z0-9._:/@+-]*)
    echo "Параметры деплоя содержат неподдерживаемые символы." >&2
    exit 2
    ;;
esac

case "$DEPLOY_PATH" in
  /*) ;;
  *) echo "DEPLOY_PATH должен быть абсолютным путём на сервере." >&2; exit 2 ;;
esac

npm run build
rsync -az -- "$PWD/dist/" "${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PATH%/}/"

echo "Файлы сайта загружены на ${DEPLOY_HOST}:${DEPLOY_PATH}"
