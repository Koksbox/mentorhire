"""Идемпотентное наполнение: не меньше 12 строк на основные сущности."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import CompanyProfile, MentorProfile, StudentProfile, User
from apps.contracts.models import Task, TaskFeedback, TrainingRequest
from apps.contracts.services import select_mentor, select_student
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
            CompanyProfile.objects.get_or_create(
                user=company, defaults={"company_name": "Компания объёма"}
            )
            mentor = self._user("mentor_vol", User.Role.MENTOR, "Ментор объёма", "mentor123")
            profile, _ = MentorProfile.objects.get_or_create(user=mentor)
            profile.capacity = 20
            profile.bio = "Набор для проверки объёма данных"
            profile.save(update_fields=["capacity", "bio"])

            students = []
            for index in range(1, 13):
                student = self._user(
                    f"student_v{index:02d}",
                    User.Role.STUDENT,
                    f"Студент {index:02d}",
                    "student123",
                )
                StudentProfile.objects.get_or_create(user=student)
                students.append(student)

            for index in range(1, 13):
                self._matched(company, mentor, students[index - 1], index)
                self._open_request(company, index)

            for index in range(1, 13):
                FAQItem.objects.get_or_create(
                    question=f"[объём] Вопрос {index:02d}",
                    defaults={
                        "answer": "Короткий ответ для проверки списка FAQ.",
                        "audience": FAQItem.Audience.ALL,
                        "category": "объём",
                        "order": 100 + index,
                        "is_published": True,
                    },
                )

            self._disputes(company)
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
