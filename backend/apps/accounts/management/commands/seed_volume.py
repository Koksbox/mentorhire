"""Идемпотентное наполнение: не меньше 12 строк на основные сущности."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import CompanyProfile, MentorProfile, Review, StudentProfile, User
from apps.accounts.services import leave_review
from apps.contracts.models import CompanyLead, CurriculumItem, Task, TaskFeedback, TrainingRequest
from apps.contracts.services import ContractError, add_curriculum, create_company_lead, select_mentor, select_student
from apps.disputes.services import open_dispute
from apps.documents.models import FAQItem
from apps.skills.models import Skill


EXTRA_SKILLS = [
    ("Git", "git", "devops"),
    ("Linux", "linux", "devops"),
    ("SQL", "sql", "backend"),
    ("REST", "rest", "backend"),
    ("Pytest", "pytest", "python"),
    ("Celery", "celery", "python"),
    ("Redis", "redis", "backend"),
    ("Nginx", "nginx", "devops"),
]


class Command(BaseCommand):
    help = "Add 12+ rows per main entity without touching demo passwords"

    def handle(self, *args, **options):
        with transaction.atomic():
            self._skills()
            company = self._user(
                "company_vol",
                User.Role.COMPANY,
                "Компания объёма",
                "company123",
            )
            company_profile, _ = CompanyProfile.objects.get_or_create(
                user=company, defaults={"company_name": "Компания объёма"}
            )
            company_profile.company_name = "Компания объёма"
            company_profile.description = "Учебная продуктовая компания для проверки каталога, вакансий и обращений."
            company_profile.what_we_do = "Собираем внутренние сервисы для учёта заказов и кабинетов сотрудников."
            company_profile.city = "Казань"
            company_profile.industry = "it_product"
            company_profile.company_size = "11-50"
            company_profile.primary_domain = "backend"
            company_profile.roles_to_train = "Стажёр backend"
            company_profile.skills_looking_for = "Python, SQL, умение читать чужой код и доводить задачу до сдачи"
            company_profile.training_goals = "Довести стажёра до самостоятельной сдачи учебной контрольной и рассмотреть в команду"
            company_profile.preferred_mentor_profile = "Практикующий backend-ментор с разбором кода"
            company_profile.hire_after_training = True
            company_profile.save()

            mentor = self._user("mentor_vol", User.Role.MENTOR, "Ментор объёма", "mentor123")
            profile, _ = MentorProfile.objects.get_or_create(user=mentor)
            profile.capacity = 20
            profile.bio = "Ведёт несколько учебных групп сразу и добавляет свои контрольные к программе компании."
            profile.city = "Казань"
            profile.domain = "backend"
            profile.specializations = "Python, SQL, разбор кода"
            profile.current_role = "Backend-ментор"
            profile.who_i_seek = "Стажёров с базой Python"
            profile.teaching_approach = "Короткая задача, контрольная, разбор ошибок"
            profile.prepares_for_roles = "Стажёр backend"
            profile.save()

            students = []
            for index in range(1, 13):
                student = self._user(
                    f"student_v{index:02d}",
                    User.Role.STUDENT,
                    f"Студент {index:02d}",
                    "student123",
                )
                student_profile, _ = StudentProfile.objects.get_or_create(user=student)
                student_profile.goal = "Дойти до стажировки backend"
                student_profile.city = "Казань"
                student_profile.education = "Учебный курс"
                student_profile.skills_have = "Базовый Python и SQL"
                student_profile.skills_want = "Django, разбор чужого кода, сдача контрольной"
                student_profile.target_domain = "backend"
                student_profile.target_role = "Стажёр backend"
                student_profile.motivation = "Хочу практику на задаче компании, а не абстрактный курс"
                student_profile.save()
                students.append(student)

            for index in range(1, 13):
                self._matched(company, mentor, students[index - 1], index)
                self._open_request(company, index)

            answers = (
                "Общие вопросы видны всем ролям. Вопросы роли видны только ей и администратору.",
                "Программа живёт на запросе: навык и контрольная. Ментор действующего контракта может добавить строку.",
                "Прямая заявка студента не создаёт контракт. Обучение начинается после выбора ментора и зачисления.",
                "Просьба подобрать ментора требует открытой вакансии этой компании.",
                "Оплата пройденных этапов выпускает сданные этапы и возвращает несданные.",
                "Спор замораживает резерв. Пока он открыт, отмена с выплатой не проходит.",
                "Постоянный ментор — ментор с не отменённым контрактом этой компании.",
                "Отзыв один на пару автор-адресат. Повтор заменяет текст. Рейтинг ментора — среднее.",
                "Одобрение заявки на отмену оплачивает сданные этапы, а не возвращает весь резерв.",
                "Задачу студента проверяет ментор. Контрольная описывает, что именно нужно уметь.",
                "Файл сдачи видит ментор этого обучения. Чужой компании он не отдаётся.",
                "Каталог компаний показывает суть, открытые вакансии и постоянных менторов.",
            )
            for index, answer in enumerate(answers, start=1):
                FAQItem.objects.update_or_create(
                    question=f"[объём] Вопрос {index:02d}",
                    defaults={
                        "answer": answer,
                        "audience": FAQItem.Audience.ADMIN,
                        "category": "Проверка списка",
                        "order": 500 + index,
                        "is_published": True,
                    },
                )

            self._disputes(company)
            self._curriculum_reviews_leads(company, mentor, students)
        self.stdout.write(self.style.SUCCESS("seed_volume: готово"))

    def _user(self, username, role, display_name, password):
        user, created = User.objects.get_or_create(
            username=username,
            defaults={"role": role, "display_name": display_name, "email": f"{username}@mentorhire.local"},
        )
        if created:
            user.set_password(password)
            user.save()
        return user

    def _skills(self):
        parents = {skill.slug: skill for skill in Skill.objects.all()}
        for name, slug, parent_slug in EXTRA_SKILLS:
            parent = parents.get(parent_slug)
            skill, _ = Skill.objects.get_or_create(
                slug=slug, defaults={"name": name, "parent": parent}
            )
            parents[slug] = skill

    def _open_request(self, company, index):
        title = f"[объём] Открытый запрос {index:02d}"
        TrainingRequest.objects.get_or_create(
            company=company,
            title=title,
            defaults={
                "description": "Открытый запрос для фильтра status=open",
                "budget": Decimal("50000.00"),
                "headcount": 1,
                "status": TrainingRequest.Status.OPEN,
                "role_to_train": "Стажёр",
                "domain": "backend",
                "entry_level": 1,
                "target_level": 2,
            },
        )

    def _matched(self, company, mentor, student, index):
        title = f"[объём] Запрос {index:02d}"
        request = TrainingRequest.objects.filter(company=company, title=title).first()
        if request and request.contracts.exists():
            return
        if request is None:
            request = TrainingRequest.objects.create(
                company=company,
                title=title,
                description="Учебный контракт для проверки API и отчётов",
                budget=Decimal("100000.00"),
                headcount=1,
                status=TrainingRequest.Status.OPEN,
                role_to_train="Стажёр backend",
                domain="backend",
                entry_level=1,
                target_level=3,
            )
        if request.status != TrainingRequest.Status.OPEN:
            return
        contract = select_mentor(request, mentor, company)
        enrollment = select_student(contract, student, mentor)
        task = Task.objects.create(
            enrollment=enrollment,
            title=f"Задача объёма {index:02d}",
            description="Короткое учебное задание",
        )
        TaskFeedback.objects.create(task=task)

    def _disputes(self, company):
        contracts = list(
            company.company_contracts.filter(request__title__startswith="[объём] Запрос").order_by("id")
        )
        for contract in contracts[2:12]:
            if contract.disputes.exists():
                continue
            open_dispute(company, contract.id, None, "Проверка журнала споров на объёме данных")

    def _curriculum_reviews_leads(self, company, mentor, students):
        requests = TrainingRequest.objects.filter(company=company, title__startswith="[объём]").order_by("id")
        for item in requests:
            title = f"Навык по запросу {item.id}"
            if not CurriculumItem.objects.filter(request=item, title=title).exists():
                add_curriculum(
                    company,
                    item.id,
                    title,
                    f"Контрольная {item.id}",
                    "Показать решение на коротком примере и объяснить, где ошибка.",
                )
            mentor_title = f"Добавка ментора {item.id}"
            if not CurriculumItem.objects.filter(request=item, title=mentor_title).exists():
                try:
                    add_curriculum(
                        mentor,
                        item.id,
                        mentor_title,
                        f"Разбор ментора {item.id}",
                        "Найти дефект в готовом фрагменте и предложить исправление.",
                    )
                except ContractError:
                    pass

        open_request = TrainingRequest.objects.filter(
            company=company,
            status=TrainingRequest.Status.OPEN,
            title__startswith="[объём] Открытый",
        ).order_by("id")
        open_ids = list(open_request.values_list("id", flat=True))
        for index, student in enumerate(students):
            kind = "mentor_request" if index % 2 else "direct"
            request_id = open_ids[index % len(open_ids)] if open_ids else None
            if kind == "direct" and index % 4 == 0:
                request_id = None
            if CompanyLead.objects.filter(
                student=student,
                company=company,
                training_request_id=request_id,
                kind=kind,
            ).exists():
                continue
            create_company_lead(
                student,
                company.id,
                kind,
                request_id,
                "Прошу рассмотреть мой текущий уровень и либо взять заявку, либо подобрать ментора.",
            )

        if not Review.objects.filter(author=company, target=mentor).exists():
            leave_review(company, mentor.id, 5, "Ведёт несколько групп и добавляет контрольные к программе компании.")
        for index, student in enumerate(students[:6]):
            if not Review.objects.filter(author=student, target=mentor).exists():
                leave_review(
                    student,
                    mentor.id,
                    4 if index % 2 else 5,
                    "Контрольная понятная, замечания приходят по конкретной сдаче.",
                )
            if not Review.objects.filter(author=mentor, target=student).exists():
                leave_review(
                    mentor,
                    student.id,
                    4,
                    "Сдаёт работу с пояснением и правит замечания без повторного напоминания.",
                )
        if not Review.objects.filter(author=students[0], target=company).exists():
            leave_review(
                students[0],
                company.id,
                5,
                "В профиле видно, чему учат и какие вакансии открыты.",
            )
