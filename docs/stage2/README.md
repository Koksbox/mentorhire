# Этап. Проектирование и разработка базы данных

База сделана под MentorHire, по спецификации первого этапа. СУБД по заданию проекта — PostgreSQL. Если переменная `DATABASE_URL` не задана, приложение поднимает ту же схему в файле SQLite, чтобы кабинет открывался без отдельного сервера.

## Нормальная форма

Схема в третьей нормальной форме.

Первая. В ячейках нет списков. Навык пользователя и навык запроса — отдельные строки `skills_profileskill`, а не строка «Python, Django» в роли ключа. Текстовые поля вроде `skills_have` — свободный комментарий человека, по ним ничего не связывается.

Вторая. У каждой таблицы суррогатный ключ `id`. Составные уникальности `(contract_id, student_id)` и `(contract_id, order)` относятся ко всей строке заявки, обучения или этапа. Отдельного атрибута, который зависел бы только от студента или только от номера этапа, в этих таблицах нет.

Третья. Название компании лежит в `accounts_companyprofile`. В запросе и контракте хранится `company_id`, а не копия названия. Сумма этапа не вычисляется из других столбцов той же строки: она записывается при создании и проверяется ограничением `amount >= 0`. Комиссия в журнале — отдельная строка `tx_type = fee`, а не поле, из которого потом заново собирается платёж.

## Связи

Один-ко-многим: компания и её запросы, контракт и этапы, обучение и задачи, навык и дочерние навыки.

Один-к-одному: пользователь и профиль его роли, контракт и счёт escrow, задача и отзыв по ней.

Многие-ко-многим через промежуточные таблицы:

- пользователь и навык, а также запрос и навык, через `skills_profileskill`;
- документ и подписант через `documents_documentsignature`.

У строки навыка профиля заполнен либо `user_id`, либо `training_request_id`. Это проверяет `profileskill_one_owner`. Пара пользователь–навык и пара запрос–навык уникальны.

Внешние ключи стоят на всех ссылках. У журнала выплат `event_id` уникален, чтобы одна и та же выплата не записалась дважды. Деньги и уровни закрыты `CHECK`: бюджет и суммы не отрицательные, уровни от 1 до 5, комиссия от 0 до 1, статусы только из известного списка. Индексы стоят на фильтрах списков: компания и статус запроса, компания и статус контракта, ментор и статус обучения, тип операции журнала, статус спора, аудитория FAQ.

`FAQItem` — справочник без внешнего ключа. Он не рисуется на диаграмме связей, поля есть в словаре.

Рисунок: `diagrams/er.png`.

## Как поднять схему

Два способа, на одну и ту же модель. На одной базе их не смешивают.

Приложение, через ORM:

```text
cd backend
python manage.py migrate
python manage.py seed_demo
python manage.py seed_faq_docs
```

`migrate` создаёт таблицы, ключи, индексы и `CHECK`. `seed_demo` и `seed_faq_docs` наполняют кабинеты. Логины демо: `company` / `company123`, `mentor` / `mentor123`, `student1` / `student123`, `admin` / `admin123`.

Чистый PostgreSQL, скриптами этого каталога:

```text
psql -d mentorhire -f docs/stage2/schema.sql
psql -d mentorhire -f docs/stage2/seed.sql
psql -d mentorhire -f docs/stage2/crud.sql
```

Пароль пользователей в `seed.sql` — `demo123`. `crud.sql` сам откатывает транзакцию, строки из `seed.sql` остаются.

Скрипты прогнаны на локальном PostgreSQL 16: база `mentorhire`, пользователь `mentor`, пароль `mentor`, порт `5433`. Контейнер называется `mentorhire-pg`. Остановить его: `docker stop mentorhire-pg`.

Служебные таблицы Django (`auth_group`, `django_session`, `django_migrations` и связи пользователя с группами) создаёт `migrate`. В предметной схеме их нет: это не данные MentorHire.

## Подключение из приложения

Настройка в `backend/config/settings.py`. Если задан `DATABASE_URL` вида `postgres://user:password@host:5432/mentorhire`, Django берёт PostgreSQL. Иначе файл `backend/db.sqlite3`.

Модели ORM — классы в `backend/apps/*/models.py`. Таблица не переименована, поэтому класс `TrainingRequest` пишет в `contracts_trainingrequest`. Ограничения из `schema.sql` повторены в `Meta.constraints` и `Meta.indexes`, миграции `0002`–`0004` добавляют их в уже существующую базу.

Примеры из кода, не отдельные учебные функции.

Регистрация создаёт пользователя и один профиль. Пароль в ответ не кладётся, в базе остаётся хеш. Роль `admin` сериализатор не принимает.

```python
user = User.objects.create_user(...)
CompanyProfile.objects.create(user=user, company_name=...)
```

Метод `RegisterSerializer.create` в `backend/apps/accounts/serializers.py`.

Выбор ментора в `apps/contracts/services.py` создаёт контракт, этапы и резерв:

```python
contract = TrainingContract.objects.create(
    request=training_request,
    company=company,
    mentor=mentor,
    total_amount=training_request.budget,
    platform_fee_rate=fee,
    status=TrainingContract.Status.PENDING_MENTOR,
)
get_or_create_escrow(contract)
fund_escrow(contract, training_request.budget, company)
```

Подтверждение этапа пишет строки журнала. Повтор того же `event_id` не создаёт вторую выплату: поле уникально и в модели, и в `schema.sql`.

Чтение списков — обычные `filter` по роли. Например, компания видит свои запросы, ментор — открытые. Удаление задачи в коде разрешено только при статусе `todo`. Удаление строки `payments_escrowtransaction` метод API не публикует. В `crud.sql` такой `DELETE` есть, чтобы операция была показана на своей тестовой строке, и тут же откатывается.

Словарь полей: `dictionary.md`. Запросы: `crud.sql`.
