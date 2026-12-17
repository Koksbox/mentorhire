from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.common.exceptions import ApiError
from apps.payments.services import fund_escrow, get_or_create_escrow, refund_held

from .models import (
    ContractMilestone,
    Enrollment,
    CancelRequest,
    CompanyLead,
    CurriculumItem,
    StudentApplication,
    TrainingContract,
    TrainingRequest,
)


class ContractError(ApiError):
    pass


LIST_CAP = 100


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
    from apps.documents.services import create_training_consent, create_work_report

    create_training_consent(enrollment, created_by=mentor)
    create_work_report(enrollment, created_by=enrollment.student)
    return enrollment


def _drop_active_enrollments(contract):
    contract.enrollments.filter(status=Enrollment.Status.ACTIVE).update(
        status=Enrollment.Status.DROPPED
    )


def _cap(qs):
    return qs[:LIST_CAP]


def _status(qs, status, allowed):
    if not status:
        return qs
    if status not in allowed:
        raise ContractError("Неизвестный status")
    return qs.filter(status=status)


def requests_for(user, status=None):
    qs = TrainingRequest.objects.order_by("-created_at")
    if user.role == User.Role.COMPANY:
        qs = qs.filter(company=user)
    elif user.role == User.Role.MENTOR:
        qs = qs.filter(status=TrainingRequest.Status.OPEN)
    elif user.role == User.Role.ADMIN or user.is_staff:
        pass
    else:
        return qs.none()
    return _cap(
        _status(qs, status, {"open", "matched", "closed", "cancelled"})
    )


def company_request(user, pk):
    training_request = TrainingRequest.objects.filter(pk=pk).first()
    if training_request is None or (
        training_request.company_id != user.id and not user.is_staff
    ):
        raise ContractError("Запрос не найден", status=404)
    return training_request


def get_request_for_actor(user, pk):
    obj = TrainingRequest.objects.filter(pk=pk).first()
    if obj is None:
        raise ContractError("Запрос не найден", status=404)
    if user.role == User.Role.ADMIN or user.is_staff:
        return obj
    if user.role == User.Role.COMPANY and obj.company_id == user.id:
        return obj
    if user.role == User.Role.MENTOR and obj.status == TrainingRequest.Status.OPEN:
        return obj
    raise ContractError("Запрос не найден", status=404)


def save_request(company, validated, instance=None):
    from apps.skills.models import ProfileSkill, Skill

    skill_ids = validated.pop("skill_ids", [] if instance is None else None)
    skill_levels = validated.pop("skill_levels", {})
    if instance is None:
        validated.pop("status", None)
        instance = TrainingRequest.objects.create(company=company, **validated)
        skill_ids = skill_ids or []
    else:
        if "status" in validated and validated["status"] != instance.status:
            if validated["status"] not in ("closed", "cancelled"):
                raise ContractError("Закрыть запрос можно только статусом closed или cancelled")
        for attr, value in validated.items():
            setattr(instance, attr, value)
        instance.save()
    if skill_ids is None:
        return instance
    if instance.required_skills.exists() and validated is not None and skill_ids is not None:
        instance.required_skills.all().delete()
    for sid in skill_ids:
        level = int(skill_levels.get(str(sid), skill_levels.get(sid, 3)))
        if level < 1 or level > 5:
            raise ContractError("Уровень навыка от 1 до 5")
        if Skill.objects.filter(pk=sid).exists():
            ProfileSkill.objects.create(
                training_request=instance,
                skill_id=sid,
                level=level,
                owner_type=ProfileSkill.OwnerType.REQUEST,
            )
    return instance


