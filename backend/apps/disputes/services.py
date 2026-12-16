from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.common.exceptions import ApiError
from apps.contracts.models import ContractMilestone, TrainingContract
from apps.payments.services import approve_and_release_milestone, freeze_escrow, refund_held

from .models import Dispute


def disputes_for(user, status=None):
    qs = Dispute.objects.select_related("contract", "opened_by").order_by("-created_at")
    if user.role != User.Role.ADMIN and not user.is_staff:
        qs = qs.filter(opened_by=user) | qs.filter(contract__company=user) | qs.filter(
            contract__mentor=user
        )
    if status:
        if status not in Dispute.Status.values:
            raise ApiError("Неизвестный status")
        qs = qs.filter(status=status)
    return qs.distinct()[:100]


@transaction.atomic
def open_dispute(user, contract_id, milestone_id, reason):
    reason = (reason or "").strip()
    if not contract_id or not reason:
        raise ApiError("contract и reason обязательны")
    contract = TrainingContract.objects.filter(pk=contract_id).first()
    if contract is None:
        raise ApiError("Контракт не найден", status=404)
    if user.id not in (contract.company_id, contract.mentor_id) and not user.is_staff:
        raise ApiError("Спор открывает компания или ментор контракта", status=403)
    milestone = None
    if milestone_id:
        milestone = ContractMilestone.objects.filter(pk=milestone_id, contract=contract).first()
        if milestone is None:
            raise ApiError("Этап не найден", status=404)
        milestone.status = ContractMilestone.Status.DISPUTED
        milestone.save(update_fields=["status"])
    dispute = Dispute.objects.create(
        contract=contract,
        milestone=milestone,
        opened_by=user,
        reason=reason,
    )
    freeze_escrow(contract, user, note=f"Dispute #{dispute.pk}")
    return dispute


@transaction.atomic
def resolve_dispute(user, pk, action, resolution):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ApiError("Решение принимает администратор", status=403)
    dispute = Dispute.objects.select_related("contract", "milestone").filter(pk=pk).first()
    if dispute is None:
        raise ApiError("Спор не найден", status=404)
    if dispute.status != Dispute.Status.OPEN:
        raise ApiError("Спор уже закрыт")
    if action == "release" and dispute.milestone:
        escrow = dispute.contract.escrow
        escrow.status = "funded"
        escrow.save(update_fields=["status"])
        approve_and_release_milestone(dispute.milestone, user)
        dispute.status = Dispute.Status.RESOLVED_RELEASE
    elif action == "refund":
        refund_held(dispute.contract, user)
        dispute.status = Dispute.Status.RESOLVED_REFUND
    else:
        raise ApiError("action должен быть release или refund")
    dispute.resolution = resolution or ""
    dispute.resolved_by = user
    dispute.resolved_at = timezone.now()
    dispute.save()
    return dispute
