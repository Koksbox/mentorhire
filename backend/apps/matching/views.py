from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCompany, IsMentor
from apps.common.exceptions import ApiError
from apps.contracts.services import company_request, mentor_contract

from .services import match_mentors, match_students_for_contract


def _limit(raw, default):
    if raw in (None, ""):
        return default
    try:
        value = int(raw)
    except (TypeError, ValueError):
        raise ApiError("limit должен быть числом")
    if value < 1 or value > 100:
        raise ApiError("limit от 1 до 100")
    return value


class TrainingRequestMatchView(APIView):
    permission_classes = [IsCompany]

    def get(self, request, pk):
        training_request = company_request(request.user, pk)
        return Response(match_mentors(training_request, limit=_limit(request.query_params.get("limit"), 10)))


class ContractStudentPoolView(APIView):
    permission_classes = [IsMentor]

    def get(self, request, pk):
        contract = mentor_contract(request.user, pk)
        return Response(
            match_students_for_contract(contract, limit=_limit(request.query_params.get("limit"), 20))
        )
