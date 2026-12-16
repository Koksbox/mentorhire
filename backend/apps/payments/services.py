"""Escrow state machine: PENDING → AUTHORIZED → HELD → RELEASED / DISPUTED / REFUNDED."""

from decimal import Decimal
from uuid import uuid4

from django.db import transaction
from django.utils import timezone

from apps.contracts.models import ContractMilestone, TrainingContract
from apps.payments.models import EscrowAccount, EscrowTransaction


from apps.common.exceptions import ApiError


class EscrowError(ApiError):
    pass


def transactions_for_party(user):
    from apps.accounts.models import User

    qs = EscrowTransaction.objects.select_related("contract", "milestone").order_by("-created_at")
    if user.role == User.Role.ADMIN or user.is_staff:
        return qs[:100]
    return (qs.filter(contract__company=user) | qs.filter(contract__mentor=user))[:100]


def get_or_create_escrow(contract: TrainingContract) -> EscrowAccount:
    escrow, _ = EscrowAccount.objects.get_or_create(contract=contract)
    return escrow


def _event_id(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex}"


@transaction.atomic
def fund_escrow(
    contract: TrainingContract,
    amount: Decimal,
    actor,
    event_id: str | None = None,
) -> EscrowAccount:
    if amount <= 0:
        raise EscrowError("Amount must be positive")
    if contract.status not in (
        TrainingContract.Status.DRAFT,
        TrainingContract.Status.PENDING_MENTOR,
        TrainingContract.Status.ACTIVE,
    ):
        raise EscrowError("Contract cannot be funded in current status")

    eid = event_id or _event_id("fund")
    existing = EscrowTransaction.objects.filter(event_id=eid).first()
    if existing:
        return get_or_create_escrow(contract)

    escrow = EscrowAccount.objects.select_for_update().get(
        pk=get_or_create_escrow(contract).pk
    )
    if escrow.status == EscrowAccount.Status.FROZEN:
        raise EscrowError("Escrow is frozen due to dispute")

    escrow.funded_amount += amount
    escrow.held_amount += amount
    if escrow.status in (EscrowAccount.Status.EMPTY, EscrowAccount.Status.REFUNDED):
        escrow.status = EscrowAccount.Status.FUNDED
    escrow.save()

    EscrowTransaction.objects.create(
        contract=contract,
        amount=amount,
        status=EscrowTransaction.Status.HELD,
        tx_type=EscrowTransaction.TxType.FUND,
        event_id=eid,
        actor=actor,
        note="Company funded escrow (HELD)",
    )
    return escrow


@transaction.atomic
def submit_milestone(milestone: ContractMilestone, actor) -> ContractMilestone:
    milestone = ContractMilestone.objects.select_for_update().get(pk=milestone.pk)
    if milestone.status != ContractMilestone.Status.PENDING:
        raise EscrowError("Milestone is not pending")
    if milestone.contract.mentor_id != actor.id and not actor.is_staff:
        raise EscrowError("Only assigned mentor can submit milestone")
    milestone.status = ContractMilestone.Status.SUBMITTED
    milestone.submitted_at = timezone.now()
    milestone.save(update_fields=["status", "submitted_at"])

    from apps.documents.services import create_milestone_act

    create_milestone_act(milestone, created_by=actor)
    return milestone



