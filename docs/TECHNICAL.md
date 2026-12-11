# MentorHire — Техническая документация

**Версия:** 1.0
**Стек:** Django 5 + DRF + SimpleJWT + PostgreSQL + React (Vite) + Docker Compose
**Назначение:** Платформа контрактного обучения под вакансию с подбором менторов и оплатой по результату (escrow + milestones).

---

## Содержание

1. [Общее описание системы](#1-общее-описание-системы)
2. [Требования к окружению](#2-требования-к-окружению)
3. [Структура проекта](#3-структура-проекта)
4. [Модель данных](#4-модель-данных)
5. [API-эндпоинты](#5-api-эндпоинты)
6. [Алгоритм матчинга](#6-алгоритм-матчинга)
7. [Escrow FSM](#7-escrow-fsm)
8. [Документооборот](#8-документооборот)
9. [Тестирование](#9-тестирование)
10. [Демо-данные](#10-демо-данные)
11. [Сценарий сквозного демо](#11-сценарий-сквозного-демо)

---

## 1. Общее описание системы

MentorHire — трёхсторонний маркетплейс, связывающий **компании**, **менторов** и **студентов** для обучения под конкретную вакансию. Компания создаёт запрос на обучение, система подбирает ментора по стеку с объяснением score, ментор сам выбирает студентов, ведёт обучение и сдаёт этапы. Оплата производится поэтапно через escrow: деньги уходят ментору только после подтверждения этапа компанией.

**Ключевые отличия от TechTrain:**
- Ментор сам выбирает студента (платформа не назначает пару).
- Оплата по результату: escrow + milestones; выплата только после подтверждения.
- Открытая модель для рынка СНГ.
- Прозрачный матчинг со score и текстовым объяснением.

**Архитектура:**
```
[React SPA (Vite)] ←→ [Django REST API] ←→ [PostgreSQL]
                            ↓
                    [SimpleJWT auth]
                    [Escrow FSM]
                    [Documents registry]
                    [Celery — задел под auto-release]
```

## 2. Требования к окружению

| Компонент | Версия | Примечание |
|---|---|---|
| Python | 3.11+ | |
| Django | 5.x | |
| Django REST Framework | 3.15+ | |
| SimpleJWT | 5.x | |
| PostgreSQL | 15+ | SQLite как fallback для локальной разработки |
| Node.js | 18+ | для Vite |
| Docker / Docker Compose | 24+ | для контейнерного запуска |

**Переменные окружения (`.env`):**
```
DATABASE_URL=postgres://user:pass@db:5432/mentorhire
SECRET_KEY=...
DEBUG=False
ALLOWED_HOSTS=localhost,127.0.0.1
JWT_SECRET=...
```

## 3. Структура проекта

```
mentorhire/
  docker-compose.yml
  README.md
  TECHNICAL.md
  USER_GUIDE.md
  DEPLOYMENT.md
  backend/
    config/                # settings, urls, wsgi
    apps/
      accounts/            # User, роли, JWT, регистрация
      skills/              # иерархия навыков
      contracts/           # TrainingRequest, Contract, Milestone, Enrollment
      payments/            # EscrowTransaction, ledger
      matching/            # скоринг и объяснения
      disputes/            # споры
      documents/           # реестр документов, подписи
      faq/                 # FAQ по ролям
      analytics/           # GMV, комиссия, отчёты
    requirements.txt
    manage.py
  frontend/
    src/
      cabinets/            # company / mentor / student / admin
      components/
      api/
    package.json
```

## 4. Модель данных

### accounts_user

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| email | varchar(255) | unique |
| role | varchar(20) | company / mentor / student / admin |
| password_hash | varchar(255) | |
| created_at | timestamp | |

### skills_skill

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| name | varchar(100) | |
| parent_id | UUID | FK → skills_skill, nullable (иерархия) |

### contracts_trainingrequest

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| company_id | UUID | FK → User |
| title | varchar(200) | |
| stack_requirements | jsonb | список skill_id + уровень |
| budget | numeric(12,2) | |
| headcount | int | |
| deadline | date | |
| status | varchar(20) | draft / open / matched / closed |

### contracts_contract

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| request_id | UUID | FK → TrainingRequest |
| company_id | UUID | FK → User |
| mentor_id | UUID | FK → User |
| total_amount | numeric(12,2) | |
| platform_fee_percent | numeric(5,2) | по умолчанию 15 |
| status | varchar(20) | draft / active / completed / cancelled |

### contracts_milestone

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| contract_id | UUID | FK → Contract |
| order_num | int | |
| title | varchar(200) | |
| amount | numeric(12,2) | |
| status | varchar(20) | pending / submitted / approved / disputed |
| due_date | date | |

### contracts_enrollment

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| contract_id | UUID | FK → Contract |
| student_id | UUID | FK → User |
| mentor_id | UUID | FK → User |
| status | varchar(20) | active / completed / dropped |

### payments_escrowtransaction

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| milestone_id | UUID | FK → Milestone |
| amount | numeric(12,2) | |
| status | varchar(20) | PENDING / AUTHORIZED / HELD / RELEASED / DISPUTED / REFUNDED / AUTO_RELEASED |
| event_id | varchar(100) | unique, идемпотентность |
| created_at | timestamp | |

### documents_document

| Поле | Тип | Примечание |
|---|---|---|
| id | UUID | PK |
| type | varchar(50) | mentorship_contract / student_consent / milestone_act / offer / certificate |
| contract_id | UUID | FK → Contract |
| body | text | текст документа |
| status | varchar(20) | pending_signature / signed / rejected |
| signed_by_company_at | timestamp | nullable |
| signed_by_mentor_at | timestamp | nullable |
| signed_by_student_at | timestamp | nullable |

### Инварианты (CHECK / бизнес-правила)

- Сумма `amount` по milestones контракта ≤ `contract.total_amount`.
- `release` возможен только при достаточном `held_amount`.
- Повторный `event_id` не создаёт вторую выплату.
- Ментор не может иметь активных enrollment больше, чем `capacity` в профиле.

## 5. API-эндпоинты

| Метод | Путь | Назначение | Роль |
|---|---|---|---|
| POST | `/api/auth/token/` | Получение JWT | все |
| POST | `/api/auth/register/` | Регистрация | все |
| GET | `/api/skills/tree/` | Иерархия навыков | все |
| POST | `/api/training-requests/` | Создать запрос на обучение | company |
| GET | `/api/training-requests/{id}/match/` | Топ-N менторов со score + explanation | company |
| POST | `/api/training-requests/{id}/select-mentor/` | Выбрать ментора → создать контракт | company |
| GET | `/api/contracts/{id}/student-pool/` | Пул студентов | mentor |
| POST | `/api/contracts/{id}/select-student/` | Выбрать студента | mentor |
| POST | `/api/milestones/{id}/submit/` | Сдать этап | mentor |
| POST | `/api/milestones/{id}/approve/` | Подтвердить → release (с `event_id`) | company |
| GET | `/api/escrow/transactions/` | Ledger транзакций | admin |
| GET | `/api/analytics/admin/` | GMV, комиссия | admin |
| GET | `/api/documents/` | Реестр документов | по роли |
| POST | `/api/documents/{id}/sign/` | Подписать документ | по роли |
| GET | `/api/faq/?audience=company\|mentor\|student\|admin` | FAQ по роли | все |

**Swagger:** `http://127.0.0.1:8000/api/docs/`
**API base:** `http://127.0.0.1:8000/api/`

**Пример ответа `/match/`:**
```json
[
  {
    "mentor_id": "...",
    "name": "Анна",
    "score": 0.94,
    "explanation": "Совпадение 94%: владеет Python, Django, PostgreSQL; 6 завершённых контрактов; свободна для 2 студентов"
  }
]
```

## 6. Алгоритм матчинга

```
score(request, mentor) =
    w1 * stack_match(request.stack, mentor.skills)
  + w2 * mentor.completed_contracts_normalized
  + w3 * mentor.rating_normalized
  - penalty_if_capacity_full(mentor)

# stack_match: доля требуемых навыков, покрытых ментором
# смежный навык через иерархию даёт вес 0.5
```

Ответ API всегда содержит `explanation` — человекочитаемое обоснование.

## 7. Escrow FSM

```
PENDING → AUTHORIZED → HELD → RELEASED
                          ├→ DISPUTED → REFUNDED | RELEASED
                          └→ AUTO_RELEASED (задел под Celery)
```

**Инварианты:**
- `milestone.sum ≤ contract.total_amount`.
- `release` только при достаточном `held_amount`.
- Повторный `event_id` не создаёт вторую выплату (идемпотентность).

**Комиссия платформы:** 15% от суммы выплаты, удерживается при `RELEASED`.

## 8. Документооборот

Автоматически создаются и ждут подписей сторон:

| Событие | Документ | Стороны |
|---|---|---|
| Выбор ментора / контракт | Договор менторства | компания ↔ ментор |
| Выбор студента | Согласие на обучение | студент ↔ ментор |
| Сдача этапа | Акт приёмки этапа | компания ↔ ментор |
| Оффер / найм | Оффер + сертификат завершения | компания ↔ студент |

**Кабинет → Документы:** реестр, просмотр текста, кнопки «Подписать» / «Отклонить».

## 9. Тестирование

- **Unit:** скоринг матчинга (pytest + фабрики), FSM escrow.
- **Integration:** полный цикл «контракт → этап → submit → approve → RELEASED».
- **Edge cases:** двойной `approve` с одинаковым `event_id` (идемпотентность), превышение capacity ментора, превышение суммы выплат над контрактом.

## 10. Демо-данные

`python manage.py seed_demo` создаёт:
- иерархию навыков (Backend → Python → Django …);
- демо-запрос TechCorp;
- контракт с ментором Анной;
- escrow HELD на весь бюджет;
- 2 enrollment;
- стартовые задачи.

**Демо-аккаунты:**

| Логин | Пароль | Роль |
|---|---|---|
| company | company123 | Компания |
| mentor | mentor123 | Ментор |
| student1 | student123 | Студент |
| student2 | student123 | Студент |
| admin | admin123 | Админ |

**FAQ-сид:** `python manage.py seed_faq_docs` — вопросы по роли + общие.

## 11. Сценарий сквозного демо

1. Войти как **company** → открыть запрос / создать новый со стеком Python/Django/PostgreSQL.
2. «Подобрать менторов» → увидеть score + explanation (например, «Совпадение 94%: владеет Python, Django…»).
3. Выбрать ментора → контракт `active`, бюджет в escrow `HELD`.
4. Войти как **mentor** → «Пул студентов» → выбрать 1–2 студентов (ментор выбирает, не платформа).
5. Создать задачу → войти как **student1** → сдать задачу.
6. Ментор: «Сдать этап» → компания: «Подтвердить выплату» → атомарный `RELEASED` + комиссия 15%.
7. Войти как **admin** → GMV, комиссия, ledger с `event_id` (идемпотентность).

---

## Что осталось дописать (чеклист разработчика)

- [ ] Полная OpenAPI-спецификация (после финализации эндпоинтов).
- [ ] ER-диаграмма с типами полей.
- [ ] Описание кодов ошибок для каждого эндпоинта.
- [ ] Настройка Celery для `AUTO_RELEASED` (сейчас — задел).