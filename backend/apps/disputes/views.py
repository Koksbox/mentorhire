from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsAdminRole
from apps.contracts.models import ContractMilestone
from apps.payments.services import EscrowError, approve_and_release_milestone, freeze_escrow, refund_held

from .models import Dispute
from .serializers import DisputeSerializer


class DisputeCreateView(APIView):
    def post(self, request):
        contract_id = request.data.get("contract")
        milestone_id = request.data.get("milestone")
        reason = request.data.get("reason", "")
        if not contract_id or not reason:
            return Response({"detail": "contract and reason required"}, status=400)

        from apps.contracts.models import TrainingContract

        try:
            contract = TrainingContract.objects.get(pk=contract_id)
        except TrainingContract.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)

        if request.user.id not in (contract.company_id, contract.mentor_id) and not request.user.is_staff:
            return Response({"detail": "Forbidden"}, status=403)

        milestone = None
        if milestone_id:
            milestone = ContractMilestone.objects.filter(pk=milestone_id, contract=contract).first()
            if milestone:
                milestone.status = ContractMilestone.Status.DISPUTED
                milestone.save(update_fields=["status"])

        dispute = Dispute.objects.create(
            contract=contract,
            milestone=milestone,
            opened_by=request.user,
            reason=reason,
        )
        freeze_escrow(contract, request.user, note=f"Dispute #{dispute.pk}")
        return Response(DisputeSerializer(dispute).data, status=201)


class DisputeListView(generics.ListAPIView):
    serializer_class = DisputeSerializer

    def get_queryset(self):
        qs = Dispute.objects.select_related("contract", "opened_by").all()
        if self.request.user.role == User.Role.ADMIN or self.request.user.is_staff:
            return qs
        return qs.filter(opened_by=self.request.user) | qs.filter(
            contract__company=self.request.user
        ) | qs.filter(contract__mentor=self.request.user)


class DisputeResolveView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        try:
            dispute = Dispute.objects.select_related("contract", "milestone").get(pk=pk)
        except Dispute.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        if dispute.status != Dispute.Status.OPEN:
            return Response({"detail": "Already resolved"}, status=400)

        action = request.data.get("action")  # release | refund
        note = request.data.get("resolution", "")
        try:
            if action == "release" and dispute.milestone:
                # Unfreeze first
                escrow = dispute.contract.escrow
                escrow.status = "funded"
                escrow.save(update_fields=["status"])
                approve_and_release_milestone(dispute.milestone, request.user)
                dispute.status = Dispute.Status.RESOLVED_RELEASE
            elif action == "refund":
                refund_held(dispute.contract, request.user)
                dispute.status = Dispute.Status.RESOLVED_REFUND
            else:
                return Response({"detail": "action must be release or refund"}, status=400)
        except EscrowError as e:
            return Response({"detail": str(e)}, status=400)

        dispute.resolution = note
        dispute.resolved_by = request.user
        dispute.resolved_at = timezone.now()
        dispute.save()
        return Response(DisputeSerializer(dispute).data)
