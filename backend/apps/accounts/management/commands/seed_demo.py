"""Seed skills hierarchy + full defense demo scenario with rich profiles."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import CompanyProfile, MentorProfile, Review, StudentProfile, User
from apps.accounts.services import leave_review
from apps.contracts.models import (
    CompanyLead,
    CurriculumItem,
    Enrollment,
    Task,
    TaskFeedback,
    TrainingContract,
    TrainingRequest,
)
from apps.contracts.services import (
    ContractError,
    add_curriculum,
    create_company_lead,
    select_mentor,
    select_student,
)
from apps.payments.services import submit_milestone
from apps.skills.models import ProfileSkill, Skill


SKILL_TREE = [
    ("Backend", "backend", None),
    ("Python", "python", "backend"),
    ("Django", "django", "python"),
    ("FastAPI", "fastapi", "python"),
    ("PostgreSQL", "postgresql", "backend"),
    ("Frontend", "frontend", None),
    ("JavaScript", "javascript", "frontend"),
    ("React", "react", "javascript"),
    ("DevOps", "devops", None),
    ("Docker", "docker", "devops"),
]


class Command(BaseCommand):
    help = "Seed skill tree and demo users/contracts for defense walkthrough"

    @transaction.atomic
    def handle(self, *args, **options):
        skills = {}
        for name, slug, parent_slug in SKILL_TREE:
            parent = skills.get(parent_slug) if parent_slug else None
            skill, _ = Skill.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "parent": parent},
            )
            skills[slug] = skill
        self.stdout.write(self.style.SUCCESS(f"Skills: {len(skills)}"))

        admin, created = User.objects.get_or_create(
            username="admin",
            defaults={
                "role": User.Role.ADMIN,
                "display_name": "Админ MentorHire",
                "is_staff": True,
                "is_superuser": True,
                "email": "admin@mentorhire.local",
            },
        )
        if created:
            admin.set_password("admin123")
            admin.save()

        company_user, created = User.objects.get_or_create(
            username="company",
            defaults={
                "role": User.Role.COMPANY,
                "display_name": "TechCorp HR",
                "email": "hr@techcorp.local",
            },
        )
        if created:
            company_user.set_password("company123")
            company_user.save()
        cp, _ = CompanyProfile.objects.get_or_create(
            user=company_user,
            defaults={"company_name": "TechCorp"},
        )
        cp.company_name = "TechCorp"
        cp.description = "Продуктовая IT-компания"
        cp.what_we_do = "Делаем B2B SaaS для логистики: API, личные кабинеты, интеграции"
        cp.industry = "it_product"
        cp.company_size = "51-200"
        cp.city = "Москва"
        cp.website = "https://techcorp.example"
        cp.primary_domain = "backend"
        cp.roles_to_train = "Junior Python/Django Developer"
        cp.employee_type = "new_hire"
        cp.skills_looking_for = "Python, Django, PostgreSQL, основы Docker, умение читать чужой код"
        cp.entry_level = 1
        cp.target_level = 3
        cp.training_goals = "За 2–3 месяца довести до уровня уверенного junior и взять в продуктовую команду"
        cp.hire_after_training = True
        cp.preferred_mentor_profile = "Senior backend с опытом менторства и Django/PostgreSQL"
        cp.save()

        mentor_user, created = User.objects.get_or_create(
            username="mentor",
            defaults={
                "role": User.Role.MENTOR,
                "display_name": "Анна Менторова",
                "email": "anna@mentor.local",
            },
        )
        if created:
            mentor_user.set_password("mentor123")
            mentor_user.save()
        mentor_profile, _ = MentorProfile.objects.get_or_create(user=mentor_user)
        mentor_profile.bio = "Senior Django, 6 лет менторства"
        mentor_profile.experience_years = 6
        mentor_profile.format = MentorProfile.Format.ONLINE
        mentor_profile.city = "Москва"
        mentor_profile.capacity = 4
        mentor_profile.rating = Decimal("4.90")
        mentor_profile.completed_contracts = 6
        mentor_profile.domain = "backend"
        mentor_profile.industries = "fintech, it_product"
        mentor_profile.specializations = "Django, PostgreSQL, REST API, code review"
        mentor_profile.current_role = "Senior Backend Engineer"
        mentor_profile.languages = "Русский, English"
        mentor_profile.who_i_seek = "Новичков и junior с базой Python, готовых к проектам 10+ ч/нед"
        mentor_profile.student_min_level = 1
        mentor_profile.student_max_level = 3
        mentor_profile.outcome_level = 3
        mentor_profile.prepares_for_roles = "Junior Backend / Django Developer"
        mentor_profile.teaching_approach = "Недельные спринты, code review, mock-интервью, мини-продукт"
        mentor_profile.looking_for_companies = "Продуктовые команды, которым нужны джуны под Django"
        mentor_profile.save()

        for slug, level in (("python", 5), ("django", 5), ("postgresql", 4), ("docker", 3)):
            ProfileSkill.objects.update_or_create(
                user=mentor_user,
                skill=skills[slug],
                defaults={
                    "level": level,
                    "is_verified": True,
                    "owner_type": ProfileSkill.OwnerType.MENTOR,
                },
            )

        mentor2, created = User.objects.get_or_create(
            username="mentor2",
            defaults={
                "role": User.Role.MENTOR,
                "display_name": "Игорь Frontend",
                "email": "igor@mentor.local",
            },
        )
        if created:
            mentor2.set_password("mentor123")
            mentor2.save()
        m2, _ = MentorProfile.objects.get_or_create(user=mentor2)
        m2.bio = "React-разработчик"
        m2.experience_years = 3
        m2.capacity = 2
        m2.rating = Decimal("4.20")
        m2.completed_contracts = 1
        m2.domain = "frontend"
        m2.specializations = "React, JavaScript"
        m2.who_i_seek = "Начинающих frontend"
        m2.student_min_level = 1
        m2.student_max_level = 3
        m2.outcome_level = 3
        m2.prepares_for_roles = "Junior Frontend"
        m2.save()
        for slug, level in (("javascript", 5), ("react", 5)):
            ProfileSkill.objects.update_or_create(
                user=mentor2,
                skill=skills[slug],
                defaults={"level": level, "owner_type": ProfileSkill.OwnerType.MENTOR},
            )

        student_specs = [
            {
                "username": "student1",
                "name": "Пётр Джунов",
                "goal": "Стать Django-разработчиком",
                "skills": (("python", 2), ("django", 1)),
                "domain": "backend",
                "role": "Junior Python Developer",
                "current": 1,
                "desired": 3,
                "have": "Основы Python, HTML",
                "want": "Django, PostgreSQL, API",
                "status": "graduate",
            },
            {
                "username": "student2",
                "name": "Мария Стажёрова",
                "goal": "Backend junior в продукт",
                "skills": (("python", 3), ("postgresql", 2)),
                "domain": "backend",
                "role": "Junior Backend",
                "current": 2,
                "desired": 3,
                "have": "Python, SQL базово",
                "want": "Django ORM, REST, тесты",
                "status": "junior",
            },
            {
                "username": "student3",
                "name": "Кирилл React",
                "goal": "Frontend",
                "skills": (("javascript", 3), ("react", 2)),
                "domain": "frontend",
                "role": "Junior Frontend",
                "current": 2,
                "desired": 3,
                "have": "JS, React основы",
                "want": "хуки, роутинг, работа с API",
                "status": "student",
            },
        ]
        students = []
        for spec in student_specs:
            u, created = User.objects.get_or_create(
                username=spec["username"],
                defaults={
                    "role": User.Role.STUDENT,
                    "display_name": spec["name"],
                    "email": f"{spec['username']}@student.local",
                },
            )
            if created:
                u.set_password("student123")
                u.save()
            sp, _ = StudentProfile.objects.get_or_create(user=u)
            sp.bio = spec["name"]
            sp.goal = spec["goal"]
            sp.city = "Москва"
            sp.format = StudentProfile.Format.ONLINE
            sp.learning_score = Decimal("0.75")
            sp.status = spec["status"]
            sp.education = "Профильный курс / вуз"
            sp.experience_summary = "Пет-проекты и учебные задания"
            sp.target_domain = spec["domain"]
            sp.target_role = spec["role"]
            sp.current_level = spec["current"]
            sp.desired_level = spec["desired"]
            sp.skills_have = spec["have"]
            sp.skills_want = spec["want"]
            sp.looking_for_mentor_in = f"Ментор по {spec['domain']} с практикой найма"
            sp.availability_hours = 12
            sp.motivation = "Хочу оффер в продуктовую команду"
            sp.save()
            for slug, level in spec["skills"]:
                ProfileSkill.objects.update_or_create(
                    user=u,
                    skill=skills[slug],
                    defaults={"level": level, "owner_type": ProfileSkill.OwnerType.STUDENT},
                )
            students.append(u)

        tr = TrainingRequest.objects.filter(company=company_user, title__icontains="Django").first()
        if not tr:
            tr = TrainingRequest.objects.create(
                company=company_user,
                title="Обучение 2 junior Python/Django под вакансию",
                description="Нужны джуны с Django/PostgreSQL для продуктовой команды",
                budget=Decimal("300000.00"),
                headcount=2,
                status=TrainingRequest.Status.OPEN,
                role_to_train="Junior Python/Django Developer",
                domain="backend",
                employee_type="new_hire",
                entry_level=1,
                target_level=3,
                skills_focus="Django models, ORM, REST, PostgreSQL, базовая архитектура",
                success_criteria="Сдан учебный сервис + mock-интервью с техлидом",
            )
            for slug, level in (("python", 3), ("django", 3), ("postgresql", 2)):
                ProfileSkill.objects.create(
                    training_request=tr,
                    skill=skills[slug],
                    level=level,
                    owner_type=ProfileSkill.OwnerType.REQUEST,
                )
        else:
            tr.role_to_train = tr.role_to_train or "Junior Python/Django Developer"
            tr.domain = tr.domain or "backend"
            tr.employee_type = tr.employee_type or "new_hire"
            tr.entry_level = tr.entry_level or 1
            tr.target_level = tr.target_level or 3
            tr.skills_focus = tr.skills_focus or "Django, PostgreSQL, REST"
            tr.success_criteria = tr.success_criteria or "Проект + mock-интервью"
            tr.save()

        contract = tr.contracts.first()
        if not contract:
            contract = select_mentor(tr, mentor_user, company_user)
            self.stdout.write(self.style.SUCCESS(f"Contract #{contract.id} created + escrow funded"))
            for s in students[:2]:
                enr = select_student(contract, s, mentor_user)
                task = Task.objects.create(
                    enrollment=enr,
                    title="Django models + миграции",
                    description="Спроектировать модели под вакансию и написать миграции",
                )
                TaskFeedback.objects.create(task=task)
            self.stdout.write(self.style.SUCCESS("Enrolled 2 students + starter tasks"))
        else:
            self.stdout.write("Demo contract already exists — skipped recreate")

        vacancy = TrainingRequest.objects.filter(
            company=company_user,
            title="Junior Django в продуктовую команду",
        ).first()
        if vacancy is None:
            vacancy = TrainingRequest.objects.create(
                company=company_user,
                title="Junior Django в продуктовую команду",
                description="Открытая вакансия: довести кандидата до уверенного junior и рассмотреть в команду.",
                budget=Decimal("180000.00"),
                headcount=1,
                status=TrainingRequest.Status.OPEN,
                role_to_train="Junior Python/Django Developer",
                domain="backend",
                employee_type="new_hire",
                entry_level=1,
                target_level=3,
                skills_focus="Django ORM, REST, PostgreSQL",
                success_criteria="Учебный сервис и разбор контрольных с ментором",
            )
            for slug, level in (("python", 3), ("django", 3), ("postgresql", 2)):
                ProfileSkill.objects.get_or_create(
                    training_request=vacancy,
                    skill=skills[slug],
                    defaults={"level": level, "owner_type": ProfileSkill.OwnerType.REQUEST},
                )

        self._curriculum(
            company_user,
            tr,
            "Django ORM",
            "Запрос списка заказов",
            "Написать выборку заказов с нужными связями и без лишних обращений к базе.",
        )
        self._curriculum(
            company_user,
            vacancy,
            "REST API",
            "Ручка списка и карточки",
            "Сделать две ручки: список с фильтром и карточку одной записи, с проверкой прав.",
        )
        self._review(
            students[0],
            mentor_user,
            5,
            "Анна разбирает код по делу и заранее говорит, что будет на контрольной.",
        )
        self._review(
            students[1],
            company_user,
            4,
            "В вакансии понятны роль, уровень и что именно нужно уметь к концу обучения.",
        )
        self._review(
            mentor_user,
            students[0],
            5,
            "Пётр сдаёт работы с пояснением и сам закрывает замечания по контрольной.",
        )
        self._review(
            company_user,
            mentor_user,
            5,
            "Программа и этапы совпадают с тем, что нужно продуктовой команде.",
        )
        self._lead(
            students[2],
            company_user,
            "direct",
            vacancy.id,
            "Уверен, что React и базовый API уже позволяют подать заявку на продуктовую роль.",
        )
        self._lead(
            students[0],
            company_user,
            "mentor_request",
            vacancy.id,
            "Прошу подобрать ментора по Django: базу Python уже закрыл, до вакансии не дотягиваю.",
        )
        dropped = Enrollment.objects.filter(
            contract__status=TrainingContract.Status.CANCELLED,
            status=Enrollment.Status.ACTIVE,
        ).update(status=Enrollment.Status.DROPPED)
        if dropped:
            self.stdout.write(f"Closed {dropped} enrollments on cancelled contracts")
        self._showcase(company_user, mentor_user, students[0], skills)

        self.stdout.write(self.style.SUCCESS("Demo accounts:"))
        self.stdout.write("  admin / admin123")
        self.stdout.write("  company / company123")
        self.stdout.write("  mentor / mentor123")
        self.stdout.write("  student1|student2|student3 / student123")

    def _showcase(self, company_user, mentor_user, student, skills):
        title = "Демо: junior Django, первый этап"
        training_request = TrainingRequest.objects.filter(company=company_user, title=title).first()
        if training_request is None:
            training_request = TrainingRequest.objects.create(
                company=company_user,
                title=title,
                description="Живой контракт для демонстрации: резерв на месте, первый этап сдан и ждёт оплату.",
                budget=Decimal("150000.00"),
                headcount=1,
                status=TrainingRequest.Status.OPEN,
                role_to_train="Junior Python/Django Developer",
                domain="backend",
                employee_type="new_hire",
                entry_level=1,
                target_level=3,
                skills_focus="Django ORM и одна контрольная на навык",
                success_criteria="Сдан первый этап и компания его оплатила",
            )
            for slug, level in (("python", 3), ("django", 3), ("postgresql", 2)):
                ProfileSkill.objects.get_or_create(
                    training_request=training_request,
                    skill=skills[slug],
                    defaults={"level": level, "owner_type": ProfileSkill.OwnerType.REQUEST},
                )
        self._curriculum(
            company_user,
            training_request,
            "Модели заказа",
            "Список заказов",
            "Сделать выборку заказов со связями и без лишних обращений к базе.",
        )
        contract = training_request.contracts.exclude(status=TrainingContract.Status.CANCELLED).first()
        if contract is None:
            if training_request.status != TrainingRequest.Status.OPEN:
                training_request.status = TrainingRequest.Status.OPEN
                training_request.save(update_fields=["status"])
            contract = select_mentor(training_request, mentor_user, company_user)
        enrollment = contract.enrollments.filter(student=student).first()
        if enrollment is None:
            enrollment = select_student(contract, student, mentor_user)
        if not enrollment.tasks.filter(title="Список заказов").exists():
            submitted = Task.objects.create(
                enrollment=enrollment,
                title="Список заказов",
                description="Выборка заказов для контрольной по моделям.",
                status=Task.Status.SUBMITTED,
            )
            TaskFeedback.objects.create(
                task=submitted,
                student_submission="Выборка заказов через связанные таблицы, без запроса на каждую строку.",
            )
        if not enrollment.tasks.filter(title="Карточка заказа").exists():
            Task.objects.create(
                enrollment=enrollment,
                title="Карточка заказа",
                description="Одна карточка заказа с проверкой, что запись принадлежит компании.",
                status=Task.Status.TODO,
            )
        milestone = contract.milestones.filter(order=1, status="pending").first()
        if milestone:
            submit_milestone(milestone, mentor_user)
        try:
            self._curriculum(
                mentor_user,
                training_request,
                "Разбор ревью",
                "Замечания к выборке",
                "Ментор добавляет контрольную, если компании её не хватило.",
            )
        except ContractError:
            pass
        self.stdout.write(self.style.SUCCESS(f"Showcase contract #{contract.id} is ready to pay"))

    def _curriculum(self, user, training_request, title, control_title, control_text):
        if CurriculumItem.objects.filter(request=training_request, title=title).exists():
            return
        add_curriculum(user, training_request.id, title, control_title, control_text)

    def _review(self, author, target, rating, text):
        if Review.objects.filter(author=author, target=target).exists():
            return
        leave_review(author, target.id, rating, text)

    def _lead(self, student, company, kind, request_id, letter):
        if CompanyLead.objects.filter(
            student=student,
            company=company,
            training_request_id=request_id,
            kind=kind,
        ).exists():
            return
        create_company_lead(student, company.id, kind, request_id, letter)
