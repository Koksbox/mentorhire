from rest_framework import generics

from .serializers import EscrowTransactionSerializer
from .services import transactions_for_party


class EscrowTransactionListView(generics.ListAPIView):
    serializer_class = EscrowTransactionSerializer

    def get_queryset(self):
        return transactions_for_party(self.request.user)