def contracts_for(user, status=None):
    qs = TrainingContract.objects.select_related(
        "request", "company", "mentor"
    ).prefetch_related("milestones", "escrow", "cancel_requests", "cancel_requests__requested_by")
    if user.role == User.Role.COMPANY:
        qs = qs.filter(company=user)
    elif user.role == User.Role.MENTOR:
        qs = qs.filter(mentor=user)
    elif user.role == User.Role.STUDENT:
        qs = (
            qs.filter(status=TrainingContract.Status.ACTIVE)
            | qs.filter(enrollments__student=user)
        ).distinct()
    elif user.role == User.Role.ADMIN or user.is_staff:
        pass
    else:
        return qs.none()
    return _cap(_status(qs, status, {"active", "completed", "cancelled"}))


def get_contract(user, pk):
    contract = (
        TrainingContract.objects.select_related("request", "company", "mentor", "escrow")
        .prefetch_related("milestones", "cancel_requests", "cancel_requests__requested_by")
        .filter(pk=pk)
        .first()
    )
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if user.role == User.Role.ADMIN or user.is_staff:
        return contract
    if user.role == User.Role.COMPANY and contract.company_id == user.id:
        return contract
    if user.role == User.Role.MENTOR and contract.mentor_id == user.id:
        return contract
    if user.role == User.Role.STUDENT:
        enrolled = contract.enrollments.filter(student=user).exists()
        if contract.status == TrainingContract.Status.ACTIVE or enrolled:
            return contract
    raise ContractError("Контракт не найден", status=404)


def mentor_contract(user, pk):
    contract = TrainingContract.objects.filter(pk=pk).first()
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if contract.mentor_id != user.id and not user.is_staff:
        raise ContractError("Это не ваш контракт", status=403)
    return contract


def milestones_for(user, contract_id):
    get_contract(user, contract_id)
    return ContractMilestone.objects.filter(contract_id=contract_id).order_by("order")


def get_milestone(pk):
    milestone = ContractMilestone.objects.select_related("contract").filter(pk=pk).first()
    if milestone is None:
        raise ContractError("Этап не найден", status=404)
    return milestone


@transaction.atomic
def cancel_contract(user, pk):
    contract = TrainingContract.objects.select_for_update().filter(pk=pk).first()
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ContractError("Контракт отменяет администратор", status=403)
    if contract.status == TrainingContract.Status.CANCELLED:
        raise ContractError("Контракт уже отменён")
    contract.status = TrainingContract.Status.CANCELLED
    contract.save(update_fields=["status"])
    _drop_active_enrollments(contract)
    from apps.payments.models import EscrowAccount

    escrow = EscrowAccount.objects.filter(contract=contract).first()
    already_refunded = contract.escrow_transactions.filter(tx_type="refund").exists()
    if escrow and escrow.held_amount > 0 and not already_refunded:
        refund_held(contract, user, event_id=f"cancel-{contract.pk}")
    return contract


def _pending_cancel(contract):
    return contract.cancel_requests.filter(status=CancelRequest.Status.PENDING).first()


@transaction.atomic
def request_contract_cancel(user, pk, reason):
    reason = (reason or "").strip()
    if len(reason) < 10:
        raise ContractError("Опишите причину отмены")
    contract = TrainingContract.objects.select_for_update().filter(pk=pk).first()
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if user.id not in (contract.company_id, contract.mentor_id):
        raise ContractError("Заявку подаёт компания или ментор этого контракта", status=403)
    if contract.status == TrainingContract.Status.CANCELLED:
        raise ContractError("Контракт уже отменён")
    if contract.status == TrainingContract.Status.COMPLETED:
        raise ContractError("Завершённый контракт не отменяют")
    if _pending_cancel(contract):
        raise ContractError("Заявка на отмену уже отправлена")
    return CancelRequest.objects.create(contract=contract, requested_by=user, reason=reason)


def cancel_requests_for(user, status=None):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ContractError("Заявки на отмену видит администратор", status=403)
    qs = CancelRequest.objects.select_related(
        "contract", "contract__request", "contract__company", "contract__mentor", "requested_by"
    ).order_by("-id")
    allowed = {"pending", "approved", "rejected"}
    if status:
        if status not in allowed:
            raise ContractError("Неизвестный status")
        qs = qs.filter(status=status)
    return qs[:LIST_CAP]


