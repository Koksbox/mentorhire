# Словарь данных MentorHire

Типы указаны для PostgreSQL. Пустая строка у текстовых полей — это `NOT NULL` и значение по умолчанию `''`, а не `NULL`. `id` везде — `BIGINT`, первичный ключ, генерируется базой.

Общие ограничения, которые повторяются: внешний ключ назван в колонке «связь», уникальность и `CHECK` — в колонке «ограничение».

## accounts_user

Пользователь. Одна роль на учётную запись.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| password | VARCHAR(128) | нет | | Хеш, не открытый пароль |
| last_login | TIMESTAMPTZ | да | | |
| is_superuser | BOOLEAN | нет | | Служебный флаг Django |
| username | VARCHAR(150) | нет | UNIQUE | Логин |
| first_name | VARCHAR(150) | нет | | |
| last_name | VARCHAR(150) | нет | | |
| email | VARCHAR(254) | нет | | |
| is_staff | BOOLEAN | нет | | Вход в админку Django |
| is_active | BOOLEAN | нет | | Блокировка входа, строка не удаляется |
| date_joined | TIMESTAMPTZ | нет | | |
| role | VARCHAR(20) | нет | CHECK: company, mentor, student, admin | |
| display_name | VARCHAR(120) | нет | | Имя на платформе |

## accounts_companyprofile

Один профиль на пользователя с ролью компании. `user_id` UNIQUE, FK → `accounts_user`, ON DELETE CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| user_id | BIGINT | нет | UNIQUE, FK | |
| company_name | VARCHAR(200) | нет | | |
| description | TEXT | нет | | |
| what_we_do | TEXT | нет | | |
| industry | VARCHAR(40) | нет | | Сфера, список в приложении |
| company_size | VARCHAR(20) | нет | | |
| website | VARCHAR(200) | нет | | |
| city | VARCHAR(120) | нет | | |
| primary_domain | VARCHAR(40) | нет | | |
| roles_to_train | VARCHAR(255) | нет | | Кого учат |
| employee_type | VARCHAR(30) | нет | | |
| skills_looking_for | TEXT | нет | | Свободный текст, не справочник навыков |
| entry_level | SMALLINT | нет | CHECK 1…5 | |
| target_level | SMALLINT | нет | CHECK 1…5 | |
| training_goals | TEXT | нет | | |
| hire_after_training | BOOLEAN | нет | | |
| preferred_mentor_profile | TEXT | нет | | |

## accounts_mentorprofile

Один профиль на ментора. `user_id` UNIQUE, FK → `accounts_user`, CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| user_id | BIGINT | нет | UNIQUE, FK | |
| bio | TEXT | нет | | |
| experience_years | INTEGER | нет | | |
| format | VARCHAR(20) | нет | | online, offline, hybrid |
| city | VARCHAR(120) | нет | | |
| capacity | INTEGER | нет | CHECK ≥ 1 | Сколько студентов может вести |
| rating | NUMERIC(3,2) | нет | CHECK 0…5 | |
| portfolio_url | VARCHAR(200) | нет | | |
| completed_contracts | INTEGER | нет | | |
| domain | VARCHAR(40) | нет | | |
| industries | VARCHAR(120) | нет | | |
| specializations | TEXT | нет | | |
| current_role | VARCHAR(120) | нет | В SQL имя в кавычках: это служебное слово PostgreSQL | |
| languages | VARCHAR(120) | нет | | |
| who_i_seek | TEXT | нет | | |
| student_min_level | SMALLINT | нет | CHECK 1…5 | |
| student_max_level | SMALLINT | нет | CHECK 1…5 | |
| outcome_level | SMALLINT | нет | CHECK 1…5 | |
| prepares_for_roles | VARCHAR(255) | нет | | |
| teaching_approach | TEXT | нет | | |
| looking_for_companies | TEXT | нет | | |

## accounts_studentprofile

Один профиль на студента. `user_id` UNIQUE, FK → `accounts_user`, CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| user_id | BIGINT | нет | UNIQUE, FK | |
| bio | TEXT | нет | | |
| goal | VARCHAR(255) | нет | | |
| city | VARCHAR(120) | нет | | |
| format | VARCHAR(20) | нет | | online, offline, hybrid |
| learning_score | NUMERIC(4,2) | нет | | Оценка для подбора |
| status | VARCHAR(30) | нет | | Статус анкеты |
| education | VARCHAR(255) | нет | | |
| experience_summary | TEXT | нет | | |
| target_domain | VARCHAR(40) | нет | | |
| target_role | VARCHAR(120) | нет | | |
| current_level | SMALLINT | нет | CHECK 1…5 | |
| desired_level | SMALLINT | нет | CHECK 1…5 | |
| skills_have | TEXT | нет | | Комментарий, навыки-ссылки в profile_skill |
| skills_want | TEXT | нет | | |
| looking_for_mentor_in | TEXT | нет | | |
| availability_hours | INTEGER | нет | CHECK 1…60 | Часов в неделю |
| languages | VARCHAR(120) | нет | | |
| motivation | TEXT | нет | | |

