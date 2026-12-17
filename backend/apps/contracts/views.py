from django.http import FileResponse
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCompany, IsMentor, IsStudent
from apps.payments.services import approve_and_release_milestone, submit_milestone

from .serializers import (
    CancelRequestSerializer,
    CompanyLeadSerializer,
    CurriculumItemSerializer,
    EnrollmentSerializer,
    MilestoneSerializer,
    StudentApplicationSerializer,
    TaskFileSerializer,
    TaskSerializer,
    TrainingContractSerializer,
    TrainingRequestSerializer,
)
from .services import (
    applications_for_contract,
    apply_student,
    add_curriculum,
    cancel_requests_for,
    company_catalog,
    company_public,
    create_company_lead,
    curriculum_for,
    decide_cancel_request,
    leads_for_company,
    request_contract_cancel,
    settle_cancel,
    company_request,
    contracts_for,
    create_task,
    delete_task,
    enrollments_for,
    find_mentor,
    find_student,
    get_contract,
    get_enrollment,
    get_task_file,
    get_milestone,
    get_request_for_actor,
    hire_action,
    mentor_contract,
    milestones_for,
    my_applications,
    requests_for,
    select_mentor,
    save_task_file,
    select_student,
    update_task,
)


class TrainingRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = TrainingRequestSerializer

    def get_queryset(self):
        return requests_for(self.request.user, self.request.query_params.get("status"))

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsCompany()]
        return super().get_permissions()


class TrainingRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = TrainingRequestSerializer

    def get_object(self):
        return get_request_for_actor(self.request.user, self.kwargs["pk"])

    def update(self, request, *args, **kwargs):
        obj = self.get_object()
        if obj.company_id != request.user.id and not request.user.is_staff:
            return Response({"detail": "Изменяет запрос компания-владелец"}, status=403)
        return super().update(request, *args, **kwargs)


class SelectMentorView(APIView):
    permission_classes = [IsCompany]

    def post(self, request, pk):
        training_request = company_request(request.user, pk)
        mentor = find_mentor(request.data.get("mentor_id"))
        contract = select_mentor(training_request, mentor, request.user)
        return Response(TrainingContractSerializer(contract).data, status=201)


class ContractListView(generics.ListAPIView):
    serializer_class = TrainingContractSerializer

    def get_queryset(self):
        return contracts_for(self.request.user, self.request.query_params.get("status"))


class ContractDetailView(generics.RetrieveAPIView):
    serializer_class = TrainingContractSerializer

    def get_object(self):
        return get_contract(self.request.user, self.kwargs["pk"])


class ContractCancelView(APIView):
    def post(self, request, pk):
        item = request_contract_cancel(request.user, pk, request.data.get("reason"))
        return Response(CancelRequestSerializer(item).data, status=201)


class ContractSettleCancelView(APIView):
    def post(self, request, pk):
        payload = settle_cancel(
            request.user,
            pk,
            request.data.get("choice"),
            request.data.get("reason"),
        )
        return Response(payload)


class CurriculumView(APIView):
    def get(self, request, pk):
        rows = curriculum_for(request.user, pk)
        return Response(CurriculumItemSerializer(rows, many=True).data)

    def post(self, request, pk):
        item = add_curriculum(
            request.user,
            pk,
            request.data.get("title"),
            request.data.get("control_title"),
            request.data.get("control_text"),
        )
        return Response(CurriculumItemSerializer(item).data, status=201)


class CompanyCatalogView(APIView):
    def get(self, request):
        return Response(company_catalog())


class CompanyPublicView(APIView):
    def get(self, request, pk):
        return Response(company_public(pk))

    def post(self, request, pk):
        lead = create_company_lead(
            request.user,
            pk,
            request.data.get("kind"),
            request.data.get("training_request"),
            request.data.get("cover_letter"),
        )
        return Response(CompanyLeadSerializer(lead).data, status=201)


class CompanyLeadListView(APIView):
    def get(self, request):
        return Response(CompanyLeadSerializer(leads_for_company(request.user), many=True).data)


class CancelRequestListView(APIView):
    def get(self, request):
        rows = cancel_requests_for(request.user, request.query_params.get("status"))
        return Response(CancelRequestSerializer(rows, many=True).data)


class CancelRequestDecideView(APIView):
    def post(self, request, pk):
        item = decide_cancel_request(
            request.user,
            pk,
            request.data.get("action"),
            request.data.get("note", ""),
        )
        return Response(CancelRequestSerializer(item).data)


class MilestoneListView(generics.ListAPIView):
    serializer_class = MilestoneSerializer

    def get_queryset(self):
        return milestones_for(self.request.user, self.kwargs["pk"])


class MilestoneSubmitView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        milestone = submit_milestone(get_milestone(pk), request.user)
        return Response(MilestoneSerializer(milestone).data)


class MilestoneApproveView(APIView):
    permission_classes = [IsCompany]

    def post(self, request, pk):
        milestone = get_milestone(pk)
        approve_and_release_milestone(
            milestone, request.user, event_id=request.data.get("event_id")
        )
        milestone.refresh_from_db()
        return Response(MilestoneSerializer(milestone).data)


class ApplyContractView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        contract = get_contract(request.user, pk)
        application = apply_student(
            contract, request.user, request.data.get("cover_letter", "")
        )
        return Response(StudentApplicationSerializer(application).data, status=201)


class SelectStudentView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        contract = mentor_contract(request.user, pk)
        student = find_student(request.data.get("student_id"))
        enrollment = select_student(contract, student, request.user)
        return Response(EnrollmentSerializer(enrollment).data, status=201)


class ApplicationListView(generics.ListAPIView):
    serializer_class = StudentApplicationSerializer

    def get_queryset(self):
        return applications_for_contract(self.request.user, self.kwargs["pk"])


class MyApplicationsView(generics.ListAPIView):
    serializer_class = StudentApplicationSerializer

    def get_queryset(self):
        return my_applications(self.request.user, self.request.query_params.get("status"))


class EnrollmentListView(generics.ListAPIView):
    serializer_class = EnrollmentSerializer

    def get_queryset(self):
        return enrollments_for(self.request.user, self.request.query_params.get("status"))


class EnrollmentDetailView(generics.RetrieveAPIView):
    serializer_class = EnrollmentSerializer

    def get_object(self):
        return get_enrollment(self.request.user, self.kwargs["pk"])


class TaskCreateView(APIView):
    permission_classes = [IsMentor]

    def post(self, request, pk):
        ser = TaskSerializer(data={**request.data, "enrollment": pk})
        ser.is_valid(raise_exception=True)
        task = create_task(request.user, pk, ser.validated_data)
        return Response(TaskSerializer(task).data, status=201)


class TaskFileUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        record = save_task_file(request.user, pk, request.FILES.get("file"))
        return Response(TaskFileSerializer(record).data, status=201)


class TaskFileDownloadView(APIView):
    def get(self, request, pk, file_id):
        record = get_task_file(request.user, pk, file_id)
        return FileResponse(record.file.open("rb"), as_attachment=True, filename=record.original_name)


class TaskUpdateView(APIView):
    def patch(self, request, pk):
        task = update_task(request.user, pk, request.data)
        return Response(TaskSerializer(task).data)

    def delete(self, request, pk):
        delete_task(request.user, pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class EnrollmentHireView(APIView):
    def post(self, request, pk):
        enrollment = hire_action(
            request.user,
            pk,
            request.data.get("action"),
            request.data.get("note", ""),
        )
        return Response(EnrollmentSerializer(enrollment).data)
