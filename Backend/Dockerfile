# ---- Builder stage ----
FROM python:3.12-alpine AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN apk upgrade --no-cache \
    && apk add --no-cache \
        build-base \
        postgresql-dev \
        jpeg-dev \
        zlib-dev \
        linux-headers

RUN python -m venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /build

COPY requirements.txt requirements-docker.txt ./

RUN pip install --no-cache-dir -r requirements-docker.txt


# ---- Production stage ----
FROM python:3.12-alpine AS production

LABEL description="RentSnap Django backend"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PATH="/opt/venv/bin:$PATH" \
    DJANGO_SETTINGS_MODULE=config.settings \
    APP_ENV=production

RUN apk upgrade --no-cache \
    && apk add --no-cache \
        libpq libjpeg-turbo zlib curl \
    && addgroup -S -g 1001 django \
    && adduser -S -D -H -u 1001 -G django -h /app django

COPY --from=builder /opt/venv /opt/venv

WORKDIR /app

COPY --chown=django:django . /app/

COPY entrypoint.sh /usr/local/bin/rentsnap-entrypoint

RUN sed -i 's/\r$//' /usr/local/bin/rentsnap-entrypoint \
    && chmod 755 /usr/local/bin/rentsnap-entrypoint \
    && mkdir -p /app/media /app/staticfiles \
    && chown django:django /app/media /app/staticfiles

USER django

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/rentsnap-entrypoint"]

CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--access-logfile", "-", "--error-logfile", "-"]