@transaction.atomic
def approve_and_release_milestone(
    milestone: ContractMilestone,
    actor,
    event_id: str | None = None,
) -> EscrowAccount:
    """Company approves → atomic release mentor share + platform fee (idempotent)."""
    eid = event_id or _event_id(f"release-m{milestone.pk}")
    existing = EscrowTransaction.objects.filter(event_id=eid).first()
    if existing:
        return get_or_create_escrow(milestone.contract)

    milestone = (
        ContractMilestone.objects.select_for_update()
        .select_related("contract")
        .get(pk=milestone.pk)
    )
    contract = milestone.contract
    if contract.status == TrainingContract.Status.CANCELLED:
        raise EscrowError("Контракт отменён, новые выплаты не создаются")
    if contract.company_id != actor.id and not actor.is_staff:
        raise EscrowError("Only company can approve milestone")
    if milestone.status not in (
        ContractMilestone.Status.SUBMITTED,
        ContractMilestone.Status.DISPUTED,
    ):
        raise EscrowError("Milestone must be submitted")

    # Guard against double release of same milestone
    if EscrowTransaction.objects.filter(
        milestone=milestone,
        tx_type=EscrowTransaction.TxType.RELEASE,
        status=EscrowTransaction.Status.RELEASED,
    ).exists():
        raise EscrowError("Milestone already released")

    escrow = EscrowAccount.objects.select_for_update().get(
        pk=get_or_create_escrow(contract).pk
    )
    if escrow.status == EscrowAccount.Status.FROZEN and milestone.status != ContractMilestone.Status.DISPUTED:
        raise EscrowError("Escrow frozen")
    if escrow.held_amount < milestone.amount:
        raise EscrowError("Insufficient held funds for milestone")

    fee_rate = contract.platform_fee_rate or Decimal("0.15")
    fee = (milestone.amount * fee_rate).quantize(Decimal("0.01"))
    mentor_share = milestone.amount - fee

    escrow.held_amount -= milestone.amount
    escrow.released_amount += milestone.amount
    escrow.status = (
        EscrowAccount.Status.RELEASED
        if escrow.held_amount == 0
        else EscrowAccount.Status.PARTIALLY_RELEASED
    )
    escrow.save()

    EscrowTransaction.objects.create(
        contract=contract,
        milestone=milestone,
        amount=milestone.amount,
        platform_fee=fee,
        mentor_payout=mentor_share,
        status=EscrowTransaction.Status.RELEASED,
        tx_type=EscrowTransaction.TxType.RELEASE,
        event_id=eid,
        actor=actor,
        note=f"Release milestone #{milestone.order}",
        released_at=timezone.now(),
    )
    if fee > 0:
        EscrowTransaction.objects.create(
            contract=contract,
            milestone=milestone,
            amount=fee,
            platform_fee=fee,
            status=EscrowTransaction.Status.RELEASED,
            tx_type=EscrowTransaction.TxType.FEE,
            event_id=_event_id(f"fee-m{milestone.pk}"),
            actor=actor,
            note="Platform fee",
            released_at=timezone.now(),
        )

    milestone.status = ContractMilestone.Status.RELEASED
    milestone.approved_at = timezone.now()
    milestone.save(update_fields=["status", "approved_at"])

    if not contract.milestones.exclude(status=ContractMilestone.Status.RELEASED).exists():
        contract.status = TrainingContract.Status.COMPLETED
        contract.completed_at = timezone.now()
        contract.save(update_fields=["status", "completed_at"])
        if hasattr(contract.mentor, "mentor_profile"):
            profile = contract.mentor.mentor_profile
            profile.completed_contracts += 1
            profile.save(update_fields=["completed_contracts"])

    return escrow


@transaction.atomic
def freeze_escrow(contract: TrainingContract, actor, note: str = "") -> EscrowAccount:
    escrow = EscrowAccount.objects.select_for_update().get(
        pk=get_or_create_escrow(contract).pk
    )
    escrow.status = EscrowAccount.Status.FROZEN
    escrow.save(update_fields=["status", "updated_at"])
    EscrowTransaction.objects.create(
        contract=contract,
        amount=Decimal("0"),
        status=EscrowTransaction.Status.DISPUTED,
        tx_type=EscrowTransaction.TxType.ADJUSTMENT,
        event_id=_event_id("freeze"),
        actor=actor,
        note=note or "Escrow frozen",
    )
    return escrow


@transaction.atomic
def refund_held(
    contract: TrainingContract,
    actor,
    amount: Decimal | None = None,
    event_id: str | None = None,
) -> EscrowAccount:
    eid = event_id or _event_id("refund")
    if EscrowTransaction.objects.filter(event_id=eid).exists():
        return get_or_create_escrow(contract)

    escrow = EscrowAccount.objects.select_for_update().get(
        pk=get_or_create_escrow(contract).pk
    )
    refund = amount if amount is not None else escrow.held_amount
    if refund <= 0 or refund > escrow.held_amount:
        raise EscrowError("Invalid refund amount")
    escrow.held_amount -= refund
    escrow.refunded_amount += refund
    escrow.status = (
        EscrowAccount.Status.REFUNDED
        if escrow.held_amount == 0
        else EscrowAccount.Status.PARTIALLY_RELEASED
    )
    escrow.save()
    EscrowTransaction.objects.create(
        contract=contract,
        amount=refund,
        status=EscrowTransaction.Status.REFUNDED,
        tx_type=EscrowTransaction.TxType.REFUND,
        event_id=eid,
        actor=actor,
        note="Refund to company",
    )
    return escrow
