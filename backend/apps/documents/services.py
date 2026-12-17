"""Создание и проведение документов по сценариям платформы."""

from django.db import transaction
from django.utils import timezone

from django.db.models import Q

from apps.accounts.models import User
from apps.common.exceptions import ApiError
from apps.contracts.models import TrainingContract
from apps.documents.models import DocumentSignature, FAQItem, PlatformDocument


def _ensure_signature(document, user, party_role, sign_order):
    if not user:
        return
    signature, created = DocumentSignature.objects.get_or_create(
        document=document,
        signer=user,
        defaults={
            "party_role": party_role,
            "sign_order": sign_order,
            "status": DocumentSignature.Status.PENDING,
        },
    )
    if not created and (signature.party_role != party_role or signature.sign_order != sign_order):
        signature.party_role = party_role
        signature.sign_order = sign_order
        signature.save(update_fields=["party_role", "sign_order"])


def _sync_parties(document, parties):
    for user, role, sign_order in parties:
        _ensure_signature(document, user, role, sign_order)
    document.refresh_status()


def _create_doc(*, doc_type, title, body, contract=None, enrollment=None, milestone=None, created_by=None, parties):
    """parties: list of (user, party_role, sign_order)."""
    existing = PlatformDocument.objects.filter(
        doc_type=doc_type,
        contract=contract,
        enrollment=enrollment,
        milestone=milestone,
    ).exclude(status=PlatformDocument.Status.REJECTED).first()
    if existing:
        if existing.body != body:
            existing.body = body
            existing.save(update_fields=["body", "updated_at"])
        _sync_parties(existing, parties)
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
    _sync_parties(doc, parties)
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
        "5. Споры рассматриваются администратором платформы.\n\n"
        "Текст документа — заглушка. Подписи сторон проводятся в кабинете по очереди: компания, затем ментор.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.MENTORING_AGREEMENT,
        title=f"Договор менторства #{contract.id}",
        body=body,
        contract=contract,
        created_by=created_by or contract.company,
        parties=[
            (contract.company, DocumentSignature.PartyRole.COMPANY, 1),
            (contract.mentor, DocumentSignature.PartyRole.MENTOR, 2),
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
        "4. Персональные данные используются только для обучения и найма на платформе.\n\n"
        "Текст — заглушка. Очередь подписей: студент, затем ментор, затем компания.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.TRAINING_CONSENT,
        title=f"Согласие на обучение · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by or enrollment.student,
        parties=[
            (enrollment.student, DocumentSignature.PartyRole.STUDENT, 1),
            (enrollment.mentor, DocumentSignature.PartyRole.MENTOR, 2),
            (contract.company, DocumentSignature.PartyRole.COMPANY, 3),
        ],
    )


