from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Skill(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        related_name="children",
        on_delete=models.CASCADE,
    )
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProfileSkill(models.Model):
    class OwnerType(models.TextChoices):
        MENTOR = "mentor", "Mentor"
        STUDENT = "student", "Student"
        REQUEST = "request", "Training request"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="profile_skills",
    )
    training_request = models.ForeignKey(
        "contracts.TrainingRequest",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="required_skills",
    )
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="profile_links")
    level = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="1=beginner … 5=expert",
    )
    is_verified = models.BooleanField(default=False)
    owner_type = models.CharField(max_length=20, choices=OwnerType.choices)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "skill"],
                condition=models.Q(user__isnull=False),
                name="uniq_user_skill",
            ),
            models.UniqueConstraint(
                fields=["training_request", "skill"],
                condition=models.Q(training_request__isnull=False),
                name="uniq_request_skill",
            ),
            models.CheckConstraint(
                check=models.Q(level__gte=1, level__lte=5),
                name="profileskill_level_range",
            ),
            models.CheckConstraint(
                check=(
                    models.Q(user__isnull=False, training_request__isnull=True)
                    | models.Q(user__isnull=True, training_request__isnull=False)
                ),
                name="profileskill_one_owner",
            ),
        ]

    def __str__(self):
        return f"{self.skill} L{self.level}"
