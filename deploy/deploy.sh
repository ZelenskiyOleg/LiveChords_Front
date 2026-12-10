#!/bin/sh
set -eu

PRIMARY_HOST=192.168.1.81
FALLBACK_HOST=100.100.105.164
PRODUCTION_DIST=/home/oleg/livechords-frontend/dist
DEPLOY_HOST=${DEPLOY_HOST:-}
DEPLOY_USER=${DEPLOY_USER:-oleg}
DEPLOY_PATH=${DEPLOY_PATH:-$PRODUCTION_DIST}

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

if [ -z "$DEPLOY_HOST" ]; then
  for host in "$PRIMARY_HOST" "$FALLBACK_HOST"; do
    if ssh -o BatchMode=yes -o ConnectTimeout=5 "${DEPLOY_USER}@${host}" true </dev/null; then
      DEPLOY_HOST=$host
      break
    fi
  done
  if [ -z "$DEPLOY_HOST" ]; then
    echo "SSH недоступен на обоих адресах: $PRIMARY_HOST и $FALLBACK_HOST." >&2
    exit 1
  fi
fi

if [ "${1:-}" = "--print-host" ]; then
  printf '%s\n' "$DEPLOY_HOST"
  exit 0
fi

npm run build
remote="${DEPLOY_USER}@${DEPLOY_HOST}"
if [ "${DEPLOY_PATH%/}" = "$PRODUCTION_DIST" ]; then
  ssh "$remote" 'test "$(docker inspect -f "{{.State.Running}}" livechords-ssr)" = true'
  rsync -az --delay-updates -- "$PWD/dist" "$PWD/dist-ssr" "$remote:${PRODUCTION_DIST%/*}/"
  ssh "$remote" 'docker restart livechords-ssr >/dev/null'
else
  rsync -az -- "$PWD/dist/" "$remote:${DEPLOY_PATH%/}/"
fi

echo "Файлы сайта загружены на ${DEPLOY_HOST}:${DEPLOY_PATH}"
