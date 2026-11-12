from rest_framework import generics

from apps.accounts.models import User

from .models import EscrowTransaction
from .serializers import EscrowTransactionSerializer


class EscrowTransactionListView(generics.ListAPIView):
    serializer_class = EscrowTransactionSerializer

    def get_queryset(self):
        user = self.request.user
        qs = EscrowTransaction.objects.select_related("contract", "milestone").all()
        if user.role == User.Role.ADMIN or user.is_staff:
            return qs
        return qs.filter(contract__company=user) | qs.filter(contract__mentor=user)