@transaction.atomic
def decide_cancel_request(user, pk, action, note=""):
    if user.role != User.Role.ADMIN and not user.is_staff:
        raise ContractError("Решение принимает администратор", status=403)
    item = (
        CancelRequest.objects.select_for_update()
        .select_related("contract")
        .filter(pk=pk)
        .first()
    )
    if item is None:
        raise ContractError("Заявка не найдена", status=404)
    if item.status != CancelRequest.Status.PENDING:
        raise ContractError("Заявка уже рассмотрена")
    if action == "approve":
        close_paying_completed(user, item.contract)
        item.status = CancelRequest.Status.APPROVED
    elif action == "reject":
        item.status = CancelRequest.Status.REJECTED
    else:
        raise ContractError("action должен быть approve или reject")
    item.decision_note = (note or "").strip()
    item.decided_by = user
    item.decided_at = timezone.now()
    item.save()
    return item


def applications_for_contract(user, pk):
    contract = mentor_contract(user, pk)
    return _cap(
        StudentApplication.objects.filter(contract=contract).select_related(
            "student", "contract__request", "contract__company", "contract__mentor"
        )
    )


def my_applications(user, status=None):
    if user.role != User.Role.STUDENT and not user.is_staff:
        raise ContractError("Заявки доступны студенту", status=403)
    qs = StudentApplication.objects.filter(student=user).select_related(
        "student", "contract__request", "contract__company", "contract__mentor"
    ).order_by("-applied_at")
    return _cap(_status(qs, status, {"applied", "selected", "rejected", "withdrawn"}))


def _enrollment_qs(user):
    qs = Enrollment.objects.select_related(
        "student", "mentor", "contract", "contract__company", "contract__request"
    ).prefetch_related("tasks", "tasks__feedback", "tasks__files", "contract__milestones")
    if user.role == User.Role.MENTOR:
        return qs.filter(mentor=user)
    if user.role == User.Role.STUDENT:
        return qs.filter(student=user)
    if user.role == User.Role.COMPANY:
        return qs.filter(contract__company=user)
    if user.role == User.Role.ADMIN or user.is_staff:
        return qs
    return qs.none()


def enrollments_for(user, status=None):
    return _cap(_status(_enrollment_qs(user), status, {"active", "completed", "dropped"}))


def get_enrollment(user, pk):
    enrollment = _enrollment_qs(user).filter(pk=pk).first()
    if enrollment is None:
        raise ContractError("Обучение не найдено", status=404)
    return enrollment


def find_mentor(mentor_id):
    mentor = User.objects.filter(pk=mentor_id, role=User.Role.MENTOR).first()
    if mentor is None:
        raise ContractError("Ментор не найден", status=404)
    return mentor


def find_student(student_id):
    student = User.objects.filter(pk=student_id, role=User.Role.STUDENT).first()
    if student is None:
        raise ContractError("Студент не найден", status=404)
    return student


def create_task(mentor, enrollment_id, validated):
    from .models import Task, TaskFeedback

    enrollment = Enrollment.objects.filter(pk=enrollment_id, mentor=mentor).first()
    if enrollment is None:
        raise ContractError("Обучение не найдено", status=404)
    title = (validated.get("title") or "").strip()
    if not title:
        raise ContractError("Пустой title не сохраняется")
    task = Task.objects.create(
        enrollment=enrollment,
        title=title,
        description=validated.get("description") or "",
        due_date=validated.get("due_date"),
    )
    TaskFeedback.objects.create(task=task)
    return task


