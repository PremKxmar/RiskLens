# Two stages so the runtime image carries neither the build toolchain nor the
# training dependencies it will never use.
FROM python:3.11-slim AS builder

WORKDIR /build

RUN pip install --no-cache-dir --upgrade pip build

COPY pyproject.toml README.md ./
COPY src ./src

RUN python -m build --wheel --outdir /dist


FROM python:3.11-slim AS runtime

# PYTHONUNBUFFERED so container logs appear immediately rather than on flush.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    RISKLENS_ROOT=/app \
    RISKLENS_MODELS_DIR=/app/models

WORKDIR /app

COPY --from=builder /dist/*.whl /tmp/
RUN pip install --no-cache-dir /tmp/*.whl && rm /tmp/*.whl

# Model artifacts and their metrics. Copied after the dependency install so
# retraining invalidates only this layer, not the ~200 MB of scientific stack
# above it.
COPY models ./models

# Run as an unprivileged user. The image only ever reads its own files.
RUN useradd --create-home --uid 10001 risklens && chown -R risklens:risklens /app
USER risklens

EXPOSE 8000

# Hits the readiness endpoint, which reports whether each model artifact
# actually loaded rather than merely whether the process is alive.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request,sys; \
        sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4).status == 200 else 1)"

CMD ["uvicorn", "risklens.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
