from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsCompany, IsMentor, IsStudent
from apps.payments.services import EscrowError, approve_and_release_milestone, submit_milestone

from .models import (
    ContractMilestone,
    Enrollment,
    StudentApplication,
    Task,
    TaskFeedback,
    TrainingContract,
    TrainingRequest,
)
from .serializers import (
    EnrollmentSerializer,
    MilestoneSerializer,
    StudentApplicationSerializer,
    TaskSerializer,
    TrainingContractSerializer,
    TrainingRequestSerializer,
)
from .services import ContractError, apply_student, select_mentor, select_student

UserModel = get_user_model()


class TrainingRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = TrainingRequestSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == User.Role.COMPANY:
            return TrainingRequest.objects.filter(company=user).order_by("-created_at")
        return TrainingRequest.objects.filter(status=TrainingRequest.Status.OPEN).order_by("-created_at")

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsCompany()]
        return super().get_permissions()


class TrainingRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = TrainingRequestSerializer
    queryset = TrainingRequest.objects.all()

    def update(self, request, *args, **kwargs):
        obj = self.get_object()
        if request.user.role != User.Role.COMPANY or obj.company_id != request.user.id:
            return Response({"detail": "Forbidden"}, status=403)
        return super().update(request, *args, **kwargs)


class SelectMentorView(APIView):
    permission_classes = [IsCompany]

    def post(self, request, pk):
        mentor_id = request.data.get("mentor_id")
        try:
            tr = TrainingRequest.objects.get(pk=pk, company=request.user)
            mentor = UserModel.objects.get(pk=mentor_id, role=User.Role.MENTOR)
        except (TrainingRequest.DoesNotExist, UserModel.DoesNotExist):
            return Response({"detail": "Not found"}, status=404)
        try:
            contract = select_mentor(tr, mentor, request.user)
        except (ContractError, EscrowError) as e:
            return Response({"detail": str(e)}, status=400)
        return Response(TrainingContractSerializer(contract).data, status=201)


class ContractListView(generics.ListAPIView):
    serializer_class = TrainingContractSerializer

    def get_queryset(self):
        user = self.request.user
        qs = TrainingContract.objects.select_related(
            "request", "company", "mentor"
        ).prefetch_related("milestones")
        if user.role == User.Role.COMPANY:
            return qs.filter(company=user)
        if user.role == User.Role.MENTOR:
            return qs.filter(mentor=user)
        if user.role == User.Role.STUDENT:
            # Active contracts available to apply + own enrollments
            return (
                qs.filter(status=TrainingContract.Status.ACTIVE)
                | qs.filter(enrollments__student=user)
            ).distinct()
        return qs.all()



class ContractDetailView(generics.RetrieveAPIView):
    serializer_class = TrainingContractSerializer
    queryset = TrainingContract.objects.select_related(
        "request", "company", "mentor"
    ).prefetch_related("milestones")


class MilestoneListView(generics.ListAPIView):
    serializer_class = MilestoneSerializer

    def get_queryset(self):
        return ContractMilestone.objects.filter(contract_id=self.kwargs["pk"])


class MilestoneSubmitView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        try:
            m = ContractMilestone.objects.select_related("contract").get(pk=pk)
        except ContractMilestone.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        try:
            m = submit_milestone(m, request.user)
        except EscrowError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(MilestoneSerializer(m).data)


class MilestoneApproveView(APIView):
    permission_classes = [IsCompany]

    def post(self, request, pk):
        try:
            m = ContractMilestone.objects.select_related("contract").get(pk=pk)
        except ContractMilestone.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        event_id = request.data.get("event_id")
        try:
            approve_and_release_milestone(m, request.user, event_id=event_id)
            m.refresh_from_db()
        except EscrowError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(MilestoneSerializer(m).data)


class ApplyContractView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        try:
            contract = TrainingContract.objects.get(pk=pk)
        except TrainingContract.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        try:
            app = apply_student(contract, request.user, request.data.get("cover_letter", ""))
        except ContractError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(StudentApplicationSerializer(app).data, status=201)


class SelectStudentView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        student_id = request.data.get("student_id")
        try:
            contract = TrainingContract.objects.get(pk=pk, mentor=request.user)
            student = UserModel.objects.get(pk=student_id, role=User.Role.STUDENT)
        except (TrainingContract.DoesNotExist, UserModel.DoesNotExist):
            return Response({"detail": "Not found"}, status=404)
        try:
            enrollment = select_student(contract, student, request.user)
        except ContractError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(EnrollmentSerializer(enrollment).data, status=201)


