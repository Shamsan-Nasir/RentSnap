#!/bin/sh

set -eu

if [ "${1:-}" = "gunicorn" ]; then

    python manage.py check

    if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
        python manage.py migrate --noinput
    fi

    if [ "${COLLECT_STATIC:-true}" = "true" ]; then
        python manage.py collectstatic --noinput
    fi

fi

exec "$@"