# MentorHire — Карта страниц (экранов)

**Версия:** 1.0
**Назначение:** описание всех страниц приложения, их маршрутов, ответственности и используемых API.

---

## Содержание

1. [Общие страницы](#0-общие-страницы)
2. [Кабинет компании](#1-кабинет-компании-role--company)
3. [Кабинет ментора](#2-кабинет-ментора-role--mentor)
4. [Кабинет студента](#3-кабинет-студента-role--student)
5. [Кабинет администратора](#4-кабинет-администратора-role--admin)
6. [Общие страницы внутри кабинета](#5-общие-страницы-внутри-кабинета)
7. [Модалки и вложенные компоненты](#6-модалки-и-вложенные-компоненты)
8. [Чек-лист по страницам](#7-чек-лист-по-страницам)

---

## 0. Общие страницы

Доступны всем / неавторизованным.

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Лендинг** | `/` | Описание платформы, кнопки «Войти» / «Регистрация», блок «как это работает» | — |
| **Регистрация** | `/register` | Выбор роли (company / mentor / student), email, пароль, валидация | `POST /auth/register/` |
| **Вход** | `/login` | Email + пароль, получение JWT, редирект в кабинет по роли | `POST /auth/token/` |
| **Восстановление пароля** | `/password-reset` | Запрос сброса пароля | `POST /auth/password-reset/` |
| **404 / 403 / 500** | `/404`, `/403`, `/500` | Дружелюбные экраны ошибок, ссылка «на главную» | — |

**Общий layout после входа:**
- Шапка: логотип, имя пользователя, роль, уведомления (колокольчик), выход.
- Боковое меню — зависит от роли.
- Контентная область — страница.

---

## 1. Кабинет компании (role = company)

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Дашборд** | `/company` | Сводка: активные контракты, этапы на подтверждение, бюджет в escrow, конверсия запросов | `GET /analytics/conversion/`, `GET /contracts/?company=` |
| **Мои запросы** | `/company/requests` | Список запросов с фильтром по статусу (draft / open / matched / closed), кнопка «Создать» | `GET /training-requests/` |
| **Создать/редактировать запрос** | `/company/requests/new`, `/company/requests/:id/edit` | Форма: название, стек (дерево навыков + уровень), бюджет, headcount, срок. Валидация | `POST/PATCH /training-requests/`, `GET /skills/tree/` |
| **Детали запроса + матчи** | `/company/requests/:id` | Карточка запроса, кнопка «Подобрать менторов», список менторов со score + explanation, выбор ментора | `GET /training-requests/:id/match/`, `POST /training-requests/:id/select-mentor/` |
| **Мои контракты** | `/company/contracts` | Список контрактов (active / completed / cancelled), фильтр | `GET /contracts/?company=` |
| **Детали контракта** | `/company/contracts/:id` | Этапы, статусы, прогресс студентов, суммы, кнопки «Подтвердить этап» / «Открыть спор» / «Отменить» | `GET /contracts/:id/`, `GET /contracts/:id/milestones/`, `POST /milestones/:id/approve/`, `POST /milestones/:id/dispute/`, `POST /contracts/:id/cancel/` |
| **Подтверждение этапа (модалка)** | на странице контракта | Просмотр акта, кнопка «Подтвердить» с `event_id` | `POST /milestones/:id/approve/` |
| **Открыть спор (модалка)** | на странице контракта | Причина, отправка | `POST /milestones/:id/dispute/` |
| **Документы** | `/company/documents` | Реестр: договор, акты, оффер; фильтр по типу/статусу; «Подписать» / «Отклонить» | `GET /documents/`, `POST /documents/:id/sign/`, `POST /documents/:id/reject/` |
| **Аналитика** | `/company/analytics` | Отчёт по конверсии: запросы → контракты → завершённые, фильтр по периоду | `GET /analytics/conversion/` |
| **Профиль компании** | `/company/profile` | Название, контактное лицо, смена пароля | `GET/PATCH /users/me/` |
| **FAQ** | `/company/faq` | Вопросы для компании + общие | `GET /faq/?audience=company` |

---

## 2. Кабинет ментора (role = mentor)

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Дашборд** | `/mentor` | Активные контракты, студенты, задачи на проверку, заработок за период | `GET /analytics/mentor/:id/`, `GET /contracts/?mentor=` |
| **Мой стек** | `/mentor/skills` | Список навыков с уровнем, добавление/удаление, ёмкость, формат, часовой пояс | `GET/PATCH /mentor/profile/`, `POST/DELETE /mentor/skills/`, `GET /skills/tree/` |
| **Запросы компаний** | `/mentor/requests` | Запросы, где стек совпадает; кнопка «Откликнуться» или ожидание приглашения | `GET /training-requests/?status=open` |
| **Мои контракты** | `/mentor/contracts` | Список контрактов (active / completed / cancelled) | `GET /contracts/?mentor=` |
| **Детали контракта** | `/mentor/contracts/:id` | Этапы, статусы, пул студентов, кнопки «Сдать этап», список enrollment | `GET /contracts/:id/`, `GET /contracts/:id/milestones/`, `GET /contracts/:id/student-pool/` |
| **Пул студентов** | `/mentor/contracts/:id/students` | Заявки студентов, навыки, цели; «Принять в обучение» с проверкой ёмкости | `GET /contracts/:id/student-pool/`, `POST /contracts/:id/select-student/` |
| **Обучение (по enrollment)** | `/mentor/enrollments/:id` | Задачи студента: создание, проверка сдач, фидбек, прогресс-трек | `GET/POST /enrollments/:id/tasks/`, `POST /tasks/:id/feedback/` |
| **Создать задачу (модалка)** | на странице enrollment | Название, описание, дедлайн, формат сдачи | `POST /enrollments/:id/tasks/` |
| **Сдать этап (модалка)** | на странице контракта | Проверка «все задачи accepted», отправка на подтверждение | `POST /milestones/:id/submit/` |
| **Документы** | `/mentor/documents` | Договор, согласия, акты; подпись/отклонение | `GET /documents/`, `POST /documents/:id/sign/` |
| **Аналитика** | `/mentor/analytics` | Заработок, завершённые контракты, средний рейтинг, активные студенты | `GET /analytics/mentor/:id/` |
| **Профиль** | `/mentor/profile` | Имя, контакты, формат, часовой пояс, смена пароля | `GET/PATCH /users/me/`, `GET/PATCH /mentor/profile/` |
| **FAQ** | `/mentor/faq` | Вопросы для ментора + общие | `GET /faq/?audience=mentor` |

---

## 3. Кабинет студента (role = student)

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Дашборд** | `/student` | Мои обучения, ближайшие дедлайны, прогресс, уведомления | `GET /enrollments/?student=`, `GET /notifications/` |
| **Мой профиль навыков** | `/student/skills` | Навыки с самооценкой, целевая вакансия, формат; редактирование | `GET/PATCH /student/profile/`, `POST/DELETE /student/skills/`, `GET /skills/tree/` |
| **Доступные контракты** | `/student/contracts` | Контракты, где требования пересекаются с навыками; «Подать заявку» | `GET /contracts/?status=active`, `POST /contracts/:id/apply/` |
| **Мои заявки** | `/student/applications` | Статусы заявок (pending / accepted / rejected) | `GET /student/applications/` |
| **Моё обучение** | `/student/enrollments` | Список enrollment (active / completed / dropped) | `GET /enrollments/?student=` |
| **Детали обучения** | `/student/enrollments/:id` | Задачи, дедлайны, сдачи, фидбек, прогресс-трек | `GET /enrollments/:id/tasks/`, `POST /tasks/:id/submit/` |
| **Сдать задачу (модалка)** | на странице обучения | Текст / ссылка / файл, отправка | `POST /tasks/:id/submit/` |
| **Документы** | `/student/documents` | Согласие, оффер, сертификат; подпись | `GET /documents/`, `POST /documents/:id/sign/` |
| **Профиль** | `/student/profile` | Имя, контакты, смена пароля | `GET/PATCH /users/me/` |
| **FAQ** | `/student/faq` | Вопросы для студента + общие | `GET /faq/?audience=student` |

---

## 4. Кабинет администратора (role = admin)

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Дашборд** | `/admin` | GMV, комиссия, активные контракты, открытые споры, конверсия | `GET /analytics/gmv/`, `GET /analytics/conversion/`, `GET /disputes/?status=open` |
| **Пользователи** | `/admin/users` | Список с фильтром по роли, блокировка/разблокировка | `GET /users/`, `POST /users/:id/block/` |
| **Справочник навыков** | `/admin/skills` | Дерево навыков: создание, редактирование, удаление (с проверкой связей) | `GET /skills/tree/`, `POST/PATCH/DELETE /skills/` |
| **Споры** | `/admin/disputes` | Список споров (open / resolved), фильтр | `GET /disputes/` |
| **Детали спора** | `/admin/disputes/:id` | История задач, фидбек, переписка, кнопки решения (released / refunded / split) | `GET /disputes/:id/`, `POST /disputes/:id/resolve/` |
| **Ledger транзакций** | `/admin/ledger` | Все escrow-транзакции, фильтр по периоду/статусу/контракту, экспорт CSV | `GET /analytics/ledger/?format=csv` |
| **GMV и комиссия** | `/admin/analytics/gmv` | Отчёт по месяцам, суммы, количество контрактов | `GET /analytics/gmv/` |
| **FAQ** | `/admin/faq` | CRUD вопросов по аудиториям | `GET/POST/PATCH/DELETE /faq/` |
| **Документы (обзор)** | `/admin/documents` | Все документы, статусы подписей (для аудита) | `GET /documents/` |
| **Профиль** | `/admin/profile` | Смена пароля | `GET/PATCH /users/me/` |

---

## 5. Общие страницы внутри кабинета

| Страница | Маршрут | За что отвечает | API |
|---|---|---|---|
| **Уведомления** | `/notifications` | Список уведомлений, отметка «прочитано», фильтр | `GET /notifications/`, `POST /notifications/:id/read/` |
| **Документы** | `/{role}/documents` | Реестр по роли, просмотр текста, подпись/отклонение | `GET /documents/`, `POST /documents/:id/sign/` |
| **FAQ** | `/{role}/faq` | Вопросы по роли + общие | `GET /faq/?audience=` |
| **Профиль** | `/{role}/profile` | Личные данные, смена пароля | `GET/PATCH /users/me/` |
| **Страница ошибки / нет доступа** | `/403` | Если роль не совпадает с маршрутом | — |

---

## 6. Модалки и вложенные компоненты

Не отдельные страницы, но несут бизнес-логику и должны быть описаны в документации:

- **Подтверждение этапа** (company) — просмотр акта, `event_id`, кнопка «Подтвердить».
- **Открыть спор** (company / mentor) — причина, отправка.
- **Сдать этап** (mentor) — проверка «все задачи accepted», отправка.
- **Создать задачу** (mentor) — форма.
- **Сдать задачу** (student) — текст / ссылка / файл.
- **Фидбек по задаче** (mentor) — комментарий + вердикт.
- **Подписать документ** (все) — просмотр текста, подпись/отклонение.
- **Выбрать ментора** (company) — карточка + подтверждение бюджета.
- **Принять студента** (mentor) — проверка ёмкости.
- **Разрешить спор** (admin) — выбор решения.
- **Блокировка пользователя** (admin) — подтверждение.

---

## 7. Чек-лист по страницам

- [ ] Редирект по роли после логина: company → `/company`, mentor → `/mentor`, student → `/student`, admin → `/admin`.
- [ ] Защита маршрутов на фронте: `<ProtectedRoute role="company">` — проверка роли из JWT до рендера.
- [ ] Пустые состояния для каждой страницы («У вас пока нет запросов», «Нет доступных контрактов», «Нет уведомлений»).
- [ ] Загрузка / ошибки для каждого API-запроса: скелетон, сообщение об ошибке, кнопка «Повторить».
- [ ] Подтверждения для критических действий: подтвердить выплату, отменить контракт, открыть спор, заблокировать пользователя.
- [ ] После успешного действия в модалке — обновить список (refetch) и показать тост.
- [ ] Страница деталей контракта — центральная для company и mentor; на ней сходятся этапы, студенты, документы, споры.
- [ ] Страница обучения (enrollment) — центральная для mentor и student; на ней задачи, сдачи, фидбек, прогресс.

---

## Приложение. Структура React-роутинга (рекомендация)

```
src/
  routes/
    PublicRoutes.tsx        # /, /login, /register, /password-reset
    CompanyRoutes.tsx       # /company/*
    MentorRoutes.tsx        # /mentor/*
    StudentRoutes.tsx       # /student/*
    AdminRoutes.tsx         # /admin/*
    ProtectedRoute.tsx      # проверка JWT + роли
  layouts/
    PublicLayout.tsx
    CabinetLayout.tsx       # шапка + боковое меню по роли
  pages/
    company/ ...
    mentor/ ...
    student/ ...
    admin/ ...
  components/
    modals/ ...
    tables/ ...
    forms/ ...
```