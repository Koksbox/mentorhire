from django.conf import settings
from django.db import models
from django.utils import timezone


class PlatformDocument(models.Model):
    """Электронный документ платформы (договор / акт / оффер / согласие)."""

    class DocType(models.TextChoices):
        MENTORING_AGREEMENT = "mentoring_agreement", "Договор менторства (компания ↔ ментор)"
        TRAINING_CONSENT = "training_consent", "Согласие на обучение (студент ↔ ментор)"
        MILESTONE_ACT = "milestone_act", "Акт приёмки этапа"
        OFFER_LETTER = "offer_letter", "Оффер / приглашение на работу"
        COMPLETION_CERT = "completion_cert", "Сертификат завершения обучения"
        WORK_REPORT = "work_report", "Отчёт студента"
        NDA = "nda", "NDA / конфиденциальность"

    class Status(models.TextChoices):
        DRAFT = "draft", "Черновик"
        PENDING = "pending", "Ожидает подписей"
        PARTIALLY_SIGNED = "partially_signed", "Частично подписан"
        SIGNED = "signed", "Подписан всеми"
        REJECTED = "rejected", "Отклонён"
        ARCHIVED = "archived", "В архиве"

    doc_type = models.CharField(max_length=40, choices=DocType.choices)
    title = models.CharField(max_length=255)
    body = models.TextField(help_text="Текст документа (демо-версия без PDF)")
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)

    contract = models.ForeignKey(
        "contracts.TrainingContract",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="documents",
    )
    enrollment = models.ForeignKey(
        "contracts.Enrollment",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="documents",
    )
    milestone = models.ForeignKey(
        "contracts.ContractMilestone",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="documents",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_documents",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    signed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(
                    status__in=["draft", "pending", "partially_signed", "signed", "rejected", "archived"]
                ),
                name="document_status_known",
            ),
        ]

    def __str__(self):
        return f"{self.get_doc_type_display()} #{self.pk}"

    def refresh_status(self):
        reqs = list(self.signatures.all())
        if not reqs:
            return
        if any(s.status == DocumentSignature.Status.REJECTED for s in reqs):
            self.status = self.Status.REJECTED
        elif all(s.status == DocumentSignature.Status.SIGNED for s in reqs):
            self.status = self.Status.SIGNED
            self.signed_at = timezone.now()
        elif any(s.status == DocumentSignature.Status.SIGNED for s in reqs):
            self.status = self.Status.PARTIALLY_SIGNED
        else:
            self.status = self.Status.PENDING
        self.save(update_fields=["status", "signed_at", "updated_at"])


class DocumentSignature(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Ожидает"
        SIGNED = "signed", "Подписано"
        REJECTED = "rejected", "Отклонено"

    class PartyRole(models.TextChoices):
        COMPANY = "company", "Компания"
        MENTOR = "mentor", "Ментор"
        STUDENT = "student", "Студент"
        ADMIN = "admin", "Админ / платформа"

    document = models.ForeignKey(
        PlatformDocument,
        on_delete=models.CASCADE,
        related_name="signatures",
    )
    signer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="document_signatures",
    )
    party_role = models.CharField(max_length=20, choices=PartyRole.choices)
    sign_order = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    comment = models.CharField(max_length=255, blank=True)
    signed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("document", "signer")
        ordering = ["sign_order", "id"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["pending", "signed", "rejected"]),
                name="signature_status_known",
            ),
        ]

    def __str__(self):
        return f"{self.party_role}:{self.status} doc={self.document_id}"


class FAQItem(models.Model):
    class Audience(models.TextChoices):
        ALL = "all", "Все"
        COMPANY = "company", "Компания"
        MENTOR = "mentor", "Ментор"
        STUDENT = "student", "Студент"
        ADMIN = "admin", "Админ"

    audience = models.CharField(max_length=20, choices=Audience.choices, default=Audience.ALL)
    category = models.CharField(max_length=80, blank=True)
    question = models.CharField(max_length=300)
    answer = models.TextField()
    order = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "id"]
        indexes = [
            models.Index(fields=["audience", "is_published"], name="faq_audience_pub_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(audience__in=["all", "company", "mentor", "student", "admin"]),
                name="faq_audience_known",
            ),
        ]

    def __str__(self):
        return self.question
