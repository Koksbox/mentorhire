-- CRUD по всем таблицам проекта.
-- Скрипт вставляет свои строки, читает их, меняет и удаляет.
-- В конце ROLLBACK: тестовые данные из seed.sql не портятся.
-- Удаление пользователя и строки журнала в приложении закрыто требованиями.
-- Здесь DELETE показан как операция SQL над строками этого скрипта.

BEGIN;

-- Skill
INSERT INTO skills_skill (name, slug, description)
VALUES ('CRUD Skill', 'crud-skill', 'строка для проверки');
SELECT id, name, slug FROM skills_skill WHERE slug = 'crud-skill';
UPDATE skills_skill SET description = 'обновлено' WHERE slug = 'crud-skill';
SELECT description FROM skills_skill WHERE slug = 'crud-skill';
DELETE FROM skills_skill WHERE slug = 'crud-skill';

-- User
INSERT INTO accounts_user (password, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined, role, display_name)
VALUES ('pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'crud_company', '', '', 'crud-company@local', FALSE, TRUE, NOW(), 'company', 'CRUD Company');
INSERT INTO accounts_user (password, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined, role, display_name)
VALUES ('pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'crud_mentor', '', '', 'crud-mentor@local', FALSE, TRUE, NOW(), 'mentor', 'CRUD Mentor');
INSERT INTO accounts_user (password, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined, role, display_name)
VALUES ('pbkdf2_sha256$1000000$mentorhire$ZHXFAzx2N2RqAHeYeZSz5WssQy5zTDfBB58pcOyh7Ok=', FALSE, 'crud_student', '', '', 'crud-student@local', FALSE, TRUE, NOW(), 'student', 'CRUD Student');
SELECT id, username, role FROM accounts_user WHERE username LIKE 'crud_%' ORDER BY username;
UPDATE accounts_user SET display_name = 'Компания CRUD' WHERE username = 'crud_company';
SELECT display_name FROM accounts_user WHERE username = 'crud_company';

-- CompanyProfile
INSERT INTO accounts_companyprofile (user_id, company_name, entry_level, target_level)
SELECT id, 'CRUD LLC', 1, 3 FROM accounts_user WHERE username = 'crud_company';
SELECT id, company_name FROM accounts_companyprofile WHERE company_name = 'CRUD LLC';
UPDATE accounts_companyprofile SET city = 'Пермь' WHERE company_name = 'CRUD LLC';
SELECT city FROM accounts_companyprofile WHERE company_name = 'CRUD LLC';

-- MentorProfile
INSERT INTO accounts_mentorprofile (user_id, capacity, rating, student_min_level, student_max_level, outcome_level)
SELECT id, 2, 4.50, 1, 3, 3 FROM accounts_user WHERE username = 'crud_mentor';
SELECT id, capacity, rating FROM accounts_mentorprofile
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_mentor');
UPDATE accounts_mentorprofile SET city = 'Омск'
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_mentor');

-- StudentProfile
INSERT INTO accounts_studentprofile (user_id, current_level, desired_level, availability_hours, goal)
SELECT id, 1, 3, 10, 'Проверка CRUD' FROM accounts_user WHERE username = 'crud_student';
SELECT id, goal FROM accounts_studentprofile
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');
UPDATE accounts_studentprofile SET city = 'Сочи'
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');

-- TrainingRequest
INSERT INTO contracts_trainingrequest (company_id, title, budget, headcount, status, entry_level, target_level)
SELECT id, 'CRUD request', 10000.00, 1, 'open', 1, 3 FROM accounts_user WHERE username = 'crud_company';
SELECT id, title, budget, status FROM contracts_trainingrequest WHERE title = 'CRUD request';
UPDATE contracts_trainingrequest SET description = 'черновик запроса' WHERE title = 'CRUD request';

-- ProfileSkill: связь многие-ко-многим пользователь/запрос и навык
INSERT INTO skills_skill (name, slug) VALUES ('CRUD Link', 'crud-link');
INSERT INTO skills_profileskill (user_id, skill_id, level, owner_type)
SELECT u.id, s.id, 2, 'student'
FROM accounts_user u, skills_skill s
WHERE u.username = 'crud_student' AND s.slug = 'crud-link';
INSERT INTO skills_profileskill (training_request_id, skill_id, level, owner_type)
SELECT r.id, s.id, 3, 'request'
FROM contracts_trainingrequest r, skills_skill s
WHERE r.title = 'CRUD request' AND s.slug = 'crud-link';
SELECT id, user_id, training_request_id, level FROM skills_profileskill
WHERE skill_id = (SELECT id FROM skills_skill WHERE slug = 'crud-link');
UPDATE skills_profileskill SET level = 4
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_student')
  AND skill_id = (SELECT id FROM skills_skill WHERE slug = 'crud-link');

-- TrainingContract, этап, заявка, обучение, задача, отзыв
INSERT INTO contracts_trainingcontract (request_id, company_id, mentor_id, total_amount, platform_fee_rate, status)
SELECT r.id, c.id, m.id, 10000.00, 0.1500, 'active'
FROM contracts_trainingrequest r
JOIN accounts_user c ON c.username = 'crud_company'
JOIN accounts_user m ON m.username = 'crud_mentor'
WHERE r.title = 'CRUD request';
SELECT id, total_amount, status FROM contracts_trainingcontract
WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
UPDATE contracts_trainingcontract SET status = 'active'
WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');

INSERT INTO contracts_contractmilestone (contract_id, "order", title, amount, status)
SELECT id, 1, 'CRUD этап', 10000.00, 'pending'
FROM contracts_trainingcontract
WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, title, amount FROM contracts_contractmilestone WHERE title = 'CRUD этап';
UPDATE contracts_contractmilestone SET criteria = 'критерий проверки' WHERE title = 'CRUD этап';

INSERT INTO contracts_studentapplication (contract_id, student_id, cover_letter, status)
SELECT ct.id, s.id, 'беру заявку', 'applied'
FROM contracts_trainingcontract ct
JOIN accounts_user s ON s.username = 'crud_student'
WHERE ct.request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, status FROM contracts_studentapplication WHERE cover_letter = 'беру заявку';
UPDATE contracts_studentapplication SET status = 'selected', selected_by_mentor = TRUE WHERE cover_letter = 'беру заявку';

INSERT INTO contracts_enrollment (contract_id, student_id, mentor_id, status, hire_status)
SELECT ct.id, s.id, m.id, 'active', 'training'
FROM contracts_trainingcontract ct
JOIN accounts_user s ON s.username = 'crud_student'
JOIN accounts_user m ON m.username = 'crud_mentor'
WHERE ct.request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, status, hire_status FROM contracts_enrollment
WHERE student_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');
UPDATE contracts_enrollment SET progress_note = 'задача выдана'
WHERE student_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');

INSERT INTO contracts_task (enrollment_id, title, status)
SELECT e.id, 'CRUD задача', 'todo'
FROM contracts_enrollment e
WHERE e.student_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');
SELECT id, title, status FROM contracts_task WHERE title = 'CRUD задача';
UPDATE contracts_task SET status = 'in_progress' WHERE title = 'CRUD задача';

INSERT INTO contracts_taskfeedback (task_id, student_submission)
SELECT id, '' FROM contracts_task WHERE title = 'CRUD задача';
SELECT id, student_submission FROM contracts_taskfeedback
WHERE task_id = (SELECT id FROM contracts_task WHERE title = 'CRUD задача');
UPDATE contracts_taskfeedback SET student_submission = 'сдаю текст'
WHERE task_id = (SELECT id FROM contracts_task WHERE title = 'CRUD задача');

-- Escrow и журнал
INSERT INTO payments_escrowaccount (contract_id, funded_amount, held_amount, status)
SELECT id, 10000.00, 10000.00, 'funded'
FROM contracts_trainingcontract
WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, held_amount, status FROM payments_escrowaccount
WHERE contract_id = (
    SELECT id FROM contracts_trainingcontract
    WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request')
);
UPDATE payments_escrowaccount SET status = 'frozen'
WHERE contract_id = (
    SELECT id FROM contracts_trainingcontract
    WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request')
);

INSERT INTO payments_escrowtransaction (contract_id, amount, status, tx_type, event_id, actor_id, note)
SELECT ct.id, 10000.00, 'held', 'fund', 'crud-fund-1', c.id, 'проверка журнала'
FROM contracts_trainingcontract ct
JOIN accounts_user c ON c.username = 'crud_company'
WHERE ct.request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, event_id, tx_type, amount FROM payments_escrowtransaction WHERE event_id = 'crud-fund-1';
UPDATE payments_escrowtransaction SET note = 'удержание проверено' WHERE event_id = 'crud-fund-1';

-- Спор
INSERT INTO disputes_dispute (contract_id, opened_by_id, reason, status)
SELECT ct.id, c.id, 'проверка спора', 'open'
FROM contracts_trainingcontract ct
JOIN accounts_user c ON c.username = 'crud_company'
WHERE ct.request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, status, reason FROM disputes_dispute WHERE reason = 'проверка спора';
UPDATE disputes_dispute SET resolution = 'пока открыт' WHERE reason = 'проверка спора';

-- Документ и подпись (многие-ко-многим документ и пользователь)
INSERT INTO documents_platformdocument (doc_type, title, body, status, contract_id, created_by_id)
SELECT 'nda', 'CRUD документ', 'текст документа', 'pending', ct.id, c.id
FROM contracts_trainingcontract ct
JOIN accounts_user c ON c.username = 'crud_company'
WHERE ct.request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
SELECT id, title, status FROM documents_platformdocument WHERE title = 'CRUD документ';
UPDATE documents_platformdocument SET status = 'pending' WHERE title = 'CRUD документ';

INSERT INTO documents_documentsignature (document_id, signer_id, party_role, status)
SELECT d.id, u.id, 'company', 'pending'
FROM documents_platformdocument d
JOIN accounts_user u ON u.username = 'crud_company'
WHERE d.title = 'CRUD документ';
SELECT id, party_role, status FROM documents_documentsignature
WHERE document_id = (SELECT id FROM documents_platformdocument WHERE title = 'CRUD документ');
UPDATE documents_documentsignature SET status = 'signed', signed_at = NOW()
WHERE document_id = (SELECT id FROM documents_platformdocument WHERE title = 'CRUD документ');

-- FAQ, отдельный справочник без внешнего ключа
INSERT INTO documents_faqitem (audience, category, question, answer, "order", is_published)
VALUES ('all', 'Проверка', 'CRUD вопрос?', 'CRUD ответ.', 99, TRUE);
SELECT id, question FROM documents_faqitem WHERE question = 'CRUD вопрос?';
UPDATE documents_faqitem SET answer = 'ответ обновлён' WHERE question = 'CRUD вопрос?';
DELETE FROM documents_faqitem WHERE question = 'CRUD вопрос?';

-- CHECK: отрицательный бюджет не записывается
DO $$
BEGIN
    INSERT INTO contracts_trainingrequest (company_id, title, budget, headcount, status, entry_level, target_level)
    SELECT id, 'плохой бюджет', -1, 1, 'open', 1, 3 FROM accounts_user WHERE username = 'crud_company';
    RAISE EXCEPTION 'CHECK не сработал';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'CHECK request_budget_nonneg сработал';
END $$;

-- Удаление в обратном порядке связей
DELETE FROM documents_documentsignature
WHERE document_id = (SELECT id FROM documents_platformdocument WHERE title = 'CRUD документ');
DELETE FROM documents_platformdocument WHERE title = 'CRUD документ';
DELETE FROM disputes_dispute WHERE reason = 'проверка спора';
DELETE FROM payments_escrowtransaction WHERE event_id = 'crud-fund-1';
DELETE FROM payments_escrowaccount
WHERE contract_id = (
    SELECT id FROM contracts_trainingcontract
    WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request')
);
DELETE FROM contracts_taskfeedback
WHERE task_id = (SELECT id FROM contracts_task WHERE title = 'CRUD задача');
DELETE FROM contracts_task WHERE title = 'CRUD задача';
DELETE FROM contracts_enrollment
WHERE student_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');
DELETE FROM contracts_studentapplication WHERE cover_letter = 'беру заявку';
DELETE FROM contracts_contractmilestone WHERE title = 'CRUD этап';
DELETE FROM contracts_trainingcontract
WHERE request_id = (SELECT id FROM contracts_trainingrequest WHERE title = 'CRUD request');
DELETE FROM skills_profileskill
WHERE skill_id = (SELECT id FROM skills_skill WHERE slug = 'crud-link');
DELETE FROM contracts_trainingrequest WHERE title = 'CRUD request';
DELETE FROM skills_skill WHERE slug = 'crud-link';
DELETE FROM accounts_studentprofile
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_student');
DELETE FROM accounts_mentorprofile
WHERE user_id = (SELECT id FROM accounts_user WHERE username = 'crud_mentor');
DELETE FROM accounts_companyprofile WHERE company_name = 'CRUD LLC';
DELETE FROM accounts_user WHERE username LIKE 'crud_%';

SELECT COUNT(*) AS crud_users_left FROM accounts_user WHERE username LIKE 'crud_%';

ROLLBACK;
