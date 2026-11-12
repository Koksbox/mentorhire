"""Создание и проведение документов по сценариям платформы."""

from django.db import transaction
from django.utils import timezone

from apps.documents.models import DocumentSignature, PlatformDocument


def _ensure_signature(document, user, party_role):
    if not user:
        return
    DocumentSignature.objects.get_or_create(
        document=document,
        signer=user,
        defaults={"party_role": party_role, "status": DocumentSignature.Status.PENDING},
    )


def _create_doc(*, doc_type, title, body, contract=None, enrollment=None, milestone=None, created_by=None, parties):
    """parties: list of (user, party_role)."""
    existing = PlatformDocument.objects.filter(
        doc_type=doc_type,
        contract=contract,
        enrollment=enrollment,
        milestone=milestone,
    ).exclude(status=PlatformDocument.Status.REJECTED).first()
    if existing:
        return existing

    doc = PlatformDocument.objects.create(
        doc_type=doc_type,
        title=title,
        body=body,
        status=PlatformDocument.Status.PENDING,
        contract=contract,
        enrollment=enrollment,
        milestone=milestone,
        created_by=created_by,
    )
    for user, role in parties:
        _ensure_signature(doc, user, role)
    return doc


@transaction.atomic
def create_mentoring_agreement(contract, created_by=None):
    body = (
        f"ДОГОВОР МЕНТОРСТВА №{contract.id}\n\n"
        f"Компания: {contract.company.display_name or contract.company.username}\n"
        f"Ментор: {contract.mentor.display_name or contract.mentor.username}\n"
        f"Запрос: {contract.request.title}\n"
        f"Сумма контракта: {contract.total_amount}\n"
        f"Комиссия платформы: {contract.platform_fee_rate}\n\n"
        "1. Компания резервирует бюджет в escrow MentorHire.\n"
        "2. Ментор проводит обучение по этапам (milestones).\n"
        "3. Выплата ментору — только после подтверждения этапа компанией.\n"
        "4. Ментор самостоятельно выбирает студентов в рамках headcount.\n"
        "5. Споры рассматриваются администратором платформы.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.MENTORING_AGREEMENT,
        title=f"Договор менторства #{contract.id}",
        body=body,
        contract=contract,
        created_by=created_by or contract.company,
        parties=[
            (contract.company, DocumentSignature.PartyRole.COMPANY),
            (contract.mentor, DocumentSignature.PartyRole.MENTOR),
        ],
    )


@transaction.atomic
def create_training_consent(enrollment, created_by=None):
    contract = enrollment.contract
    body = (
        f"СОГЛАСИЕ НА ОБУЧЕНИЕ №{enrollment.id}\n\n"
        f"Студент: {enrollment.student.display_name or enrollment.student.username}\n"
        f"Ментор: {enrollment.mentor.display_name or enrollment.mentor.username}\n"
        f"Компания / вакансия: {contract.company.display_name} — {contract.request.title}\n\n"
        "1. Студент соглашается проходить программу под вакансию компании.\n"
        "2. Ментор выдаёт задачи и даёт фидбек; компания видит прогресс.\n"
        "3. Финальное решение о найме принимает компания.\n"
        "4. Персональные данные используются только для обучения и найма на платформе.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.TRAINING_CONSENT,
        title=f"Согласие на обучение · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by or enrollment.mentor,
        parties=[
            (enrollment.student, DocumentSignature.PartyRole.STUDENT),
            (enrollment.mentor, DocumentSignature.PartyRole.MENTOR),
        ],
    )


@transaction.atomic
def create_milestone_act(milestone, created_by=None):
    contract = milestone.contract
    body = (
        f"АКТ ПРИЁМКИ ЭТАПА №{milestone.order} (контракт #{contract.id})\n\n"
        f"Этап: {milestone.title}\n"
        f"Сумма: {milestone.amount}\n"
        f"Критерии: {milestone.criteria or '—'}\n\n"
        "Ментор подтверждает выполнение этапа. Компания подтверждает приёмку,\n"
        "после чего escrow выполняет RELEASED (выплата ментору минус комиссия).\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.MILESTONE_ACT,
        title=f"Акт этапа «{milestone.title}»",
        body=body,
        contract=contract,
        milestone=milestone,
        created_by=created_by or contract.mentor,
        parties=[
            (contract.mentor, DocumentSignature.PartyRole.MENTOR),
            (contract.company, DocumentSignature.PartyRole.COMPANY),
        ],
    )


@transaction.atomic
def create_offer_letter(enrollment, created_by=None):
    contract = enrollment.contract
    body = (
        f"ОФФЕР / ПРИГЛАШЕНИЕ №{enrollment.id}\n\n"
        f"Компания: {contract.company.display_name}\n"
        f"Кандидат: {enrollment.student.display_name}\n"
        f"Вакансия: {contract.request.title}\n"
        f"Статус найма: {enrollment.hire_status}\n\n"
        "Компания предлагает кандидату позицию / стажировку по итогам обучения.\n"
        "Кандидат подписывает оффер или отклоняет его через документооборот платформы.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.OFFER_LETTER,
        title=f"Оффер · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by or contract.company,
        parties=[
            (contract.company, DocumentSignature.PartyRole.COMPANY),
            (enrollment.student, DocumentSignature.PartyRole.STUDENT),
        ],
    )


@transaction.atomic
def create_completion_cert(enrollment, created_by=None):
    contract = enrollment.contract
    body = (
        f"СЕРТИФИКАТ ЗАВЕРШЕНИЯ ОБУЧЕНИЯ\n\n"
        f"Студент {enrollment.student.display_name} успешно завершил программу\n"
        f"«{contract.request.title}» под менторством {enrollment.mentor.display_name}.\n"
        f"Дата: {timezone.now().date().isoformat()}\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.COMPLETION_CERT,
        title=f"Сертификат · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by,
        parties=[
            (enrollment.student, DocumentSignature.PartyRole.STUDENT),
            (enrollment.mentor, DocumentSignature.PartyRole.MENTOR),
            (contract.company, DocumentSignature.PartyRole.COMPANY),
        ],
    )


@transaction.atomic
def sign_document(document: PlatformDocument, user, *, accept=True, comment="") -> PlatformDocument:
    sig = document.signatures.select_for_update().filter(signer=user).first()
    if not sig:
        raise PermissionError("Вы не являетесь стороной этого документа")
    if sig.status != DocumentSignature.Status.PENDING:
        raise ValueError("Подпись уже проставлена")

    sig.status = DocumentSignature.Status.SIGNED if accept else DocumentSignature.Status.REJECTED
    sig.comment = comment
    sig.signed_at = timezone.now()
    sig.save()
    document.refresh_status()
    return document