## skills_skill

Справочник. Дерево: `parent_id` FK на эту же таблицу, NULL у корня, ON DELETE CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| name | VARCHAR(120) | нет | UNIQUE | |
| slug | VARCHAR(140) | нет | UNIQUE | |
| description | TEXT | нет | | |
| parent_id | BIGINT | да | FK | Родительский навык |

Индекс: `skill_parent_idx (parent_id)`.

## skills_profileskill

Промежуточная таблица многие-ко-многим. Либо навык пользователя, либо навык запроса.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| user_id | BIGINT | да | FK → accounts_user, CASCADE | |
| training_request_id | BIGINT | да | FK → contracts_trainingrequest, CASCADE | |
| skill_id | BIGINT | нет | FK → skills_skill, CASCADE | |
| level | SMALLINT | нет | CHECK 1…5 | |
| is_verified | BOOLEAN | нет | | |
| owner_type | VARCHAR(20) | нет | | mentor, student или request |

`profileskill_one_owner`: ровно одна из ссылок `user_id` / `training_request_id` заполнена. Уникальные частичные индексы `uniq_user_skill` и `uniq_request_skill`. Индекс `profileskill_skill_idx`.

## contracts_trainingrequest

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| company_id | BIGINT | нет | FK → accounts_user, CASCADE | |
| title | VARCHAR(255) | нет | | |
| description | TEXT | нет | | |
| budget | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| deadline | DATE | да | | |
| headcount | INTEGER | нет | CHECK ≥ 1 | Мест |
| status | VARCHAR(20) | нет | CHECK: open, matched, closed, cancelled | Физически строка не удаляется |
| created_at | TIMESTAMPTZ | нет | | |
| role_to_train | VARCHAR(120) | нет | | |
| domain | VARCHAR(40) | нет | | |
| employee_type | VARCHAR(30) | нет | | |
| entry_level | SMALLINT | нет | CHECK 1…5 | |
| target_level | SMALLINT | нет | CHECK 1…5 | |
| skills_focus | TEXT | нет | | |
| success_criteria | TEXT | нет | | |

Индекс: `req_company_status_idx (company_id, status)`.

## contracts_trainingcontract

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| request_id | BIGINT | нет | FK → trainingrequest, CASCADE | |
| company_id | BIGINT | нет | FK → accounts_user, CASCADE | |
| mentor_id | BIGINT | нет | FK → accounts_user, CASCADE | |
| total_amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| platform_fee_rate | NUMERIC(5,4) | нет | CHECK 0…1 | Доля комиссии, по умолчанию 0.15 |
| status | VARCHAR(20) | нет | CHECK: draft, pending_mentor, active, completed, cancelled | |
| created_at | TIMESTAMPTZ | нет | | |
| activated_at | TIMESTAMPTZ | да | | |
| completed_at | TIMESTAMPTZ | да | | |

Индексы: `contract_company_status_idx`, `contract_mentor_status_idx`, `contract_request_idx`.

## contracts_contractmilestone

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | FK → trainingcontract, CASCADE | |
| order | INTEGER | нет | UNIQUE вместе с contract_id, CHECK ≥ 1 | Номер этапа |
| title | VARCHAR(200) | нет | | |
| amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| criteria | TEXT | нет | | |
| status | VARCHAR(20) | нет | CHECK: pending, submitted, approved, disputed, released | |
| due_date | DATE | да | | |
| submitted_at | TIMESTAMPTZ | да | | |
| approved_at | TIMESTAMPTZ | да | | |

## contracts_studentapplication

Одна заявка студента на контракт.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | FK, UNIQUE вместе со student_id | |
| student_id | BIGINT | нет | FK → accounts_user, CASCADE | |
| cover_letter | TEXT | нет | | |
| status | VARCHAR(20) | нет | CHECK: applied, selected, rejected, withdrawn | |
| applied_at | TIMESTAMPTZ | нет | | |
| selected_by_mentor | BOOLEAN | нет | | |

Индекс: `application_student_idx`.

## contracts_enrollment

Одно обучение студента на контракт.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | FK, UNIQUE вместе со student_id | |
| student_id | BIGINT | нет | FK → accounts_user | |
| mentor_id | BIGINT | нет | FK → accounts_user | |
| started_at | TIMESTAMPTZ | нет | | |
| status | VARCHAR(20) | нет | CHECK: active, completed, dropped | |
| hire_status | VARCHAR(20) | нет | CHECK: training, ready, interview, offered, hired, rejected | Решение о найме |
| progress_note | VARCHAR(255) | нет | | |
| company_note | TEXT | нет | | |

Индексы: `enroll_mentor_status_idx`, `enrollment_student_idx`. Все три внешних ключа — ON DELETE CASCADE.