class ApplicationListView(generics.ListAPIView):
    serializer_class = StudentApplicationSerializer

    def get_queryset(self):
        return StudentApplication.objects.filter(contract_id=self.kwargs["pk"]).select_related(
            "student", "contract__request", "contract__company", "contract__mentor"
        )


class MyApplicationsView(generics.ListAPIView):
    serializer_class = StudentApplicationSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return StudentApplication.objects.filter(student=self.request.user).select_related(
            "student", "contract__request", "contract__company", "contract__mentor"
        ).order_by("-applied_at")


class EnrollmentListView(generics.ListAPIView):
    serializer_class = EnrollmentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Enrollment.objects.select_related(
            "student", "mentor", "contract", "contract__company", "contract__request"
        ).prefetch_related("tasks", "tasks__feedback", "contract__milestones")
        if user.role == User.Role.MENTOR:
            return qs.filter(mentor=user)
        if user.role == User.Role.STUDENT:
            return qs.filter(student=user)
        if user.role == User.Role.COMPANY:
            return qs.filter(contract__company=user)
        return qs.all()



class EnrollmentDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = EnrollmentSerializer
    queryset = Enrollment.objects.prefetch_related("tasks", "tasks__feedback")


class TaskCreateView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        try:
            enrollment = Enrollment.objects.get(pk=pk, mentor=request.user)
        except Enrollment.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        ser = TaskSerializer(data={**request.data, "enrollment": enrollment.id})
        ser.is_valid(raise_exception=True)
        task = Task.objects.create(
            enrollment=enrollment,
            title=ser.validated_data["title"],
            description=ser.validated_data.get("description", ""),
            due_date=ser.validated_data.get("due_date"),
        )
        TaskFeedback.objects.create(task=task)
        return Response(TaskSerializer(task).data, status=201)


class TaskUpdateView(APIView):
    def patch(self, request, pk):
        try:
            task = Task.objects.select_related("enrollment", "feedback").get(pk=pk)
        except Task.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)

        user = request.user
        is_mentor = user.id == task.enrollment.mentor_id
        is_student = user.id == task.enrollment.student_id
        if not (is_mentor or is_student or user.is_staff):
            return Response({"detail": "Forbidden"}, status=403)

        if "status" in request.data:
            task.status = request.data["status"]
        if "title" in request.data and is_mentor:
            task.title = request.data["title"]
        if "description" in request.data and is_mentor:
            task.description = request.data["description"]
        task.save()

        feedback, _ = TaskFeedback.objects.get_or_create(task=task)
        if "student_submission" in request.data and is_student:
            feedback.student_submission = request.data["student_submission"]
            if task.status in (Task.Status.TODO, Task.Status.IN_PROGRESS, Task.Status.REVISION):
                task.status = Task.Status.SUBMITTED
                task.save(update_fields=["status"])
        if "mentor_comment" in request.data and is_mentor:
            feedback.mentor_comment = request.data["mentor_comment"]
            feedback.reviewed_at = timezone.now()
            # Accept or send to revision
            decision = request.data.get("review_decision")
            if decision == "done":
                task.status = Task.Status.DONE
                task.save(update_fields=["status"])
            elif decision == "revision":
                task.status = Task.Status.REVISION
                task.save(update_fields=["status"])
        feedback.save()

        return Response(TaskSerializer(task).data)


class EnrollmentHireView(APIView):
    """Company ↔ student: interview / offer / hire / reject.
    Mentor can mark student ready for company review.
    """

    def post(self, request, pk):
        try:
            enrollment = Enrollment.objects.select_related("contract").get(pk=pk)
        except Enrollment.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)

        action = request.data.get("action")
        note = request.data.get("note", "")
        user = request.user

        if action == "mark_ready":
            if user.id != enrollment.mentor_id and not user.is_staff:
                return Response({"detail": "Only mentor can mark ready"}, status=403)
            enrollment.hire_status = Enrollment.HireStatus.READY
            enrollment.progress_note = note or "Ментор подтвердил готовность к приёмке"
            enrollment.save(update_fields=["hire_status", "progress_note"])
            return Response(EnrollmentSerializer(enrollment).data)

        if user.id != enrollment.contract.company_id and not user.is_staff:
            return Response({"detail": "Only company can decide hire"}, status=403)

        mapping = {
            "interview": Enrollment.HireStatus.INTERVIEW,
            "offer": Enrollment.HireStatus.OFFERED,
            "hire": Enrollment.HireStatus.HIRED,
            "reject": Enrollment.HireStatus.REJECTED,
        }
        if action not in mapping:
            return Response(
                {"detail": "action: mark_ready|interview|offer|hire|reject"},
                status=400,
            )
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

        return Response(EnrollmentSerializer(enrollment).data)


