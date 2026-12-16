"""ReportService: конверсия компании, заработок ментора, GMV и журнал."""

import csv
from datetime import datetime
from io import StringIO

from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth

from apps.accounts.models import User
from apps.common.exceptions import ApiError
from apps.contracts.models import Enrollment, TrainingContract, TrainingRequest
from apps.disputes.models import Dispute
from apps.payments.models import EscrowTransaction


class ReportError(ApiError):
    pass


def parse_period(params):
    raw_from = (params.get("from") or "").strip()
    raw_to = (params.get("to") or "").strip()
    start = end = None
    try:
        if raw_from:
            start = datetime.strptime(raw_from, "%Y-%m-%d").date()
        if raw_to:
            end = datetime.strptime(raw_to, "%Y-%m-%d").date()
    except ValueError:
        raise ReportError("from и to задаются как ГГГГ-ММ-ДД")
    if start and end and start > end:
        raise ReportError("from позже to")
    return start, end


def _between(qs, field, start, end):
    if start:
        qs = qs.filter(**{f"{field}__date__gte": start})
    if end:
        qs = qs.filter(**{f"{field}__date__lte": end})
    return qs


def _company_or_403(user):
    if user.role != User.Role.COMPANY and not user.is_staff:
        raise ReportError("Отчёт компании доступен роли company", status=403)


def company_conversion(user, params):
    _company_or_403(user)
    start, end = parse_period(params)
    requests = _between(TrainingRequest.objects.filter(company=user), "created_at", start, end)
    contracts = _between(TrainingContract.objects.filter(company=user), "created_at", start, end)
    students = _between(
        Enrollment.objects.filter(contract__company=user), "started_at", start, end
    )
    return {
        "requests_total": requests.count(),
        "contracts_total": contracts.count(),
        "contracts_active": contracts.filter(status=TrainingContract.Status.ACTIVE).count(),
        "contracts_completed": contracts.filter(status=TrainingContract.Status.COMPLETED).count(),
        "students_trained": students.count(),
    }


def mentor_earnings(user):
    if user.role != User.Role.MENTOR and not user.is_staff:
        raise ReportError("Отчёт ментора доступен роли mentor", status=403)
    payout = (
        EscrowTransaction.objects.filter(
            contract__mentor=user,
            tx_type=EscrowTransaction.TxType.RELEASE,
            status=EscrowTransaction.Status.RELEASED,
        ).aggregate(total=Sum("mentor_payout"))["total"]
        or 0
    )
    profile = getattr(user, "mentor_profile", None)
    return {
        "contracts": TrainingContract.objects.filter(mentor=user).count(),
        "active_enrollments": Enrollment.objects.filter(
            mentor=user, status=Enrollment.Status.ACTIVE
        ).count(),
        "earnings": str(payout),
        "rating": float(getattr(profile, "rating", 0) or 0),
    }


def admin_dashboard(user):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ReportError("Отчёт администратора недоступен", status=403)
    released = (
        EscrowTransaction.objects.filter(
            tx_type=EscrowTransaction.TxType.RELEASE,
            status=EscrowTransaction.Status.RELEASED,
        ).aggregate(total=Sum("amount"))["total"]
        or 0
    )
    fees = (
        EscrowTransaction.objects.filter(tx_type=EscrowTransaction.TxType.FEE).aggregate(
            total=Sum("amount")
        )["total"]
        or 0
    )
    return {
        "users": User.objects.count(),
        "active_contracts": TrainingContract.objects.filter(
            status=TrainingContract.Status.ACTIVE
        ).count(),
        "completed_contracts": TrainingContract.objects.filter(
            status=TrainingContract.Status.COMPLETED
        ).count(),
        "active_enrollments": Enrollment.objects.filter(status=Enrollment.Status.ACTIVE).count(),
        "gmv_released": str(released),
        "platform_commission": str(fees),
        "disputes_open": Dispute.objects.filter(status=Dispute.Status.OPEN).count(),
    }


def gmv_by_month(user, params):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ReportError("", status=403)
    start, end = parse_period(params)
    released = _between(
        EscrowTransaction.objects.filter(
            tx_type=EscrowTransaction.TxType.RELEASE,
            status=EscrowTransaction.Status.RELEASED,
        ),
        "created_at",
        start,
        end,
    )
    fees = _between(
        EscrowTransaction.objects.filter(tx_type=EscrowTransaction.TxType.FEE),
        "created_at",
        start,
        end,
    )
    contracts = _between(TrainingContract.objects.all(), "created_at", start, end)
    months = (
        released.annotate(month=TruncMonth("created_at"))
        .values("month")
        .annotate(operations=Count("id"), release_sum=Sum("amount"), fee_sum=Sum("platform_fee"))
        .order_by("month")
    )
    return {
        "released_sum": str(released.aggregate(total=Sum("amount"))["total"] or 0),
        "fee_sum": str(fees.aggregate(total=Sum("amount"))["total"] or 0),
        "active_contracts": contracts.filter(status=TrainingContract.Status.ACTIVE).count(),
        "completed_contracts": contracts.filter(status=TrainingContract.Status.COMPLETED).count(),
        "months": [
            {
                "month": row["month"].date().isoformat() if row["month"] else None,
                "operations": row["operations"],
                "release_sum": str(row["release_sum"] or 0),
                "fee_sum": str(row["fee_sum"] or 0),
            }
            for row in months
        ],
    }


def ledger_queryset(user, params):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ReportError("Журнал читает только администратор", status=403)
    start, end = parse_period(params)
    qs = EscrowTransaction.objects.select_related("contract").order_by("-created_at")
    qs = _between(qs, "created_at", start, end)
    status = (params.get("status") or "").strip()
    tx_type = (params.get("tx_type") or "").strip()
    contract = (params.get("contract") or "").strip()
    if status:
        if status not in EscrowTransaction.Status.values:
            raise ReportError("Неизвестный status")
        qs = qs.filter(status=status)
    if tx_type:
        if tx_type not in EscrowTransaction.TxType.values:
            raise ReportError("Неизвестный tx_type")
        qs = qs.filter(tx_type=tx_type)
    if contract:
        if not contract.isdigit():
            raise ReportError("contract задаётся числом")
        qs = qs.filter(contract_id=int(contract))
    return qs[:100]


def ledger_csv(rows):
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "id",
            "contract_id",
            "amount",
            "platform_fee",
            "mentor_payout",
            "status",
            "tx_type",
            "event_id",
            "created_at",
        ]
    )
    for row in rows:
        writer.writerow(
            [
                row.id,
                row.contract_id,
                row.amount,
                row.platform_fee,
                row.mentor_payout,
                row.status,
                row.tx_type,
                row.event_id,
                row.created_at.isoformat(),
            ]
        )
    return buffer.getvalue()
