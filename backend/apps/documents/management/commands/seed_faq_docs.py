"""Seed FAQ + backfill documents for existing demo contracts/enrollments."""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.contracts.models import Enrollment, TrainingContract
from apps.documents.models import FAQItem
from apps.documents.services import (
    create_mentoring_agreement,
    create_training_consent,
)


FAQ_SEED = [
    # ALL
    ("all", "Платформа", "Что такое MentorHire?",
     "MentorHire — платформа контрактного обучения под вакансию: компания резервирует бюджет, "
     "ментор выбирает студентов и ведёт этапы, оплата идёт через escrow только после подтверждения результата."),
    ("all", "Платформа", "Чем отличаетесь от курсов и job-бордов?",
     "Курсы продают доступ к контенту, job-борды — доступ к кандидатам. Мы связываем компанию, ментора и студента "
     "договором с оплатой по этапам и прозрачным матчингом."),
    ("all", "Документы", "Какие документы есть в системе?",
     "Договор менторства (компания↔ментор), согласие на обучение (студент↔ментор), акт приёмки этапа, "
     "оффер и сертификат завершения. Документы подписываются сторонами в кабинете «Документы»."),
    ("all", "Документы", "Как подписать документ?",
     "Откройте раздел «Документы», выберите документ со статусом «ожидает подписей» и нажмите «Подписать» "
     "или «Отклонить». Когда все стороны подписали — статус становится «подписан»."),
    ("all", "Оплата", "Когда ментор получает деньги?",
     "После того как ментор сдаёт этап, а компания подтверждает его. Escrow атомарно переводит сумму ментору "
     "за вычетом комиссии платформы (по умолчанию 15%)."),
    ("all", "Безопасность", "Что если возник спор?",
     "Сторона может открыть спор по этапу. Escrow замораживается, администратор решает: release ментору или refund компании."),
    # COMPANY
    ("company", "Компания", "Как создать запрос на обучение?",
     "В профиле заполните сферу, навыки и целевой уровень. Затем в «Запросы» создайте запрос с ролью, уровнями и стеком "
     "и нажмите «Подобрать ментора»."),
    ("company", "Компания", "Могу ли я сам назначать студентов?",
     "Нет — это ключевое отличие: ментор сам выбирает студентов. Компания видит прогресс и принимает решение о найме."),
    ("company", "Компания", "Что подтверждает акт этапа?",
     "Акт фиксирует, что критерии этапа выполнены. Подпись компании запускает выплату из escrow."),
    # MENTOR
    ("mentor", "Ментор", "Как я получаю студентов?",
     "После контракта с компанией откройте «Студенты»: там заявки и рекомендованный пул по сфере/уровню/стеку. "
     "Выбор делает ментор."),
    ("mentor", "Ментор", "Зачем договор менторства?",
     "Он фиксирует бюджет, этапы и правила escrow между вами и компанией. Без подписей сторон документооборот "
     "показывает незакрытые обязательства."),
    ("mentor", "Ментор", "Когда создавать акт этапа?",
     "Автоматически при сдаче этапа («Сдать этап»). Затем компания подписывает акт и подтверждает выплату."),
    # STUDENT
    ("student", "Студент", "Как попасть в обучение?",
     "Заполните профиль (сфера, уровень, навыки), подайте заявку на вакансию или дождитесь выбора ментором из пула."),
    ("student", "Студент", "Что такое согласие на обучение?",
     "Документ между вами и ментором: программа под вакансию компании, задачи, фидбек и видимость прогресса для HR."),
    ("student", "Студент", "Как появляется оффер?",
     "Когда компания выдаёт оффер в разделе «Кандидаты», в документообороте создаётся письмо-оффер для вашей подписи."),
    # ADMIN
    ("admin", "Админ", "Где смотреть GMV и комиссию?",
     "В обзоре администратора и в Ledger: все escrow-транзакции с event_id для аудита и защиты от двойных выплат."),
]


class Command(BaseCommand):
    help = "Seed FAQ items and backfill workflow documents for demo data"

    @transaction.atomic
    def handle(self, *args, **options):
        created = 0
        for i, (audience, category, q, a) in enumerate(FAQ_SEED):
            _, was_created = FAQItem.objects.update_or_create(
                question=q,
                defaults={
                    "audience": audience,
                    "category": category,
                    "answer": a,
                    "order": i * 10,
                    "is_published": True,
                },
            )
            if was_created:
                created += 1
        self.stdout.write(self.style.SUCCESS(f"FAQ items upserted ({created} new)"))

        docs = 0
        for contract in TrainingContract.objects.select_related("company", "mentor", "request"):
            create_mentoring_agreement(contract)
            docs += 1
        for enr in Enrollment.objects.select_related("contract", "student", "mentor", "contract__company", "contract__request"):
            create_training_consent(enr)
            docs += 1
        self.stdout.write(self.style.SUCCESS(f"Documents ensured for contracts/enrollments (~{docs} checks)"))
