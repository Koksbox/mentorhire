import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Sum


class TrainingRequest(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        MATCHED = "matched", "Matched"
        CLOSED = "closed", "Closed"
        CANCELLED = "cancelled", "Cancelled"

    company = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="training_requests",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    budget = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    deadline = models.DateField(null=True, blank=True)
    headcount = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)

    # Параметры «кого и до какого уровня учим»
    role_to_train = models.CharField(
        max_length=120,
        blank=True,
        help_text="Роль: Junior Backend, QA intern…",
    )
    domain = models.CharField(max_length=40, blank=True, default="backend")
    employee_type = models.CharField(max_length=30, blank=True, default="new_hire")
    entry_level = models.PositiveSmallIntegerField(default=1)
    target_level = models.PositiveSmallIntegerField(default=3)
    skills_focus = models.TextField(
        blank=True,
        help_text="На чём сфокусировать обучение помимо тегов навыков",
    )
    success_criteria = models.TextField(
        blank=True,
        help_text="Критерий успеха: пет-проект, mock-интервью, оффер…",
    )

    class Meta:
        indexes = [
            models.Index(fields=["company", "status"], name="req_company_status_idx"),
        ]
        constraints = [
            models.CheckConstraint(check=models.Q(budget__gte=0), name="request_budget_nonneg"),
            models.CheckConstraint(check=models.Q(headcount__gte=1), name="request_headcount_positive"),
            models.CheckConstraint(
                check=models.Q(entry_level__gte=1, entry_level__lte=5),
                name="request_entry_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(target_level__gte=1, target_level__lte=5),
                name="request_target_level_range",
            ),
            models.CheckConstraint(
                check=models.Q(status__in=["open", "matched", "closed", "cancelled"]),
                name="request_status_known",
            ),
        ]

    def __str__(self):
        return self.title


class TrainingContract(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING_MENTOR = "pending_mentor", "Pending mentor"
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    request = models.ForeignKey(
        TrainingRequest,
        on_delete=models.CASCADE,
        related_name="contracts",
    )
    company = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="company_contracts",
    )
    mentor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="mentor_contracts",
    )
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    platform_fee_rate = models.DecimalField(max_digits=5, decimal_places=4, default=0.15)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    activated_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["company", "status"], name="contract_company_status_idx"),
            models.Index(fields=["mentor", "status"], name="contract_mentor_status_idx"),
        ]
        constraints = [
            models.CheckConstraint(check=models.Q(total_amount__gte=0), name="contract_amount_nonneg"),
            models.CheckConstraint(
                check=models.Q(platform_fee_rate__gte=0, platform_fee_rate__lte=1),
                name="contract_fee_rate_range",
            ),
            models.CheckConstraint(
                check=models.Q(status__in=["draft", "pending_mentor", "active", "completed", "cancelled"]),
                name="contract_status_known",
            ),
        ]

    def clean(self):
        milestones_sum = self.milestones.aggregate(total=Sum("amount"))["total"]
        if milestones_sum and milestones_sum > self.total_amount:
            raise ValidationError("Sum of milestones exceeds contract total_amount")

    def __str__(self):
        return f"Contract #{self.pk} ({self.status})"


class ContractMilestone(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUBMITTED = "submitted", "Submitted by mentor"
        APPROVED = "approved", "Approved"
        DISPUTED = "disputed", "Disputed"
        RELEASED = "released", "Funds released"

    contract = models.ForeignKey(
        TrainingContract,
        on_delete=models.CASCADE,
        related_name="milestones",
    )
    order = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=200)
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    criteria = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    due_date = models.DateField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["order", "id"]
        unique_together = ("contract", "order")
        constraints = [
            models.CheckConstraint(check=models.Q(amount__gte=0), name="milestone_amount_nonneg"),
            models.CheckConstraint(check=models.Q(order__gte=1), name="milestone_order_positive"),
            models.CheckConstraint(
                check=models.Q(status__in=["pending", "submitted", "approved", "disputed", "released"]),
                name="milestone_status_known",
            ),
        ]

    def __str__(self):
        return f"{self.contract_id}:{self.order} {self.title}"


class StudentApplication(models.Model):
    class Status(models.TextChoices):
        APPLIED = "applied", "Applied"
        SELECTED = "selected", "Selected by mentor"
        REJECTED = "rejected", "Rejected"
        WITHDRAWN = "withdrawn", "Withdrawn"

    contract = models.ForeignKey(
        TrainingContract,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    cover_letter = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.APPLIED)
    applied_at = models.DateTimeField(auto_now_add=True)
    selected_by_mentor = models.BooleanField(default=False)

    class Meta:
        unique_together = ("contract", "student")
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["applied", "selected", "rejected", "withdrawn"]),
                name="application_status_known",
            ),
        ]

    def __str__(self):
        return f"App {self.student_id} → contract {self.contract_id}"


