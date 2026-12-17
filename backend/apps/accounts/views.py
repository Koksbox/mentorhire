from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.reports.services import (
    admin_dashboard,
    company_conversion,
    gmv_by_month,
    ledger_csv,
    ledger_queryset,
    mentor_earnings,
)

from .permissions import IsAdminRole
from .serializers import (
    AdminUserSerializer,
    CompanyProfileSerializer,
    MentorProfileSerializer,
    RegisterSerializer,
    ReviewSerializer,
    StudentProfileSerializer,
    UserSerializer,
)
from .services import admin_users, leave_review, require_profile, reviews_for, role_profile, toggle_block


class MetaChoicesView(APIView):
    """Справочники для форм личного кабинета и запросов."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        from .choices import (
            COMPANY_SIZE_CHOICES,
            DOMAIN_CHOICES,
            EMPLOYEE_TYPE_CHOICES,
            INDUSTRY_CHOICES,
            LEVEL_CHOICES,
            STUDENT_STATUS_CHOICES,
        )

        def pack(items):
            return [{"value": v, "label": lab} for v, lab in items]

        return Response(
            {
                "domains": pack(DOMAIN_CHOICES),
                "industries": pack(INDUSTRY_CHOICES),
                "company_sizes": pack(COMPANY_SIZE_CHOICES),
                "employee_types": pack(EMPLOYEE_TYPE_CHOICES),
                "levels": pack(LEVEL_CHOICES),
                "student_statuses": pack(STUDENT_STATUS_CHOICES),
                "formats": [
                    {"value": "online", "label": "Онлайн"},
                    {"value": "offline", "label": "Офлайн"},
                    {"value": "hybrid", "label": "Гибрид"},
                ],
            }
        )


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]


    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class MeView(APIView):
    def get(self, request):
        kind, profile = role_profile(request.user)
        data = UserSerializer(request.user).data
        if kind == "company" and profile:
            data["company_profile"] = CompanyProfileSerializer(profile).data
        if kind == "mentor" and profile:
            data["mentor_profile"] = MentorProfileSerializer(profile).data
        if kind == "student" and profile:
            data["student_profile"] = StudentProfileSerializer(profile).data
        return Response(data)


class MentorProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = MentorProfileSerializer

    def get_object(self):
        return require_profile(self.request.user, "mentor")


class CompanyProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanyProfileSerializer

    def get_object(self):
        return require_profile(self.request.user, "company")


class StudentProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer

    def get_object(self):
        return require_profile(self.request.user, "student")


class UserListView(generics.ListAPIView):
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return admin_users(self.request.query_params.get("role"))


class UserBlockView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        return Response(AdminUserSerializer(toggle_block(request.user, pk)).data)


class AnalyticsAdminView(APIView):
    def get(self, request):
        return Response(admin_dashboard(request.user))


class AnalyticsCompanyView(APIView):
    def get(self, request):
        return Response(company_conversion(request.user, request.query_params))


class AnalyticsMentorView(APIView):
    def get(self, request):
        return Response(mentor_earnings(request.user))


class AnalyticsGmvView(APIView):
    def get(self, request):
        payload = gmv_by_month(request.user, request.query_params)
        return Response(payload)


class ReviewListCreateView(APIView):
    def get(self, request, pk):
        return Response(ReviewSerializer(reviews_for(pk), many=True).data)

    def post(self, request, pk):
        review = leave_review(
            request.user,
            pk,
            request.data.get("rating"),
            request.data.get("text"),
        )
        return Response(ReviewSerializer(review).data, status=201)


class AnalyticsLedgerView(APIView):
    def get(self, request):
        rows = list(ledger_queryset(request.user, request.query_params))
        if request.query_params.get("format") == "csv":
            return Response(ledger_csv(rows), content_type="text/csv; charset=utf-8")
        from apps.payments.serializers import EscrowTransactionSerializer

        return Response(EscrowTransactionSerializer(rows, many=True).data)
