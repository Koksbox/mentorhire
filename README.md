# MentorHire

Платформа **контрактного обучения под вакансию** с подбором менторов и оплатой по результату (escrow + milestones).

**Тема диплома:** разработка платформы контрактного обучения с подбором менторов под вакансии компаний и оплатой по результату.

## Стек

- Backend: Django 5 + DRF + SimpleJWT + PostgreSQL (SQLite fallback)
- Frontend: React (Vite). Страницы ходят в API сами, из браузера, с JWT в `localStorage`. Правила денег, ролей и уникальности остаются на сервере: экран только показывает ответ и передаёт поля формы.
- Infra: Docker Compose

## Быстрый старт (локально, без Docker)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py seed_volume
python manage.py runserver
```

```bash
cd frontend
npm install
npm run dev
```

- API: http://127.0.0.1:8000/api/  
- Swagger: http://127.0.0.1:8000/api/docs/  
- UI: http://127.0.0.1:5173/

Оба процесса нужны вместе: без `runserver` кабинет не загрузит данные, без `npm run dev` не откроется интерфейс.

## Разделы и доступ

Гость видит главную, вход, регистрацию и юридические страницы. После входа открывается кабинет роли. Чужой кабинет показывает экран «Нет доступа» со ссылкой в свой. Сервер при этом всё равно отвечает 401 или 403.

| Роль | Куда попадает | Что можно пройти из меню |
|---|---|---|
| company | `/company` | запросы, подбор ментора, контракты и отмена, кандидаты, аналитика за период, документы, FAQ, профиль |
| mentor | `/mentor` | открытые запросы, контракты и сдача этапа, пул и заявки, обучение и задачи, заработок, навыки, документы, FAQ, профиль |
| student | `/student` | контракты и заявка, фильтр своих заявок, сдача задач, навыки, карьера, документы, FAQ, профиль |
| admin | `/admin` | пользователи и блокировка, навыки, споры, журнал и CSV, GMV, документы, FAQ с правкой, профиль |

Выход — пункт «Выйти» в меню кабинета. Неверный пароль остаётся на странице входа с текстом ошибки, поля не стираются.

## Docker Compose

```bash
docker compose up --build
```

Backend ждёт healthy Postgres, frontend — Vite на `:5173`.

## Демо-аккаунты (`seed_demo`)

| Логин     | Пароль      | Роль     |
|-----------|-------------|----------|
| company   | company123  | Компания |
| mentor    | mentor123   | Ментор   |
| student1  | student123  | Студент  |
| student2  | student123  | Студент  |
| admin     | admin123    | Админ    |

Сид создаёт иерархию навыков (Backend → Python → Django …), демо-запрос TechCorp, контракт с ментором Анной, escrow **HELD** на весь бюджет, 2 enrollment и стартовые задачи.

`seed_volume` добавляет отдельные учётки `company_vol`, `mentor_vol` и `student_v01`…`student_v12` с теми же паролями роли и не меньше 12 строк на запрос, контракт, обучение, задачу, заявку, этап, escrow, FAQ и спор. Демо-контракт TechCorp эта команда не перезаписывает.

Прогон Must-эндпоинтов: `python manage.py smoke_stage6`. Коллекция для Postman и матрица трассируемости лежат в `docs/stage6/`.

## Сценарий защиты (сквозной демо-флоу)

1. Войти как **company** → открыть запрос / создать новый со стеком Python/Django/PostgreSQL.
2. «Подобрать менторов» → увидеть score + explanation (например «Совпадение 9x%: владеет Python, Django…»).
3. Выбрать ментора → контракт `active`, бюджет в escrow `funded` (HELD).
4. Войти как **mentor** → «Пул студентов» → выбрать 1–2 студентов (ментор выбирает, не платформа).
5. Создать задачу → войти как **student1** → сдать задачу.
6. Ментор: «Сдать этап» → компания: «Подтвердить выплату» → атомарный **RELEASED** + комиссия платформы (15%).
7. Войти как **admin** → GMV, комиссия, ledger с `event_id` (идемпотентность).

## Документооборот

Автоматически создаются и ждут подписей сторон:

| Событие | Документ |
|---------|----------|
| Выбор ментора / контракт | Договор менторства (компания ↔ ментор) |
| Выбор студента | Согласие на обучение (студент ↔ ментор) |
| Сдача этапа | Акт приёмки этапа |
| Оффер / найм | Оффер + сертификат завершения |

Кабинет → **Документы**: реестр, просмотр текста, «Подписать» / «Отклонить».

## FAQ

Кабинет → **FAQ** (вопросы по роли + общие). Сид: `python manage.py seed_faq_docs`.

## Ключевые API

```
POST /api/auth/token/
POST /api/auth/register/
GET  /api/skills/tree/
POST /api/training-requests/
GET  /api/training-requests/{id}/match/
POST /api/training-requests/{id}/select-mentor/
GET  /api/contracts/{id}/student-pool/
POST /api/contracts/{id}/select-student/
POST /api/milestones/{id}/submit/
POST /api/milestones/{id}/approve/          # event_id для идемпотентности
GET  /api/analytics/company/?from=&to=
GET  /api/analytics/gmv/?from=&to=
GET  /api/analytics/ledger/?format=csv
GET  /api/analytics/mentor/
POST /api/contracts/{id}/cancel/
GET  /api/documents/
POST /api/documents/{id}/sign/
GET  /api/faq/?audience=company|mentor|student|admin
```

## Escrow FSM

`PENDING → AUTHORIZED → HELD → RELEASED`  
альтернативы: `DISPUTED → REFUNDED | RELEASED`, `AUTO_RELEASED` (задел под Celery).

Инварианты: milestone sum ≤ total; release только при достаточном `held_amount`; повторный `event_id` не создаёт вторую выплату.

## Структура

```
mentorhire/
  docker-compose.yml
  README.md
  backend/   # apps: accounts, skills, contracts, payments, matching, disputes
  frontend/  # React cabinets: company / mentor / student / admin
```
