from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.payments.services import EscrowError, fund_escrow, get_or_create_escrow

from .models import (
    ContractMilestone,
    Enrollment,
    StudentApplication,
    TrainingContract,
    TrainingRequest,
)


class ContractError(Exception):
    pass


DEFAULT_MILESTONES = (
    ("Основы и онбординг", Decimal("0.30")),
    ("Практический проект", Decimal("0.40")),
    ("Финальная приёмка / оффер", Decimal("0.30")),
)


@transaction.atomic
def select_mentor(
    training_request: TrainingRequest,
    mentor: User,
    company: User,
) -> TrainingContract:
    if training_request.company_id != company.id:
        raise ContractError("Not your request")
    if training_request.status != TrainingRequest.Status.OPEN:
        raise ContractError("Request is not open")
    if mentor.role != User.Role.MENTOR:
        raise ContractError("User is not a mentor")
    if not hasattr(mentor, "mentor_profile") or mentor.mentor_profile.remaining_capacity <= 0:
        raise ContractError("Mentor has no capacity")

    fee = Decimal(str(getattr(settings, "PLATFORM_FEE_RATE", 0.15)))
    contract = TrainingContract.objects.create(
        request=training_request,
        company=company,
        mentor=mentor,
        total_amount=training_request.budget,
        platform_fee_rate=fee,
        status=TrainingContract.Status.PENDING_MENTOR,
    )

    remaining = training_request.budget
    for i, (title, share) in enumerate(DEFAULT_MILESTONES, start=1):
        if i == len(DEFAULT_MILESTONES):
            amount = remaining
        else:
            amount = (training_request.budget * share).quantize(Decimal("0.01"))
            remaining -= amount
        ContractMilestone.objects.create(
            contract=contract,
            order=i,
            title=title,
            amount=amount,
            criteria=f"Критерии этапа: {title}",
        )

    get_or_create_escrow(contract)
    fund_escrow(contract, training_request.budget, company)

    training_request.status = TrainingRequest.Status.MATCHED
    training_request.save(update_fields=["status"])

    contract.status = TrainingContract.Status.ACTIVE
    contract.activated_at = timezone.now()
    contract.save(update_fields=["status", "activated_at"])

    from apps.documents.services import create_mentoring_agreement

    create_mentoring_agreement(contract, created_by=company)
    return contract



@transaction.atomic
def apply_student(contract: TrainingContract, student: User, cover_letter: str = "") -> StudentApplication:
    if student.role != User.Role.STUDENT:
        raise ContractError("Only students can apply")
    if contract.status != TrainingContract.Status.ACTIVE:
        raise ContractError("Contract is not active")
    app, created = StudentApplication.objects.get_or_create(
        contract=contract,
        student=student,
        defaults={"cover_letter": cover_letter},
    )
    if not created:
        raise ContractError("Already applied")
    return app


@transaction.atomic
def select_student(contract: TrainingContract, student: User, mentor: User) -> Enrollment:
    if contract.mentor_id != mentor.id:
        raise ContractError("Not your contract")
    if contract.status != TrainingContract.Status.ACTIVE:
        raise ContractError("Contract is not active")

    profile = mentor.mentor_profile
    if profile.remaining_capacity <= 0:
        raise ContractError("Mentor capacity exceeded")

    enrolled = contract.enrollments.filter(status=Enrollment.Status.ACTIVE).count()
    if enrolled >= contract.request.headcount:
        raise ContractError("Headcount limit reached for this contract")

    if contract.enrollments.filter(student=student).exists():
        raise ContractError("Student already enrolled")

    app = StudentApplication.objects.filter(contract=contract, student=student).first()
    if app:
        app.status = StudentApplication.Status.SELECTED
        app.selected_by_mentor = True
        app.save(update_fields=["status", "selected_by_mentor"])
    else:
        StudentApplication.objects.create(
            contract=contract,
            student=student,
            status=StudentApplication.Status.SELECTED,
            selected_by_mentor=True,
            cover_letter="Selected from student pool",
        )

    enrollment = Enrollment.objects.create(
        contract=contract,
        student=student,
        mentor=mentor,
        status=Enrollment.Status.ACTIVE,
    )
    from apps.documents.services import create_training_consent

    create_training_consent(enrollment, created_by=mentor)
    return enrollment