@transaction.atomic
def update_task(user, pk, data):
    from .models import Task, TaskFeedback

    task = Task.objects.select_for_update().select_related("enrollment").filter(pk=pk).first()
    if task is None:
        raise ContractError("Задача не найдена", status=404)
    is_mentor = user.id == task.enrollment.mentor_id or user.is_staff
    is_student = user.id == task.enrollment.student_id
    if not (is_mentor or is_student):
        raise ContractError("Чужая задача не меняется", status=403)

    known = {item.value for item in Task.Status}
    if "status" in data and data["status"] not in known:
        raise ContractError("Неизвестный status")

    feedback, _ = TaskFeedback.objects.get_or_create(task=task)
    decision = data.get("review_decision")

    if is_student and not is_mentor:
        if data.get("status") == Task.Status.DONE or decision in ("done", "revision"):
            raise ContractError("Студент не ставит задаче done или revision", status=403)
        if "student_submission" in data or data.get("status") == Task.Status.SUBMITTED:
            text = (data.get("student_submission") or feedback.student_submission or "").strip()
            if not text and not task.files.exists():
                raise ContractError("Нужен текст или файл")
            if task.status not in (
                Task.Status.TODO,
                Task.Status.IN_PROGRESS,
                Task.Status.REVISION,
            ):
                raise ContractError("Сдать можно из todo, in_progress или revision")
            feedback.student_submission = text
            feedback.save(update_fields=["student_submission"])
            task.status = Task.Status.SUBMITTED
            task.save(update_fields=["status"])
        elif "status" in data:
            if data["status"] not in (
                Task.Status.TODO,
                Task.Status.IN_PROGRESS,
                Task.Status.REVISION,
                Task.Status.SUBMITTED,
            ):
                raise ContractError("Студент не ставит этот status")
            task.status = data["status"]
            task.save(update_fields=["status"])
        return task

    if "title" in data:
        title = (data.get("title") or "").strip()
        if not title:
            raise ContractError("Пустой title не сохраняется")
        task.title = title
    if "description" in data:
        task.description = data.get("description") or ""
    if "status" in data and decision is None and "student_submission" not in data:
        task.status = data["status"]
    task.save()

    if "mentor_comment" in data or decision:
        comment = (data.get("mentor_comment") or "").strip()
        if decision == "revision" and not comment:
            raise ContractError("Для revision нужен комментарий ментора")
        if decision == "done" and task.status == Task.Status.DONE:
            pass
        feedback.mentor_comment = comment or feedback.mentor_comment
        feedback.reviewed_at = timezone.now()
        feedback.save()
        if decision == "done":
            task.status = Task.Status.DONE
            task.save(update_fields=["status"])
        elif decision == "revision":
            task.status = Task.Status.REVISION
            task.save(update_fields=["status"])
    return task


TASK_FILE_EXT = {
    ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif",
    ".txt", ".md", ".zip", ".doc", ".docx", ".py", ".csv",
}
TASK_FILE_MAX = 8 * 1024 * 1024
TASK_FILE_LIMIT = 5


def save_task_file(user, task_id, uploaded):
    from .models import Task, TaskFile

    task = Task.objects.select_related("enrollment").filter(pk=task_id).first()
    if task is None or task.enrollment.student_id != user.id:
        raise ContractError("Задача не найдена", status=404)
    if task.status not in (
        Task.Status.TODO,
        Task.Status.IN_PROGRESS,
        Task.Status.REVISION,
    ):
        raise ContractError("Файл можно приложить, пока задача не сдана")
    if uploaded is None:
        raise ContractError("Файл не выбран")
    if uploaded.size <= 0:
        raise ContractError("Пустой файл не сохраняется")
    if uploaded.size > TASK_FILE_MAX:
        raise ContractError("Файл больше 8 МБ")
    ext = Path(uploaded.name or "").suffix.lower()
    if ext not in TASK_FILE_EXT:
        raise ContractError("Такой тип файла не принимается")
    if task.files.count() >= TASK_FILE_LIMIT:
        raise ContractError("К задаче можно приложить не больше 5 файлов")
    name = Path(uploaded.name).name.replace("\x00", "").replace('"', "").replace("\r", "").replace("\n", "")[:180]
    if not name:
        raise ContractError("У файла нет имени")
    return TaskFile.objects.create(
        task=task,
        uploaded_by=user,
        file=uploaded,
        original_name=name,
        size=uploaded.size,
    )


