# MentorHire — Документация по деплою

**Версия:** 1.0
**Стек:** Django 5 + DRF + SimpleJWT + PostgreSQL + React (Vite) + Docker Compose

---

## Содержание

1. [Локальный запуск без Docker](#1-локальный-запуск-без-docker)
2. [Запуск через Docker Compose](#2-запуск-через-docker-compose)
3. [Переменные окружения (production)](#3-переменные-окружения-production)
4. [Production-развёртывание](#4-production-развёртывание)
5. [Бэкапы и восстановление](#5-бэкапы-и-восстановление)
6. [Чеклист перед сдачей](#6-чеклист-перед-сдачей)

---

## 1. Локальный запуск без Docker

### 1.1 Backend

```bash
cd backend
python -m venv .venv

# Windows:
.venv\Scripts\activate
# Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py seed_faq_docs
python manage.py runserver
```

API: `http://127.0.0.1:8000/api/`
Swagger: `http://127.0.0.1:8000/api/docs/`

### 1.2 Frontend

```bash
cd frontend
npm install
npm run dev
```

UI: `http://127.0.0.1:5173/`

> При локальном запуске без Postgres используется SQLite fallback (если не задан `DATABASE_URL`).

---

## 2. Запуск через Docker Compose

```bash
docker compose up --build
```

Порядок запуска:
1. Backend ждёт `healthy` Postgres.
2. Backend выполняет `migrate` и стартует.
3. Frontend (Vite) поднимается на `:5173`.

Сервисы:

| Сервис | Порт | Примечание |
|---|---|---|
| backend | 8000 | Django + gunicorn/runserver |
| frontend | 5173 | Vite dev server |
| db | 5432 | PostgreSQL 15 |

Остановка:

```bash
docker compose down          # контейнеры
docker compose down -v       # + volumes (сброс БД)
```

---

## 3. Переменные окружения (production)

Создайте `.env` в корне (или используйте secrets):

```
DATABASE_URL=postgres://user:pass@db:5432/mentorhire
SECRET_KEY=<длинный случайный>
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
JWT_SECRET=<случайный>
CORS_ALLOWED_ORIGINS=https://yourdomain.com
```

---

## 4. Production-развёртывание

### 4.1 Backend

- Запуск через **gunicorn**:

  ```bash
  gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3
  ```

- Статика: `python manage.py collectstatic`, раздача через nginx.
- `DEBUG=False`, `ALLOWED_HOSTS` заполнен.
- Миграции при деплое: `python manage.py migrate --noinput`.
- Сиды (`seed_demo`, `seed_faq_docs`) — **только для dev/staging**, не для prod.

### 4.2 Frontend

```bash
cd frontend
npm run build
```

Результат `frontend/dist/` раздаётся через nginx. Проксирование `/api/` → backend.

### 4.3 Пример nginx (схематично)

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location /api/ {
        proxy_pass http://backend:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        root /var/www/mentorhire/frontend/dist;
        try_files $uri /index.html;
    }
}
```

### 4.4 PostgreSQL

- Отдельный volume / managed-сервис.
- Регулярные бэкапы: `pg_dump` по cron или managed-снапшоты.
- Индексы для тяжёлых запросов: `stack_requirements` (GIN), `event_id` (unique).

### 4.5 HTTPS и безопасность

- TLS через Let's Encrypt (certbot) или managed LB.
- `DEBUG=False`, `SECRET_KEY` из secrets.
- Ограничение `ALLOWED_HOSTS` и `CORS_ALLOWED_ORIGINS`.
- Rate limiting на `/api/auth/token/`.
- Логи и мониторинг: access/error logs nginx + Django logs в stdout.

---

## 5. Бэкапы и восстановление

| Что | Как | Частота |
|---|---|---|
| PostgreSQL | `pg_dump` / managed snapshots | ежедневно |
| Документы (если файлы) | rsync / S3 | ежедневно |
| `.env` и secrets | vault / secrets manager | при изменении |

Восстановление:

```bash
psql "$DATABASE_URL" < backup.sql
```

---

## 6. Чеклист перед сдачей

- [ ] `docker compose up --build` поднимается без ошибок.
- [ ] `seed_demo` и `seed_faq_docs` выполнены.
- [ ] Swagger доступен: `/api/docs/`.
- [ ] Демо-аккаунты входят (company / mentor / student1 / student2 / admin).
- [ ] Сквозной сценарий (см. `TECHNICAL.md`, раздел 11) проходит от начала до RELEASED.
- [ ] Ledger показывает `event_id` (идемпотентность).
- [ ] Документы создаются и подписываются.
- [ ] FAQ открывается по ролям.
- [ ] Скриншоты экранов добавлены в `USER_GUIDE.md`.
- [ ] Полная OpenAPI-спецификация сгенерирована.
- [ ] ER-диаграмма добавлена в `TECHNICAL.md`.
- [ ] Политика возвратов и правила споров описаны.