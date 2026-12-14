from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class EscrowAccount(models.Model):
    class Status(models.TextChoices):
        EMPTY = "empty", "Empty"
        FUNDED = "funded", "Funded (HELD)"
        PARTIALLY_RELEASED = "partially_released", "Partially released"
        RELEASED = "released", "Fully released"
        REFUNDED = "refunded", "Refunded"
        FROZEN = "frozen", "Frozen (dispute)"

    contract = models.OneToOneField(
        "contracts.TrainingContract",
        on_delete=models.CASCADE,
        related_name="escrow",
    )
    funded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    held_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    released_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.EMPTY)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(check=models.Q(funded_amount__gte=0), name="escrow_funded_nonneg"),
            models.CheckConstraint(check=models.Q(held_amount__gte=0), name="escrow_held_nonneg"),
            models.CheckConstraint(check=models.Q(released_amount__gte=0), name="escrow_released_nonneg"),
            models.CheckConstraint(check=models.Q(refunded_amount__gte=0), name="escrow_refunded_nonneg"),
            models.CheckConstraint(
                check=models.Q(
                    status__in=[
                        "empty",
                        "funded",
                        "partially_released",
                        "released",
                        "refunded",
                        "frozen",
                    ]
                ),
                name="escrow_status_known",
            ),
        ]

    def __str__(self):
        return f"Escrow contract={self.contract_id} {self.status}"


class EscrowTransaction(models.Model):
    """Idempotent escrow ledger entry (event_id prevents double payout)."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        AUTHORIZED = "authorized", "Authorized"
        HELD = "held", "Held"
        RELEASED = "released", "Released"
        DISPUTED = "disputed", "Disputed"
        REFUNDED = "refunded", "Refunded"
        AUTO_RELEASED = "auto_released", "Auto-released"

    class TxType(models.TextChoices):
        FUND = "fund", "Fund"
        RELEASE = "release", "Release to mentor"
        REFUND = "refund", "Refund to company"
        FEE = "fee", "Platform fee"
        ADJUSTMENT = "adjustment", "Adjustment"

    contract = models.ForeignKey(
        "contracts.TrainingContract",
        on_delete=models.CASCADE,
        related_name="escrow_transactions",
    )
    milestone = models.ForeignKey(
        "contracts.ContractMilestone",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="escrow_transactions",
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    platform_fee = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    mentor_payout = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    tx_type = models.CharField(max_length=20, choices=TxType.choices, default=TxType.FUND)
    event_id = models.CharField(max_length=64, unique=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    released_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["contract", "tx_type"], name="escrow_tx_contract_type_idx"),
        ]
        constraints = [
            models.CheckConstraint(check=models.Q(amount__gte=0), name="escrow_tx_amount_nonneg"),
            models.CheckConstraint(check=models.Q(platform_fee__gte=0), name="escrow_tx_fee_nonneg"),
            models.CheckConstraint(check=models.Q(mentor_payout__gte=0), name="escrow_tx_payout_nonneg"),
            models.CheckConstraint(
                check=models.Q(tx_type__in=["fund", "release", "refund", "fee", "adjustment"]),
                name="escrow_tx_type_known",
            ),
        ]

    def __str__(self):
        return f"{self.tx_type} {self.amount} [{self.status}]"