def get_task_file(user, task_id, file_id):
    from .models import TaskFile

    record = (
        TaskFile.objects.select_related("task__enrollment")
        .filter(pk=file_id, task_id=task_id)
        .first()
    )
    if record is None:
        raise ContractError("Файл не найден", status=404)
    enrollment = record.task.enrollment
    if user.id not in (enrollment.student_id, enrollment.mentor_id) and not user.is_staff:
        raise ContractError("Файл не найден", status=404)
    return record


def delete_task(user, pk):
    from .models import Task

    task = Task.objects.select_related("enrollment").filter(pk=pk).first()
    if task is None:
        raise ContractError("Задача не найдена", status=404)
    if user.id != task.enrollment.mentor_id and not user.is_staff:
        raise ContractError("Удаляет задачу ментор обучения", status=403)
    if task.status != Task.Status.TODO:
        raise ContractError("Удалить можно только задачу в status = todo")
    task.delete()


@transaction.atomic
def hire_action(user, pk, action, note=""):
    enrollment = Enrollment.objects.select_related("contract").filter(pk=pk).first()
    if enrollment is None:
        raise ContractError("Обучение не найдено", status=404)
    note = note or ""
    if action == "mark_ready":
        if user.id != enrollment.mentor_id and not user.is_staff:
            raise ContractError("Only mentor can mark ready", status=403)
        enrollment.hire_status = Enrollment.HireStatus.READY
        enrollment.progress_note = note or "Ментор подтвердил готовность к приёмке"
        enrollment.save(update_fields=["hire_status", "progress_note"])
        return enrollment
    if user.id != enrollment.contract.company_id and not user.is_staff:
        raise ContractError("Only company can decide hire", status=403)
    mapping = {
        "interview": Enrollment.HireStatus.INTERVIEW,
        "offer": Enrollment.HireStatus.OFFERED,
        "hire": Enrollment.HireStatus.HIRED,
        "reject": Enrollment.HireStatus.REJECTED,
    }
    if action not in mapping:
        raise ContractError("action: mark_ready|interview|offer|hire|reject")
    enrollment.hire_status = mapping[action]
    if note:
        enrollment.company_note = note
    if action == "hire":
        enrollment.status = Enrollment.Status.COMPLETED
    enrollment.save()
    if action == "offer":
        from apps.documents.services import create_offer_letter

        create_offer_letter(enrollment, created_by=user)
    if action == "hire":
        from apps.documents.services import create_completion_cert, create_offer_letter

        create_offer_letter(enrollment, created_by=user)
        create_completion_cert(enrollment, created_by=user)
    return enrollment


def _can_edit_curriculum(user, training_request):
    if training_request.company_id == user.id or user.is_staff or user.role == User.Role.ADMIN:
        return True
    if user.role != User.Role.MENTOR:
        return False
    return TrainingContract.objects.filter(
        request=training_request,
        mentor=user,
    ).exclude(status=TrainingContract.Status.CANCELLED).exists()


def curriculum_for(user, request_id):
    training_request = TrainingRequest.objects.filter(pk=request_id).first()
    if training_request is None or not _can_edit_curriculum(user, training_request):
        if user.role == User.Role.STUDENT:
            enrolled = Enrollment.objects.filter(
                student=user,
                contract__request_id=request_id,
            ).exists()
            if not enrolled:
                raise ContractError("Программа не найдена", status=404)
        elif training_request is None or not _can_edit_curriculum(user, training_request):
            raise ContractError("Программа не найдена", status=404)
    return CurriculumItem.objects.filter(request_id=request_id).select_related("created_by")


