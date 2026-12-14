# ---- Builder stage ----
FROM python:3.12-slim-bookworm AS builder
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1
# RUN apt-get update && apt-get install -y --no-install-recommends \
#     gcc g++ libpq-dev libjpeg-dev zlib1g-dev \
#     && rm -rf /var/lib/apt/lists/*
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ libpq-dev libjpeg-dev zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
WORKDIR /build
COPY requirements.txt requirements-docker.txt ./
RUN pip install --no-cache-dir -r requirements-docker.txt


# ---- Production stage ----
FROM python:3.12-slim-bookworm AS production
LABEL description="RentSnap Django backend"
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 PATH="/opt/venv/bin:$PATH" \
    DJANGO_SETTINGS_MODULE=config.settings APP_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 libjpeg62-turbo zlib1g curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 1001 django \
    && useradd --no-log-init -r -u 1001 -g django -d /app -s /usr/sbin/nologin django
COPY --from=builder /opt/venv /opt/venv
WORKDIR /app
COPY --chown=django:django . /app/
COPY entrypoint.sh /usr/local/bin/rentsnap-entrypoint
# Normalize Windows CRLF before execution.
RUN sed -i 's/\r$//' /usr/local/bin/rentsnap-entrypoint \
    && chmod 755 /usr/local/bin/rentsnap-entrypoint \
    && mkdir -p /app/media /app/staticfiles \
    && chown django:django /app/media /app/staticfiles
USER django
EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/rentsnap-entrypoint"]
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--access-logfile", "-", "--error-logfile", "-"]