@transaction.atomic
def create_work_report(enrollment, created_by=None):
    contract = enrollment.contract
    student_name = enrollment.student.display_name or enrollment.student.username
    body = (
        f"ОТЧЁТ СТУДЕНТА №{enrollment.id}\n\n"
        f"Студент: {student_name}\n"
        f"Ментор: {enrollment.mentor.display_name or enrollment.mentor.username}\n"
        f"Компания: {contract.company.display_name or contract.company.username}\n"
        f"Программа: {contract.request.title}\n\n"
        "Здесь будет файл отчёта. Сейчас это заглушка: студент подтверждает сдачу, "
        "ментор принимает отчёт, компания фиксирует, что пакет дошёл.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.WORK_REPORT,
        title=f"Отчёт студента · {student_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by or enrollment.student,
        parties=[
            (enrollment.student, DocumentSignature.PartyRole.STUDENT, 1),
            (enrollment.mentor, DocumentSignature.PartyRole.MENTOR, 2),
            (contract.company, DocumentSignature.PartyRole.COMPANY, 3),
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
        "после чего резерв можно выплатить ментору.\n\n"
        "Текст — заглушка. Очередь: ментор, затем компания.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.MILESTONE_ACT,
        title=f"Акт этапа «{milestone.title}»",
        body=body,
        contract=contract,
        milestone=milestone,
        created_by=created_by or contract.mentor,
        parties=[
            (contract.mentor, DocumentSignature.PartyRole.MENTOR, 1),
            (contract.company, DocumentSignature.PartyRole.COMPANY, 2),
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
        "Кандидат подписывает оффер или отклоняет его через документооборот платформы.\n\n"
        "Текст — заглушка. Очередь: компания, затем студент.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.OFFER_LETTER,
        title=f"Оффер · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by or contract.company,
        parties=[
            (contract.company, DocumentSignature.PartyRole.COMPANY, 1),
            (enrollment.student, DocumentSignature.PartyRole.STUDENT, 2),
        ],
    )


@transaction.atomic
def create_completion_cert(enrollment, created_by=None):
    contract = enrollment.contract
    body = (
        f"СЕРТИФИКАТ ЗАВЕРШЕНИЯ ОБУЧЕНИЯ\n\n"
        f"Студент {enrollment.student.display_name} успешно завершил программу\n"
        f"«{contract.request.title}» под менторством {enrollment.mentor.display_name}.\n"
        f"Дата: {timezone.now().date().isoformat()}\n\n"
        "Текст — заглушка. Очередь подписей: студент, ментор, компания.\n"
    )
    return _create_doc(
        doc_type=PlatformDocument.DocType.COMPLETION_CERT,
        title=f"Сертификат · {enrollment.student.display_name}",
        body=body,
        contract=contract,
        enrollment=enrollment,
        created_by=created_by,
        parties=[
            (enrollment.student, DocumentSignature.PartyRole.STUDENT, 1),
            (enrollment.mentor, DocumentSignature.PartyRole.MENTOR, 2),
            (contract.company, DocumentSignature.PartyRole.COMPANY, 3),
        ],
    )


@transaction.atomic
def sign_document(document: PlatformDocument, user, *, accept=True, comment="") -> PlatformDocument:
    sig = document.signatures.select_for_update().filter(signer=user).select_related("signer").first()
    if not sig:
        raise ApiError("Вы не являетесь стороной этого документа", status=403)
    if sig.status != DocumentSignature.Status.PENDING:
        raise ApiError("Подпись уже проставлена")
    earlier = (
        document.signatures.filter(sign_order__lt=sig.sign_order)
        .exclude(status=DocumentSignature.Status.SIGNED)
        .select_related("signer")
        .order_by("sign_order")
        .first()
    )
    if earlier:
        name = earlier.signer.display_name or earlier.signer.username
        raise ApiError(f"Сначала подписывает {earlier.get_party_role_display()}: {name}")

    sig.status = DocumentSignature.Status.SIGNED if accept else DocumentSignature.Status.REJECTED
    sig.comment = comment
    sig.signed_at = timezone.now()
    sig.save()
    document.refresh_status()
    return document


def _prefetch():
    return PlatformDocument.objects.select_related(
        "contract", "enrollment", "enrollment__contract"
    ).prefetch_related("signatures", "signatures__signer")


def documents_for(user, params):
    qs = _prefetch()
    if user.role != User.Role.ADMIN and not user.is_staff:
        qs = qs.filter(
            Q(signatures__signer=user)
            | Q(contract__company=user)
            | Q(contract__mentor=user)
            | Q(enrollment__student=user)
        ).distinct()
    doc_type = params.get("type")
    doc_status = params.get("status")
    if doc_type:
        qs = qs.filter(doc_type=doc_type)
    if doc_status:
        qs = qs.filter(status=doc_status)
    if params.get("pending_me") == "1":
        ready = []
        mine = qs.filter(signatures__signer=user, signatures__status="pending").distinct()
        for document in mine:
            signature = next(item for item in document.signatures.all() if item.signer_id == user.id)
            if _can_sign_now(document, signature):
                ready.append(document.id)
        qs = qs.filter(id__in=ready)
    return qs[:100]


def _document_contract(document):
    if document.contract_id:
        return document.contract
    if document.enrollment_id:
        return document.enrollment.contract
    return None


def _sign_wait_reason(document, signature):
    if signature.status != DocumentSignature.Status.PENDING:
        return ""
    contract = _document_contract(document)
    if contract is not None and contract.status == TrainingContract.Status.CANCELLED:
        return "Контракт отменён, подпись больше не требуется."
    earlier = next(
        (
            item
            for item in document.signatures.all()
            if item.sign_order < signature.sign_order and item.status != DocumentSignature.Status.SIGNED
        ),
        None,
    )
    if earlier:
        return "Сейчас очередь предыдущей стороны. Ваша подпись откроется после неё."
    return ""


def _can_sign_now(document, signature):
    return signature.status == DocumentSignature.Status.PENDING and not _sign_wait_reason(document, signature)


def _can_view(user, doc):
    if user.role == User.Role.ADMIN or user.is_staff:
        return True
    if doc.signatures.filter(signer=user).exists():
        return True
    if doc.contract_id and user.id in (doc.contract.company_id, doc.contract.mentor_id):
        return True
    if doc.enrollment_id and doc.enrollment.student_id == user.id:
        return True
    return False


def get_document(user, pk):
    doc = _prefetch().filter(pk=pk).first()
    if doc is None:
        raise ApiError("Документ не найден", status=404)
    if not _can_view(user, doc):
        raise ApiError("Чужой документ не читается", status=403)
    return doc


def faq_for(audience):
    qs = FAQItem.objects.filter(is_published=True)
    if audience and audience != "all":
        qs = qs.filter(Q(audience=audience) | Q(audience=FAQItem.Audience.ALL))
    return qs


def create_faq(data):
    question = (data.get("question") or "").strip()
    answer = (data.get("answer") or "").strip()
    if not question or not answer:
        raise ApiError("Пустые question или answer не сохраняются")
    return FAQItem.objects.create(
        audience=data.get("audience") or FAQItem.Audience.ALL,
        category=data.get("category") or "",
        question=question,
        answer=answer,
        order=data.get("order") or 0,
        is_published=data.get("is_published", True),
    )


def update_faq(pk, data):
    item = FAQItem.objects.filter(pk=pk).first()
    if item is None:
        raise ApiError("Вопрос не найден", status=404)
    if "question" in data and not str(data["question"]).strip():
        raise ApiError("Пустой question не сохраняется")
    if "answer" in data and not str(data["answer"]).strip():
        raise ApiError("Пустой answer не сохраняется")
    for field in ("audience", "category", "question", "answer", "order", "is_published"):
        if field in data:
            setattr(item, field, data[field])
    item.save()
    return item


def delete_faq(pk):
    item = FAQItem.objects.filter(pk=pk).first()
    if item is None:
        raise ApiError("Вопрос не найден", status=404)
    item.delete()
