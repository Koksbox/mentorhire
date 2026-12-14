-- Тестовые данные для схемы schema.sql.
-- Пароль у всех пользователей: demo123
-- Это отдельный набор для SQL. Демо кабинетов приложения наполняет seed_demo.

BEGIN;

INSERT INTO accounts_user (id, password, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined, role, display_name)
VALUES
    (1, 'pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', TRUE, 'admin', '', '', 'admin@mentorhire.local', TRUE, TRUE, NOW(), 'admin', 'Админ'),
    (2, 'pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'company', '', '', 'hr@techcorp.local', FALSE, TRUE, NOW(), 'company', 'TechCorp HR'),
    (3, 'pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'mentor', '', '', 'mentor@mentorhire.local', FALSE, TRUE, NOW(), 'mentor', 'Ментор'),
    (4, 'pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'student1', '', '', 'student1@mentorhire.local', FALSE, TRUE, NOW(), 'student', 'Студент 1'),
    (5, 'pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'student2', '', '', 'student2@mentorhire.local', FALSE, TRUE, NOW(), 'student', 'Студент 2');

INSERT INTO accounts_companyprofile (
    id, user_id, company_name, description, what_we_do, industry, company_size, website, city,
    primary_domain, roles_to_train, employee_type, skills_looking_for, entry_level, target_level,
    training_goals, hire_after_training, preferred_mentor_profile
) VALUES (
    1, 2, 'TechCorp', 'Продуктовая IT-компания', 'B2B SaaS для логистики', 'it_product', '51-200',
    'https://techcorp.example', 'Москва', 'backend', 'Junior Python', 'new_hire',
    'Python, Django, PostgreSQL', 1, 3, 'Выход на учебный проект', TRUE, 'Практик с опытом Django'
);

INSERT INTO accounts_mentorprofile (
    id, user_id, bio, experience_years, format, city, capacity, rating, portfolio_url, completed_contracts,
    domain, industries, specializations, "current_role", languages, who_i_seek,
    student_min_level, student_max_level, outcome_level, prepares_for_roles, teaching_approach, looking_for_companies
) VALUES (
    1, 3, 'Веду бэкенд на Django', 6, 'online', 'Казань', 3, 4.80, 'https://mentor.example', 4,
    'backend', 'fintech', 'Django, PostgreSQL', 'Senior Backend', 'Русский', 'Джуны и свитчеры',
    1, 3, 3, 'Junior Backend', 'Задачи и разбор кода', 'Продуктовые команды'
);

INSERT INTO accounts_studentprofile (
    id, user_id, bio, goal, city, format, learning_score, status, education, experience_summary,
    target_domain, target_role, current_level, desired_level, skills_have, skills_want,
    looking_for_mentor_in, availability_hours, languages, motivation
) VALUES
    (1, 4, 'Учусь на бэкенд', 'Оффер джуна', 'Москва', 'online', 0.60, 'student', 'Бакалавриат',
     'Пет-проект на Python', 'backend', 'Junior Python', 2, 3, 'Python', 'Django и SQL',
     'Практик', 12, 'Русский', 'Хочу дойти до оффера'),
    (2, 5, 'Перехожу из аналитики', 'Понять Django', 'Тула', 'online', 0.40, 'student', 'Курсы',
     'SQL в таблицах', 'backend', 'Junior Python', 1, 3, 'SQL', 'Python',
     'Терпеливый ментор', 8, 'Русский', 'Смена сферы');

INSERT INTO skills_skill (id, name, slug, description, parent_id) VALUES
    (1, 'Backend', 'backend', 'Серверная разработка', NULL),
    (2, 'Python', 'python', 'Язык Python', 1),
    (3, 'PostgreSQL', 'postgresql', 'Реляционная СУБД', 1);

INSERT INTO contracts_trainingrequest (
    id, company_id, title, description, budget, deadline, headcount, status, created_at,
    role_to_train, domain, employee_type, entry_level, target_level, skills_focus, success_criteria
) VALUES (
    1, 2, 'Django для джуна', 'Довести двух студентов до учебного API', 300000.00, DATE '2026-06-01',
    2, 'matched', NOW(), 'Junior Python', 'backend', 'new_hire', 1, 3, 'Django и SQL', 'Рабочий API и тесты'
);

INSERT INTO skills_profileskill (id, user_id, training_request_id, skill_id, level, is_verified, owner_type) VALUES
    (1, 3, NULL, 2, 5, TRUE, 'mentor'),
    (2, 3, NULL, 3, 4, TRUE, 'mentor'),
    (3, 4, NULL, 2, 2, FALSE, 'student'),
    (4, NULL, 1, 2, 3, FALSE, 'request'),
    (5, NULL, 1, 3, 3, FALSE, 'request');

INSERT INTO contracts_trainingcontract (
    id, request_id, company_id, mentor_id, total_amount, platform_fee_rate, status, created_at, activated_at, completed_at
) VALUES (
    1, 1, 2, 3, 300000.00, 0.1500, 'active', NOW(), NOW(), NULL
);

INSERT INTO contracts_contractmilestone (id, contract_id, "order", title, amount, criteria, status, due_date) VALUES
    (1, 1, 1, 'Учебный модуль', 150000.00, 'Студент сдал первые задачи', 'pending', DATE '2026-04-01'),
    (2, 1, 2, 'Итоговый проект', 150000.00, 'API и разбор кода', 'pending', DATE '2026-06-01');

INSERT INTO contracts_studentapplication (id, contract_id, student_id, cover_letter, status, applied_at, selected_by_mentor) VALUES
    (1, 1, 4, 'Хочу в этот контракт', 'selected', NOW(), TRUE),
    (2, 1, 5, 'Готов учиться по вечерам', 'applied', NOW(), FALSE);

INSERT INTO contracts_enrollment (
    id, contract_id, student_id, mentor_id, started_at, status, hire_status, progress_note, company_note
) VALUES (
    1, 1, 4, 3, NOW(), 'active', 'training', 'Первая задача выдана', ''
);

INSERT INTO contracts_task (id, enrollment_id, title, description, due_date, status, created_at) VALUES
    (1, 1, 'Модель User', 'Описать пользователя и профиль', DATE '2026-03-20', 'todo', NOW());

INSERT INTO contracts_taskfeedback (id, task_id, student_submission, mentor_comment, reviewed_at) VALUES
    (1, 1, '', '', NULL);

INSERT INTO payments_escrowaccount (
    id, contract_id, funded_amount, held_amount, released_amount, refunded_amount, status, updated_at
) VALUES (
    1, 1, 300000.00, 300000.00, 0, 0, 'frozen', NOW()
);

INSERT INTO payments_escrowtransaction (
    id, contract_id, milestone_id, amount, platform_fee, mentor_payout, status, tx_type, event_id, actor_id, note, created_at, released_at
) VALUES (
    1, 1, NULL, 300000.00, 0, 0, 'held', 'fund', 'seed-fund-1', 2, 'Резерв бюджета', NOW(), NULL
);

INSERT INTO disputes_dispute (
    id, contract_id, milestone_id, opened_by_id, reason, status, resolution, resolved_by_id, created_at, resolved_at
) VALUES (
    1, 1, 1, 2, 'Критерии первого этапа сформулированы слишком общо', 'open', '', NULL, NOW(), NULL
);

INSERT INTO documents_platformdocument (
    id, doc_type, title, body, status, contract_id, enrollment_id, milestone_id, created_by_id, created_at, updated_at, signed_at
) VALUES (
    1, 'mentoring_agreement', 'Договор менторства TechCorp', 'Компания резервирует 300000, оплата по этапам.',
    'pending', 1, NULL, NULL, 2, NOW(), NOW(), NULL
);

INSERT INTO documents_documentsignature (id, document_id, signer_id, party_role, status, comment, signed_at) VALUES
    (1, 1, 2, 'company', 'pending', '', NULL),
    (2, 1, 3, 'mentor', 'pending', '', NULL);

INSERT INTO documents_faqitem (id, audience, category, question, answer, "order", is_published) VALUES
    (1, 'all', 'Платформа', 'Что такое MentorHire?', 'Платформа контрактного обучения: бюджет в резерве, оплата после этапа.', 1, TRUE),
    (2, 'all', 'Оплата', 'Когда ментор получает деньги?', 'После подтверждения этапа компанией. Повтор того же event_id не создаёт вторую выплату.', 2, TRUE);

SELECT setval(pg_get_serial_sequence('accounts_user', 'id'), (SELECT MAX(id) FROM accounts_user));
SELECT setval(pg_get_serial_sequence('accounts_companyprofile', 'id'), (SELECT MAX(id) FROM accounts_companyprofile));
SELECT setval(pg_get_serial_sequence('accounts_mentorprofile', 'id'), (SELECT MAX(id) FROM accounts_mentorprofile));
SELECT setval(pg_get_serial_sequence('accounts_studentprofile', 'id'), (SELECT MAX(id) FROM accounts_studentprofile));
SELECT setval(pg_get_serial_sequence('skills_skill', 'id'), (SELECT MAX(id) FROM skills_skill));
SELECT setval(pg_get_serial_sequence('skills_profileskill', 'id'), (SELECT MAX(id) FROM skills_profileskill));
SELECT setval(pg_get_serial_sequence('contracts_trainingrequest', 'id'), (SELECT MAX(id) FROM contracts_trainingrequest));
SELECT setval(pg_get_serial_sequence('contracts_trainingcontract', 'id'), (SELECT MAX(id) FROM contracts_trainingcontract));
SELECT setval(pg_get_serial_sequence('contracts_contractmilestone', 'id'), (SELECT MAX(id) FROM contracts_contractmilestone));
SELECT setval(pg_get_serial_sequence('contracts_studentapplication', 'id'), (SELECT MAX(id) FROM contracts_studentapplication));
SELECT setval(pg_get_serial_sequence('contracts_enrollment', 'id'), (SELECT MAX(id) FROM contracts_enrollment));
SELECT setval(pg_get_serial_sequence('contracts_task', 'id'), (SELECT MAX(id) FROM contracts_task));
SELECT setval(pg_get_serial_sequence('contracts_taskfeedback', 'id'), (SELECT MAX(id) FROM contracts_taskfeedback));
SELECT setval(pg_get_serial_sequence('payments_escrowaccount', 'id'), (SELECT MAX(id) FROM payments_escrowaccount));
SELECT setval(pg_get_serial_sequence('payments_escrowtransaction', 'id'), (SELECT MAX(id) FROM payments_escrowtransaction));
SELECT setval(pg_get_serial_sequence('disputes_dispute', 'id'), (SELECT MAX(id) FROM disputes_dispute));
SELECT setval(pg_get_serial_sequence('documents_platformdocument', 'id'), (SELECT MAX(id) FROM documents_platformdocument));
SELECT setval(pg_get_serial_sequence('documents_documentsignature', 'id'), (SELECT MAX(id) FROM documents_documentsignature));
SELECT setval(pg_get_serial_sequence('documents_faqitem', 'id'), (SELECT MAX(id) FROM documents_faqitem));

COMMIT;
