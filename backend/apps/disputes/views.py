from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole

from .serializers import DisputeSerializer
from .services import disputes_for, open_dispute, resolve_dispute


class DisputeCreateView(APIView):
    def post(self, request):
        dispute = open_dispute(
            request.user,
            request.data.get("contract"),
            request.data.get("milestone"),
            request.data.get("reason", ""),
        )
        return Response(DisputeSerializer(dispute).data, status=status.HTTP_201_CREATED)


class DisputeListView(generics.ListAPIView):
    serializer_class = DisputeSerializer

    def get_queryset(self):
        return disputes_for(self.request.user, self.request.query_params.get("status"))


class DisputeResolveView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        dispute = resolve_dispute(
            request.user,
            pk,
            request.data.get("action"),
            request.data.get("resolution", ""),
        )
        return Response(DisputeSerializer(dispute).data)
