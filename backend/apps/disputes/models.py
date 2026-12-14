from django.conf import settings
from django.db import models


class Dispute(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        RESOLVED_RELEASE = "resolved_release", "Resolved: release to mentor"
        RESOLVED_REFUND = "resolved_refund", "Resolved: refund company"
        RESOLVED_SPLIT = "resolved_split", "Resolved: split"

    contract = models.ForeignKey(
        "contracts.TrainingContract",
        on_delete=models.CASCADE,
        related_name="disputes",
    )
    milestone = models.ForeignKey(
        "contracts.ContractMilestone",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="disputes",
    )
    opened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="opened_disputes",
    )
    reason = models.TextField()
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.OPEN)
    resolution = models.TextField(blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resolved_disputes",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["status"], name="dispute_status_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(status__in=["open", "resolved_release", "resolved_refund", "resolved_split"]),
                name="dispute_status_known",
            ),
        ]

    def __str__(self):
        return f"Dispute #{self.pk} ({self.status})"
