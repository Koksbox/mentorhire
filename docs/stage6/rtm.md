# Матрица трассируемости после серверной части

Статус «Реализовано» значит, что правило проверяется сервером. Экранные пункты отмечены отдельно: их код уже был в интерфейсе, на этом этапе я его не менял.

| ID | Статус | Реализация |
|---|---|---|
| ФТ-1 | Реализовано | `accounts/services.py` register_user, `accounts/serializers.py` RegisterSerializer, POST /auth/register/ |
| ФТ-2 | Реализовано | SimpleJWT `/auth/token/` и `/auth/token/refresh/`, неактивный пользователь не входит |
| ФТ-3 | Реализовано | пароль только в хеше, сериализаторы пользователя поле password не отдают |
| ФТ-4 | Реализовано | `accounts/services.py` role_profile, GET /me/ |
| ФТ-5 | Реализовано | require_profile company, GET/PATCH /profiles/company/ |
| ФТ-6 | Реализовано | require_profile mentor, GET/PATCH /profiles/mentor/ |
| ФТ-7 | Реализовано | require_profile student, GET/PATCH /profiles/student/ |
| ФТ-8 | Реализовано | метода удаления пользователя нет |
| ФТ-9 | Реализовано | admin_users, toggle_block, GET /users/?role=, POST /users/{id}/block/ |
| ФТ-10 | Реализовано | `skills/services.py` create_skill, update_skill, skills_queryset, build_skill_tree |
| ФТ-11 | Реализовано | delete_skill отказывает, если есть дети или ProfileSkill |
| ФТ-12 | Реализовано | attach_profile_skill, delete_my_skill, /me/skills/ |
| ФТ-13 | Реализовано | save_request, POST /training-requests/ |
| ФТ-14 | Реализовано | requests_for, фильтр status в SQL |
| ФТ-15 | Реализовано | get_request_for_actor и PATCH только владельцу |
| ФТ-16 | Реализовано | физического DELETE запроса нет, закрытие сменой status |
| ФТ-17 | Реализовано | `matching/services.py` match_mentors, GET …/match/ |
| ФТ-18 | Реализовано | select_mentor: один контракт, escrow funded, запрос matched |
| ФТ-19 | Реализовано | contracts_for, фильтр status |
| ФТ-20 | Реализовано | get_contract, чужой контракт 404 |
| ФТ-21 | Реализовано | cancel_contract, повтор без второго refund, approve отвергает cancelled |
| ФТ-22 | Реализовано | apply_student, повтор — ошибка |
| ФТ-23 | Реализовано | my_applications, фильтр status |
| ФТ-24 | Реализовано | mentor_contract, applications_for_contract, student-pool |
| ФТ-25 | Реализовано | select_student, ёмкость и headcount |
| ФТ-26 | Реализовано | enrollments_for, get_enrollment |
| ФТ-27 | Реализовано | create_task и пустой TaskFeedback |
| ФТ-28 | Реализовано | update_task, пустая сдача не меняет status |
| ФТ-29 | Реализовано | review_decision done/revision, пустой комментарий на revision — ошибка |
| ФТ-30 | Реализовано | delete_task только todo и только ментор |
| ФТ-31 | Реализовано | payments submit_milestone |
| ФТ-32 | Реализовано | approve_and_release_milestone, уникальный event_id |
| ФТ-33 | Реализовано | disputes open_dispute, freeze_escrow |
| ФТ-34 | Реализовано | disputes_for, resolve_dispute |
| ФТ-35 | Реализовано | documents_for, get_document, sign_document. Удаления подписанного документа нет |
| ФТ-36 | Реализовано | faq_for, create_faq, update_faq, delete_faq |
| ФТ-37 | Реализовано | reports company_conversion |
| ФТ-38 | Реализовано | reports gmv_by_month, чужая роль — пустой 403 |
| ФТ-39 | Реализовано | ledger_queryset, ledger_csv. PATCH/DELETE журнала нет |
| ФТ-40 | Реализовано | reports mentor_earnings |
| ФТ-41 | Экран | уведомления собирает интерфейс из списков, отдельной таблицы нет. `frontend/src/components/AppShell.jsx` |
| ФТ-42 | Экран | страницы 403 кабинетов уже были во фронтенде |
| ФТ-43 | Экран | сообщения форм и повтор запроса — фронтенд, этот этап их не менял |
| НФТ-1 | Реализовано | Django 5, DRF, React/Vite, PostgreSQL или SQLite без DATABASE_URL |
| НФТ-2 | Реализовано | выборки с фильтром в ORM и срез до 100 строк |
| НФТ-3 | Реализовано | JWT-сессии. Второй approve того же этапа, даже с другим event_id, не пишет вторую выплату |
| НФТ-4 | Реализовано | схема без отдельного шардирования, объём ограничен типами полей |
| НФТ-5 | Реализовано | JWT по умолчанию, открыты регистрация, токен, навыки и FAQ. Пароль в JSON не отдаётся |
| НФТ-6 | Реализовано | чужая роль и чужой объект дают 403 или 404 и не пишут строку |
| НФТ-7 | Реализовано | approve_and_release_milestone в одной транзакции |
| НФТ-8 | Реализовано | уникальный event_id, повтор возвращает прежний escrow |
| НФТ-9 | Реализовано | единый `detail`, 400 на проверке полей, 201 на создании, 200 на чтении |
| НФТ-10 | Экран | русские подписи кабинетов уже во фронтенде, этот этап их не менял |