## contracts_task

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| enrollment_id | BIGINT | нет | FK → enrollment, CASCADE | |
| title | VARCHAR(200) | нет | | |
| description | TEXT | нет | | |
| due_date | DATE | да | | |
| status | VARCHAR(20) | нет | CHECK: todo, in_progress, submitted, done, revision | Удалять в приложении можно только todo |
| created_at | TIMESTAMPTZ | нет | | |

Индекс: `task_enrollment_idx`.

## contracts_taskfeedback

Один отзыв на задачу. `task_id` UNIQUE, FK CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| task_id | BIGINT | нет | UNIQUE, FK | |
| student_submission | TEXT | нет | | Текст сдачи |
| mentor_comment | TEXT | нет | | |
| reviewed_at | TIMESTAMPTZ | да | | |

## payments_escrowaccount

Один счёт на контракт. `contract_id` UNIQUE, FK CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | UNIQUE, FK | |
| funded_amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | Сколько внесли |
| held_amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | Сколько ещё в резерве |
| released_amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| refunded_amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| status | VARCHAR(30) | нет | CHECK: empty, funded, partially_released, released, refunded, frozen | |
| updated_at | TIMESTAMPTZ | нет | | |

## payments_escrowtransaction

Журнал только на добавление со стороны приложения. `event_id` UNIQUE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | FK CASCADE | |
| milestone_id | BIGINT | да | FK, ON DELETE SET NULL | |
| amount | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| platform_fee | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| mentor_payout | NUMERIC(12,2) | нет | CHECK ≥ 0 | |
| status | VARCHAR(20) | нет | | pending, held, released и другие статусы операции |
| tx_type | VARCHAR(20) | нет | CHECK: fund, release, refund, fee, adjustment | |
| event_id | VARCHAR(64) | нет | UNIQUE | Ключ идемпотентности |
| actor_id | BIGINT | да | FK → accounts_user, SET NULL | Кто вызвал |
| note | VARCHAR(255) | нет | | |
| created_at | TIMESTAMPTZ | нет | | |
| released_at | TIMESTAMPTZ | да | | |

Индексы: `escrow_tx_contract_type_idx`, `escrow_tx_milestone_idx`.

## disputes_dispute

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| contract_id | BIGINT | нет | FK CASCADE | |
| milestone_id | BIGINT | да | FK, SET NULL | |
| opened_by_id | BIGINT | нет | FK CASCADE | |
| resolved_by_id | BIGINT | да | FK, SET NULL | Администратор |
| reason | TEXT | нет | | |
| status | VARCHAR(30) | нет | CHECK: open, resolved_release, resolved_refund, resolved_split | |
| resolution | TEXT | нет | | |
| created_at | TIMESTAMPTZ | нет | | |
| resolved_at | TIMESTAMPTZ | да | | |

Индексы: `dispute_status_idx`, `dispute_contract_idx`.

## documents_platformdocument

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| doc_type | VARCHAR(40) | нет | | mentoring_agreement, training_consent, milestone_act, offer_letter, completion_cert, nda |
| title | VARCHAR(255) | нет | | |
| body | TEXT | нет | | |
| status | VARCHAR(30) | нет | CHECK: draft, pending, partially_signed, signed, rejected, archived | |
| contract_id | BIGINT | да | FK CASCADE | |
| enrollment_id | BIGINT | да | FK CASCADE | |
| milestone_id | BIGINT | да | FK CASCADE | |
| created_by_id | BIGINT | да | FK, SET NULL | |
| created_at | TIMESTAMPTZ | нет | | |
| updated_at | TIMESTAMPTZ | нет | | |
| signed_at | TIMESTAMPTZ | да | | |

Индекс: `document_contract_idx`.

## documents_documentsignature

Промежуточная таблица документа и подписанта. Пара `(document_id, signer_id)` уникальна. Оба FK — CASCADE.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| document_id | BIGINT | нет | FK, часть UNIQUE | |
| signer_id | BIGINT | нет | FK, часть UNIQUE | |
| party_role | VARCHAR(20) | нет | | company, mentor, student, admin |
| status | VARCHAR(20) | нет | CHECK: pending, signed, rejected | |
| comment | VARCHAR(255) | нет | | |
| signed_at | TIMESTAMPTZ | да | | |

## documents_faqitem

Справочник без внешнего ключа.

| Поле | Тип | NULL | Ограничение | Смысл |
|---|---|---|---|---|
| id | BIGINT | нет | PK | |
| audience | VARCHAR(20) | нет | CHECK: all, company, mentor, student, admin | |
| category | VARCHAR(80) | нет | | |
| question | VARCHAR(300) | нет | | |
| answer | TEXT | нет | | |
| order | INTEGER | нет | | Порядок на странице |
| is_published | BOOLEAN | нет | | |

Индекс: `faq_audience_pub_idx (audience, is_published)`.
