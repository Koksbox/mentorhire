from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from .choices import (
    COMPANY_SIZE_CHOICES,
    DOMAIN_CHOICES,
    EMPLOYEE_TYPE_CHOICES,
    INDUSTRY_CHOICES,
    STUDENT_STATUS_CHOICES,
)


class User(AbstractUser):
    class Role(models.TextChoices):
        COMPANY = "company", "Компания"
        MENTOR = "mentor", "Ментор"
        STUDENT = "student", "Студент"
        ADMIN = "admin", "Администратор"

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)
    display_name = models.CharField(max_length=120, blank=True)

    class Meta:
        verbose_name = "user"
        verbose_name_plural = "users"
        constraints = [
            models.CheckConstraint(
                check=models.Q(role__in=["company", "mentor", "student", "admin"]),
                name="user_role_known",
            ),
        ]

    def __str__(self):
        return self.display_name or self.username


class Review(models.Model):
    author = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="reviews_written",
    )
    target = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="reviews_received",
    )
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(fields=["author", "target"], name="review_one_per_pair"),
            models.CheckConstraint(
                check=models.Q(rating__gte=1, rating__lte=5),
                name="review_rating_range",
            ),
        ]

    def __str__(self):
        return f"Review {self.author_id} → {self.target_id}"


class CompanyProfile(models.Model):
    """Что делает компания, кого учит, какие навыки и до какого уровня."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="company_profile")
    company_name = models.CharField(max_length=200)
    description = models.TextField(blank=True, help_text="Чем занимается компания")
    what_we_do = models.TextField(
        blank=True,
        help_text="Продукты/услуги, чем занимаетесь день за днём",
    )
    industry = models.CharField(max_length=40, choices=INDUSTRY_CHOICES, blank=True, default="it_product")
    company_size = models.CharField(max_length=20, choices=COMPANY_SIZE_CHOICES, blank=True, default="11-50")
    website = models.URLField(blank=True)
    city = models.CharField(max_length=120, blank=True)

    primary_domain = models.CharField(
        max_length=40,
        choices=DOMAIN_CHOICES,
        blank=True,
        default="backend",
        help_text="Основная сфера, в которой ищете/обучаете людей",
    )
    roles_to_train = models.CharField(
        max_length=255,
        blank=True,
        help_text="Кого нужно обучить: junior backend, QA, data analyst…",
    )
    employee_type = models.CharField(
        max_length=30,
        choices=EMPLOYEE_TYPE_CHOICES,
        blank=True,
        default="new_hire",
    )
    skills_looking_for = models.TextField(
        blank=True,
        help_text="Какие навыки ищете у кандидатов/сотрудников",
    )
    entry_level = models.PositiveSmallIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="С какого уровня обычно берёте в обучение",
    )
    target_level = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="До какого уровня знаний нужно довести",
    )
    training_goals = models.TextField(
        blank=True,
        help_text="Цель обучения: выход на прод, стажировка, оффер…",
    )
    hire_after_training = models.BooleanField(
        default=True,
        help_text="Планируете ли нанимать после успешного обучения",
    )
    preferred_mentor_profile = models.TextField(
        blank=True,
        help_text="Какого ментора ищете: опыт, стиль, стек",
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                check=models.Q(entry_level__gte=1, entry_level__lte=5),
                name="company_entry_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(target_level__gte=1, target_level__lte=5),
                name="company_target_level_range",
            ),
        ]

    def __str__(self):
        return self.company_name


class MentorProfile(models.Model):
    class Format(models.TextChoices):
        ONLINE = "online", "Онлайн"
        OFFLINE = "offline", "Офлайн"
        HYBRID = "hybrid", "Гибрид"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="mentor_profile")
    bio = models.TextField(blank=True)
    experience_years = models.PositiveIntegerField(default=1, validators=[MinValueValidator(0)])
    format = models.CharField(max_length=20, choices=Format.choices, default=Format.ONLINE)
    city = models.CharField(max_length=120, blank=True)
    capacity = models.PositiveIntegerField(default=2, validators=[MinValueValidator(1)])
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=5.0)
    portfolio_url = models.URLField(blank=True)
    completed_contracts = models.PositiveIntegerField(default=0)

    # Сфера и экспертиза
    domain = models.CharField(
        max_length=40,
        choices=DOMAIN_CHOICES,
        default="backend",
        help_text="Сфера, в которой ментор помогает",
    )
    industries = models.CharField(
        max_length=120,
        blank=True,
        help_text="В каких индустриях работал (fintech, ecom…)",
    )
    specializations = models.TextField(
        blank=True,
        help_text="Узкие специализации: Django, PostgreSQL, system design…",
    )
    current_role = models.CharField(
        max_length=120,
        blank=True,
        help_text="Текущая должность / грейд",
    )
    languages = models.CharField(max_length=120, blank=True, default="Русский")

    # Кого ищет и до какого уровня доводит
    who_i_seek = models.TextField(
        blank=True,
        help_text="Кого берёт в менти: новички, джуны, switchers…",
    )
    student_min_level = models.PositiveSmallIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    student_max_level = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    outcome_level = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="До какого уровня обычно доводит ученика",
    )
    prepares_for_roles = models.CharField(
        max_length=255,
        blank=True,
        help_text="К каким ролям готовит: Junior Backend, QA…",
    )
    teaching_approach = models.TextField(
        blank=True,
        help_text="Как ведёт обучение: проекты, code review, mock-интервью…",
    )
    looking_for_companies = models.TextField(
        blank=True,
        help_text="Какие запросы компаний интересны",
    )

    class Meta:
        constraints = [
            models.CheckConstraint(check=models.Q(capacity__gte=1), name="mentor_capacity_positive"),
            models.CheckConstraint(
                check=models.Q(rating__gte=0, rating__lte=5),
                name="mentor_rating_range",
            ),
            models.CheckConstraint(
                check=models.Q(student_min_level__gte=1, student_min_level__lte=5),
                name="mentor_min_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(student_max_level__gte=1, student_max_level__lte=5),
                name="mentor_max_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(outcome_level__gte=1, outcome_level__lte=5),
                name="mentor_outcome_level_range",
            ),
        ]

    def __str__(self):
        return f"Mentor: {self.user}"

    @property
    def active_enrollments_count(self):
        from apps.contracts.models import Enrollment

        return Enrollment.objects.filter(
            mentor=self.user,
            status=Enrollment.Status.ACTIVE,
        ).count()

    @property
    def remaining_capacity(self):
        return max(0, self.capacity - self.active_enrollments_count)


class StudentProfile(models.Model):
    class Format(models.TextChoices):
        ONLINE = "online", "Онлайн"
        OFFLINE = "offline", "Офлайн"
        HYBRID = "hybrid", "Гибрид"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="student_profile")
    bio = models.TextField(blank=True)
    goal = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=120, blank=True)
    format = models.CharField(max_length=20, choices=Format.choices, default=Format.ONLINE)
    learning_score = models.DecimalField(max_digits=4, decimal_places=2, default=0.5)

    status = models.CharField(
        max_length=30,
        choices=STUDENT_STATUS_CHOICES,
        default="student",
    )
    education = models.CharField(max_length=255, blank=True)
    experience_summary = models.TextField(
        blank=True,
        help_text="Кратко про опыт: курсы, пет-проекты, работа",
    )
    target_domain = models.CharField(
        max_length=40,
        choices=DOMAIN_CHOICES,
        default="backend",
        help_text="Сфера, в которой хочет развиваться",
    )
    target_role = models.CharField(
        max_length=120,
        blank=True,
        help_text="Целевая роль: Junior Python Developer…",
    )
    current_level = models.PositiveSmallIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Текущий уровень знаний",
    )
    desired_level = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Желаемый уровень после обучения",
    )
    skills_have = models.TextField(blank=True, help_text="Что уже умеет")
    skills_want = models.TextField(blank=True, help_text="Чему хочет научиться")
    looking_for_mentor_in = models.TextField(
        blank=True,
        help_text="Какого ментора ищет: сфера, стиль, стек",
    )
    availability_hours = models.PositiveIntegerField(
        default=10,
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text="Часов в неделю на обучение",
    )
    languages = models.CharField(max_length=120, blank=True, default="Русский")
    motivation = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                check=models.Q(current_level__gte=1, current_level__lte=5),
                name="student_current_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(desired_level__gte=1, desired_level__lte=5),
                name="student_desired_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(availability_hours__gte=1, availability_hours__lte=60),
                name="student_hours_range",
            ),
        ]

    def __str__(self):
        return f"Student: {self.user}"
