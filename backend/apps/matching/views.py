from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCompany, IsMentor
from apps.contracts.models import TrainingContract, TrainingRequest

from .services import match_mentors, match_students_for_contract


class TrainingRequestMatchView(APIView):
    permission_classes = [IsCompany]

    def get(self, request, pk):
        try:
            tr = TrainingRequest.objects.get(pk=pk, company=request.user)
        except TrainingRequest.DoesNotExist:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        limit = int(request.query_params.get("limit", 10))
        return Response(match_mentors(tr, limit=limit))


class ContractStudentPoolView(APIView):
    permission_classes = [IsMentor]

    def get(self, request, pk):
        try:
            contract = TrainingContract.objects.get(pk=pk, mentor=request.user)
        except TrainingContract.DoesNotExist:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        limit = int(request.query_params.get("limit", 20))
        return Response(match_students_for_contract(contract, limit=limit))