def add_curriculum(user, request_id, title, control_title, control_text):
    title = (title or "").strip()
    control_title = (control_title or "").strip()
    control_text = (control_text or "").strip()
    if not title or not control_title or len(control_text) < 5:
        raise ContractError("Нужны навык, название контрольной и её условие")
    training_request = TrainingRequest.objects.filter(pk=request_id).first()
    if training_request is None or not _can_edit_curriculum(user, training_request):
        raise ContractError("Программу задаёт компания или ментор контракта", status=403)
    return CurriculumItem.objects.create(
        request=training_request,
        title=title,
        control_title=control_title,
        control_text=control_text,
        created_by=user,
    )


@transaction.atomic
def close_paying_completed(actor, contract):
    from apps.payments.models import EscrowAccount
    from apps.payments.services import EscrowError, approve_and_release_milestone

    contract = TrainingContract.objects.select_for_update().filter(pk=contract.pk).first()
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if actor.role != User.Role.ADMIN and not actor.is_staff and actor.id != contract.company_id:
        raise ContractError("Прошедшие этапы оплачивает компания", status=403)
    if contract.status == TrainingContract.Status.CANCELLED:
        raise ContractError("Контракт уже отменён")
    if contract.status == TrainingContract.Status.COMPLETED:
        raise ContractError("Контракт уже завершён")
    escrow = EscrowAccount.objects.filter(contract=contract).first()
    if escrow and escrow.status == EscrowAccount.Status.FROZEN:
        raise ContractError("Средства заморожены спором. Сначала закройте спор.")
    for milestone in contract.milestones.filter(status=ContractMilestone.Status.SUBMITTED):
        try:
            approve_and_release_milestone(
                milestone,
                actor,
                event_id=f"cancel-pay-{contract.pk}-m{milestone.pk}",
            )
        except EscrowError as exc:
            raise ContractError(str(exc)) from exc
    contract.refresh_from_db()
    if contract.status == TrainingContract.Status.COMPLETED:
        return contract
    escrow = EscrowAccount.objects.filter(contract=contract).first()
    if escrow and escrow.held_amount > 0:
        refund_held(contract, actor, event_id=f"cancel-rest-{contract.pk}")
    contract.status = TrainingContract.Status.CANCELLED
    contract.save(update_fields=["status"])
    _drop_active_enrollments(contract)
    return contract


@transaction.atomic
def settle_cancel(user, pk, choice, reason):
    reason = (reason or "").strip()
    if len(reason) < 10:
        raise ContractError("Опишите причину отмены")
    contract = TrainingContract.objects.select_for_update().filter(pk=pk).first()
    if contract is None:
        raise ContractError("Контракт не найден", status=404)
    if user.id != contract.company_id and not user.is_staff:
        raise ContractError("Платит или оспаривает компания", status=403)
    pending = _pending_cancel(contract)
    if choice == "pay":
        close_paying_completed(user, contract)
        if pending:
            pending.status = CancelRequest.Status.APPROVED
            pending.decision_note = "Компания оплатила пройденные этапы"
            pending.decided_by = user
            pending.decided_at = timezone.now()
            pending.save()
        return {"choice": "pay", "contract_id": contract.pk}
    if choice == "dispute":
        from apps.disputes.services import open_dispute

        dispute = open_dispute(user, contract.pk, None, reason)
        if pending:
            pending.status = CancelRequest.Status.REJECTED
            pending.decision_note = "Компания открыла спор вместо отмены"
            pending.decided_by = user
            pending.decided_at = timezone.now()
            pending.save()
        return {"choice": "dispute", "dispute_id": dispute.pk}
    raise ContractError("choice должен быть pay или dispute")


def company_catalog():
    from apps.accounts.models import CompanyProfile

    profiles = CompanyProfile.objects.select_related("user").filter(user__is_active=True).order_by("company_name")
    rows = []
    for profile in profiles:
        open_count = TrainingRequest.objects.filter(
            company=profile.user,
            status=TrainingRequest.Status.OPEN,
        ).count()
        rows.append(
            {
                "id": profile.user_id,
                "company_name": profile.company_name,
                "city": profile.city,
                "description": profile.description,
                "industry_label": profile.get_industry_display(),
                "open_requests": open_count,
            }
        )
    return rows


