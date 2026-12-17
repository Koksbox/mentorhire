"""Прогон контракта Must-эндпоинтов: успех и заявленные коды ошибок."""

from django.core.management.base import BaseCommand
from rest_framework.test import APIClient


class Command(BaseCommand):
    help = "Exercise Must API success and error codes"

    def handle(self, *args, **options):
        client = APIClient()
        failures = []

        def check(name, response, expected):
            ok = response.status_code in expected
            mark = "OK" if ok else "FAIL"
            detail = ""
            if not ok:
                detail = f" body={getattr(response, 'data', response.content[:180])}"
                failures.append(name)
            self.stdout.write(f"{mark} {response.status_code} {name}{detail}")

        def token(username, password):
            response = client.post(
                "/api/auth/token/",
                {"username": username, "password": password},
                format="json",
            )
            if response.status_code != 200:
                failures.append(f"login {username}")
                self.stdout.write(f"FAIL login {username} {response.status_code} {response.data}")
                return
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

        check(
            "register missing password",
            client.post("/api/auth/register/", {"username": "x", "role": "student"}, format="json"),
            {400},
        )
        check(
            "register admin rejected",
            client.post(
                "/api/auth/register/",
                {"username": "noadmin", "password": "secret1", "role": "admin"},
                format="json",
            ),
            {400},
        )
        check(
            "token bad password",
            client.post("/api/auth/token/", {"username": "company", "password": "nope"}, format="json"),
            {401},
        )
        check("skills open", client.get("/api/skills/"), {200})
        check("faq open", client.get("/api/faq/?audience=all"), {200})
        check("me anonymous", client.get("/api/me/"), {401})

        token("company", "company123")
        check("me company", client.get("/api/me/"), {200})
        check("company report", client.get("/api/analytics/company/"), {200})
        check(
            "company report from after to",
            client.get("/api/analytics/company/?from=2026-12-31&to=2026-01-01"),
            {400},
        )
        check("gmv forbidden empty", client.get("/api/analytics/gmv/"), {403})
        check("users forbidden", client.get("/api/users/"), {403})
        check("requests", client.get("/api/training-requests/"), {200})
        check("requests bad status", client.get("/api/training-requests/?status=nope"), {400})
        check("contracts", client.get("/api/contracts/"), {200})
        created = client.post(
            "/api/training-requests/",
            {
                "title": "Дымовой запрос",
                "budget": "1000.00",
                "headcount": 1,
                "description": "проверка",
            },
            format="json",
        )
        check("create request", created, {201})
        request_id = created.data.get("id") if created.status_code == 201 else None
        if request_id:
            check("match", client.get(f"/api/training-requests/{request_id}/match/"), {200})
            check(
                "select missing mentor",
                client.post(
                    f"/api/training-requests/{request_id}/select-mentor/",
                    {"mentor_id": 999999},
                    format="json",
                ),
                {404},
            )

        token("student1", "student123")
        check("student cannot create request", client.post("/api/training-requests/", {"title": "x", "budget": 1}, format="json"), {403})
        check("my applications", client.get("/api/applications/"), {200})
        check("applications bad status", client.get("/api/applications/?status=nope"), {400})
        check("mentor profile forbidden", client.get("/api/profiles/mentor/"), {403})

        token("student1", "student123")
        student_id = client.get("/api/me/").data.get("id")
        token("mentor", "mentor123")
        check("mentor earnings", client.get("/api/analytics/mentor/"), {200})
        check("enrollments", client.get("/api/enrollments/?status=active"), {200})
        contracts = client.get("/api/contracts/?status=active")
        check("mentor contracts", contracts, {200})
        contract_id = contracts.data[0]["id"] if contracts.status_code == 200 and contracts.data else None
        if contract_id:
            check("contract card", client.get(f"/api/contracts/{contract_id}/"), {200})
            check("student pool", client.get(f"/api/contracts/{contract_id}/student-pool/"), {200})
            check("applications of contract", client.get(f"/api/contracts/{contract_id}/applications/"), {200})
            check(
                "select unknown student",
                client.post(
                    f"/api/contracts/{contract_id}/select-student/",
                    {"student_id": 999999},
                    format="json",
                ),
                {404},
            )
        enrollments = client.get("/api/enrollments/")
        owned = None
        if enrollments.status_code == 200:
            owned = next(
                (
                    row
                    for row in enrollments.data
                    if row.get("student") == student_id
                    and not str(row.get("request_title") or "").startswith("Демо:")
                ),
                None,
            )
        enrollment_id = owned["id"] if owned else None
        if enrollment_id:
            created_task = client.post(
                f"/api/enrollments/{enrollment_id}/tasks/",
                {"title": "Дымовая задача", "description": "todo"},
                format="json",
            )
            check("create task", created_task, {201})
            task_id = created_task.data.get("id") if created_task.status_code == 201 else None
            if task_id:
                token("student1", "student123")
                check(
                    "empty submission",
                    client.patch(
                        f"/api/tasks/{task_id}/",
                        {"student_submission": "  "},
                        format="json",
                    ),
                    {400},
                )
                check(
                    "submit task",
                    client.patch(
                        f"/api/tasks/{task_id}/",
                        {"student_submission": "Сделано в дымовом прогоне"},
                        format="json",
                    ),
                    {200},
                )
                token("mentor", "mentor123")
                check("delete submitted task", client.delete(f"/api/tasks/{task_id}/"), {400})
                fresh = client.post(
                    f"/api/enrollments/{enrollment_id}/tasks/",
                    {"title": "Задача на удаление", "description": "todo"},
                    format="json",
                )
                check("create todo task", fresh, {201})
                if fresh.status_code == 201:
                    check("delete todo task", client.delete(f"/api/tasks/{fresh.data['id']}/"), {204})

        token("student1", "student123")
        check("mentor report forbidden", client.get("/api/analytics/mentor/"), {403})

        token("admin", "admin123")
        check("users", client.get("/api/users/?role=student"), {200})
        check("users bad role", client.get("/api/users/?role=nope"), {400})
        check("gmv", client.get("/api/analytics/gmv/"), {200})
        check("gmv bad date", client.get("/api/analytics/gmv/?from=yesterday"), {400})
        check("ledger", client.get("/api/analytics/ledger/"), {200})
        csv_response = client.get("/api/analytics/ledger/?format=csv")
        check("ledger csv", csv_response, {200})
        if csv_response.status_code == 200 and not str(csv_response.content).startswith("b'id,"):
            # content_type path returns raw content
            if b"id," not in csv_response.content[:20]:
                failures.append("ledger csv header")
                self.stdout.write(f"FAIL csv header {csv_response.content[:40]}")
        check("block self", client.post(f"/api/users/{client.get('/api/me/').data['id']}/block/"), {400})
        check("block missing", client.post("/api/users/999999/block/"), {404})
        faq = client.post(
            "/api/faq/admin/",
            {"question": "Дымовой вопрос", "answer": "Дымовой ответ", "audience": "all"},
            format="json",
        )
        check("faq create", faq, {201})
        if faq.status_code == 201:
            check(
                "faq patch",
                client.patch(f"/api/faq/{faq.data['id']}/", {"is_published": False}, format="json"),
                {200},
            )
            check("faq delete", client.delete(f"/api/faq/{faq.data['id']}/"), {204})
        check(
            "faq empty",
            client.post("/api/faq/admin/", {"question": " ", "answer": " "}, format="json"),
            {400},
        )

        token("company_vol", "company123")
        own = client.get("/api/contracts/?status=active")
        check("volume contracts", own, {200})
        if own.status_code == 200 and own.data:
            free = next((row for row in own.data if not row.get("cancel_request")), None)
            cid = (free or own.data[0])["id"]
            empty = client.post(f"/api/contracts/{cid}/cancel/", {}, format="json")
            check("cancel without reason", empty, {400})
            first = client.post(
                f"/api/contracts/{cid}/cancel/",
                {"reason": "Дымовая причина отмены контракта"},
                format="json",
            )
            check("cancel request", first, {201})
            second = client.post(
                f"/api/contracts/{cid}/cancel/",
                {"reason": "Повторная дымовая причина отмены"},
                format="json",
            )
            check("cancel twice", second, {400})

        token("student_v01", "student123")
        check("student enrollments", client.get("/api/enrollments/"), {200})

        if failures:
            self.stdout.write(self.style.ERROR(f"FAILED {len(failures)}: {', '.join(failures)}"))
            raise SystemExit(1)
        self.stdout.write(self.style.SUCCESS("smoke_stage6: все проверки прошли"))