class Enrollment(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        DROPPED = "dropped", "Dropped"

    class HireStatus(models.TextChoices):
        TRAINING = "training", "В обучении"
        READY = "ready", "Готов к приёмке"
        INTERVIEW = "interview", "Интервью у компании"
        OFFERED = "offered", "Оффер выдан"
        HIRED = "hired", "Принят"
        REJECTED = "rejected", "Не принят"

    contract = models.ForeignKey(
        TrainingContract,
        on_delete=models.CASCADE,
        related_name="enrollments",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="enrollments",
    )
    mentor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="mentored_enrollments",
    )
    started_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    hire_status = models.CharField(
        max_length=20,
        choices=HireStatus.choices,
        default=HireStatus.TRAINING,
    )
    progress_note = models.CharField(max_length=255, blank=True)
    company_note = models.TextField(blank=True)

    class Meta:
        unique_together = ("contract", "student")
        indexes = [
            models.Index(fields=["mentor", "status"], name="enroll_mentor_status_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["active", "completed", "dropped"]),
                name="enrollment_status_known",
            ),
            models.CheckConstraint(
                check=models.Q(hire_status__in=["training", "ready", "interview", "offered", "hired", "rejected"]),
                name="enrollment_hire_status_known",
            ),
        ]

    def __str__(self):
        return f"Enrollment {self.student_id} @ {self.contract_id}"

    @property
    def task_progress(self):
        total = self.tasks.count()
        if not total:
            return {"total": 0, "done": 0, "submitted": 0, "pct": 0}
        done = self.tasks.filter(status="done").count()
        submitted = self.tasks.filter(status="submitted").count()
        return {
            "total": total,
            "done": done,
            "submitted": submitted,
            "pct": round(100 * done / total),
        }




class Task(models.Model):
    class Status(models.TextChoices):
        TODO = "todo", "To do"
        IN_PROGRESS = "in_progress", "In progress"
        SUBMITTED = "submitted", "Submitted"
        DONE = "done", "Done"
        REVISION = "revision", "Needs revision"

    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.TODO)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["todo", "in_progress", "submitted", "done", "revision"]),
                name="task_status_known",
            ),
        ]

    def __str__(self):
        return self.title


def task_file_path(instance, filename):
    ext = Path(filename).suffix.lower()
    allowed = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".txt", ".md", ".zip", ".doc", ".docx", ".py", ".csv"}
    if ext not in allowed:
        ext = ""
    return f"task_files/{instance.task_id}/{uuid.uuid4().hex}{ext}"


class TaskFile(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="files")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="task_files",
    )
    file = models.FileField(upload_to=task_file_path)
    original_name = models.CharField(max_length=180)
    size = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.original_name


class CurriculumItem(models.Model):
    request = models.ForeignKey(
        TrainingRequest,
        on_delete=models.CASCADE,
        related_name="curriculum",
    )
    title = models.CharField(max_length=200)
    control_title = models.CharField(max_length=200)
    control_text = models.TextField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="curriculum_items",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.title


class CompanyLead(models.Model):
    class Kind(models.TextChoices):
        DIRECT = "direct", "Direct"
        MENTOR_REQUEST = "mentor_request", "Ask for a mentor"

    company = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="incoming_leads",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="company_leads",
    )
    training_request = models.ForeignKey(
        TrainingRequest,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="leads",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    cover_letter = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(kind__in=["direct", "mentor_request"]),
                name="company_lead_kind_known",
            ),
        ]

    def __str__(self):
        return f"Lead {self.kind} #{self.pk}"


class CancelRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    contract = models.ForeignKey(
        TrainingContract,
        on_delete=models.CASCADE,
        related_name="cancel_requests",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="cancel_requests",
    )
    reason = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    decision_note = models.TextField(blank=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="decided_cancel_requests",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]
        indexes = [
            models.Index(fields=["status"], name="cancel_request_status_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["pending", "approved", "rejected"]),
                name="cancel_request_status_known",
            ),
        ]

    def __str__(self):
        return f"CancelRequest #{self.pk} ({self.status})"


class TaskFeedback(models.Model):
    task = models.OneToOneField(Task, on_delete=models.CASCADE, related_name="feedback")
    student_submission = models.TextField(blank=True)
    mentor_comment = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Feedback for task {self.task_id}"