def company_public(company_id):
    from apps.accounts.models import CompanyProfile, Review

    profile = CompanyProfile.objects.select_related("user").filter(user_id=company_id, user__is_active=True).first()
    if profile is None:
        raise ContractError("Компания не найдена", status=404)
    requests = TrainingRequest.objects.filter(
        company=profile.user,
        status=TrainingRequest.Status.OPEN,
    ).order_by("-created_at")
    mentors = []
    seen = {}
    contracts = (
        TrainingContract.objects.filter(company=profile.user)
        .exclude(status=TrainingContract.Status.CANCELLED)
        .select_related("mentor", "mentor__mentor_profile")
    )
    for contract in contracts:
        bucket = seen.setdefault(
            contract.mentor_id,
            {
                "id": contract.mentor_id,
                "name": contract.mentor.display_name or contract.mentor.username,
                "rating": str(getattr(getattr(contract.mentor, "mentor_profile", None), "rating", "")),
                "contracts": 0,
            },
        )
        bucket["contracts"] += 1
    mentors = sorted(seen.values(), key=lambda item: item["contracts"], reverse=True)
    reviews = Review.objects.filter(target=profile.user).select_related("author")
    return {
        "id": profile.user_id,
        "company_name": profile.company_name,
        "description": profile.description,
        "what_we_do": profile.what_we_do,
        "city": profile.city,
        "website": profile.website,
        "industry_label": profile.get_industry_display(),
        "roles_to_train": profile.roles_to_train,
        "skills_looking_for": profile.skills_looking_for,
        "training_goals": profile.training_goals,
        "requests": [
            {
                "id": item.id,
                "title": item.title,
                "role_to_train": item.role_to_train,
                "budget": str(item.budget),
                "headcount": item.headcount,
            }
            for item in requests
        ],
        "mentors": mentors,
        "reviews": [
            {
                "id": review.id,
                "author_name": review.author.display_name or review.author.username,
                "rating": review.rating,
                "text": review.text,
                "created_at": review.created_at,
            }
            for review in reviews
        ],
    }


def create_company_lead(user, company_id, kind, request_id, cover_letter):
    if user.role != User.Role.STUDENT:
        raise ContractError("Заявку в компанию подаёт студент", status=403)
    if kind not in (CompanyLead.Kind.DIRECT, CompanyLead.Kind.MENTOR_REQUEST):
        raise ContractError("kind: direct или mentor_request")
    cover_letter = (cover_letter or "").strip()
    if len(cover_letter) < 10:
        raise ContractError("Напишите, почему вам подходит эта компания")
    from apps.accounts.models import CompanyProfile

    profile = CompanyProfile.objects.filter(user_id=company_id, user__is_active=True).first()
    if profile is None:
        raise ContractError("Компания не найдена", status=404)
    training_request = None
    if request_id:
        training_request = TrainingRequest.objects.filter(
            pk=request_id,
            company_id=company_id,
            status=TrainingRequest.Status.OPEN,
        ).first()
        if training_request is None:
            raise ContractError("Открытая вакансия не найдена", status=404)
    if kind == CompanyLead.Kind.MENTOR_REQUEST and training_request is None:
        raise ContractError("Для подбора ментора выберите открытую вакансию")
    exists = CompanyLead.objects.filter(
        student=user,
        company_id=company_id,
        training_request=training_request,
        kind=kind,
    ).exists()
    if exists:
        raise ContractError("Такая заявка уже отправлена")
    return CompanyLead.objects.create(
        company_id=company_id,
        student=user,
        training_request=training_request,
        kind=kind,
        cover_letter=cover_letter,
    )


def leads_for_company(user):
    if user.role != User.Role.COMPANY and not user.is_staff:
        raise ContractError("Обращения видит компания", status=403)
    return CompanyLead.objects.filter(company=user).select_related(
        "student", "training_request"
    ).order_by("-id")[:LIST_CAP]

