# API image: Python 3.12 slim. Dependencies get their own layer (rebuilt only when
# requirements.txt changes), the code is copied last, and the API runs as a non-root user.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

RUN useradd --create-home --uid 10001 api
COPY --chown=api:api . .
USER api

EXPOSE 5000

# On every start: apply the migrations, add the demo data if missing, then serve the API.
# seed.py reads ../frontend/public/data, i.e. /frontend/public/data, mounted by docker-compose.yml.
CMD ["sh", "-c", "python -m alembic upgrade head && python seed.py && uvicorn app.main:app --host 0.0.0.0 --port 5000"]
