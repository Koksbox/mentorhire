from django.urls import path

from .views import ContractStudentPoolView, TrainingRequestMatchView

urlpatterns = [
    path("training-requests/<int:pk>/match/", TrainingRequestMatchView.as_view()),
    path("contracts/<int:pk>/student-pool/", ContractStudentPoolView.as_view()),
]
