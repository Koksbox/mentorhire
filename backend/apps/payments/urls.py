from django.urls import path

from .views import EscrowTransactionListView

urlpatterns = [
    path("escrow/transactions/", EscrowTransactionListView.as_view()),
]
