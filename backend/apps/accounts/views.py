from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import CompanyProfile, MentorProfile, StudentProfile
from .permissions import IsAdminRole
from .serializers import (
    AdminUserSerializer,
    CompanyProfileSerializer,
    MentorProfileSerializer,
    RegisterSerializer,
    StudentProfileSerializer,
    UserSerializer,
)

User = get_user_model()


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
        if not request.user.is_active:
            return Response({"detail": "Аккаунт заблокирован"}, status=status.HTTP_403_FORBIDDEN)
        data = UserSerializer(request.user).data
        if request.user.role == User.Role.COMPANY and hasattr(request.user, "company_profile"):
            data["company_profile"] = CompanyProfileSerializer(request.user.company_profile).data
        if request.user.role == User.Role.MENTOR and hasattr(request.user, "mentor_profile"):
            data["mentor_profile"] = MentorProfileSerializer(request.user.mentor_profile).data
        if request.user.role == User.Role.STUDENT and hasattr(request.user, "student_profile"):
            data["student_profile"] = StudentProfileSerializer(request.user.student_profile).data
        return Response(data)


class MentorProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = MentorProfileSerializer

    def get_object(self):
        return MentorProfile.objects.get(user=self.request.user)


class CompanyProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanyProfileSerializer

    def get_object(self):
        return CompanyProfile.objects.get(user=self.request.user)


class StudentProfileUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer

    def get_object(self):
        return StudentProfile.objects.get(user=self.request.user)


class UserListView(generics.ListAPIView):
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminRole]
    queryset = User.objects.order_by("role", "username")


class UserBlockView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        if user.id == request.user.id:
            return Response({"detail": "Нельзя заблокировать себя"}, status=status.HTTP_400_BAD_REQUEST)
        user.is_active = not user.is_active
        user.save(update_fields=["is_active"])
        return Response(AdminUserSerializer(user).data)


class AnalyticsAdminView(APIView):
    def get(self, request):
        from django.db.models import Sum

        from apps.contracts.models import Enrollment, TrainingContract
        from apps.disputes.models import Dispute
        from apps.payments.models import EscrowTransaction

        if request.user.role not in (User.Role.ADMIN,) and not request.user.is_staff:
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

        released = (
            EscrowTransaction.objects.filter(
                tx_type=EscrowTransaction.TxType.RELEASE,
                status=EscrowTransaction.Status.RELEASED,
            ).aggregate(total=Sum("amount"))["total"]
            or 0
        )
        fees = (
            EscrowTransaction.objects.filter(
                tx_type=EscrowTransaction.TxType.FEE,
            ).aggregate(total=Sum("amount"))["total"]
            or 0
        )
        return Response(
            {
                "users": User.objects.count(),
                "active_contracts": TrainingContract.objects.filter(
                    status=TrainingContract.Status.ACTIVE
                ).count(),
                "completed_contracts": TrainingContract.objects.filter(
                    status=TrainingContract.Status.COMPLETED
                ).count(),
                "active_enrollments": Enrollment.objects.filter(
                    status=Enrollment.Status.ACTIVE
                ).count(),
                "gmv_released": str(released),
                "platform_commission": str(fees),
                "disputes_open": Dispute.objects.filter(status=Dispute.Status.OPEN).count(),
            }
        )


class AnalyticsCompanyView(APIView):
    def get(self, request):
        from apps.contracts.models import Enrollment, TrainingContract

        if request.user.role != User.Role.COMPANY and not request.user.is_staff:
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
        contracts = TrainingContract.objects.filter(company=request.user)
        return Response(
            {
                "contracts_total": contracts.count(),
                "contracts_active": contracts.filter(status=TrainingContract.Status.ACTIVE).count(),
                "contracts_completed": contracts.filter(
                    status=TrainingContract.Status.COMPLETED
                ).count(),
                "students_trained": Enrollment.objects.filter(
                    contract__company=request.user
                ).count(),
            }
        )


class AnalyticsMentorView(APIView):
    def get(self, request):
        from django.db.models import Sum

        from apps.contracts.models import Enrollment, TrainingContract
        from apps.payments.models import EscrowTransaction

        if request.user.role != User.Role.MENTOR and not request.user.is_staff:
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
        payout = (
            EscrowTransaction.objects.filter(
                contract__mentor=request.user,
                tx_type=EscrowTransaction.TxType.RELEASE,
                status=EscrowTransaction.Status.RELEASED,
            ).aggregate(total=Sum("mentor_payout"))["total"]
            or 0
        )
        return Response(
            {
                "contracts": TrainingContract.objects.filter(mentor=request.user).count(),
                "active_enrollments": Enrollment.objects.filter(
                    mentor=request.user, status=Enrollment.Status.ACTIVE
                ).count(),
                "earnings": str(payout),
                "rating": float(getattr(getattr(request.user, "mentor_profile", None), "rating", 0)),
            }
        )
