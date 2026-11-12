from django.urls import path

from .views import (
    ApplicationListView,
    ApplyContractView,
    ContractDetailView,
    ContractListView,
    EnrollmentDetailView,
    EnrollmentHireView,
    EnrollmentListView,
    MilestoneApproveView,
    MilestoneListView,
    MilestoneSubmitView,
    SelectMentorView,
    SelectStudentView,
    TaskCreateView,
    TaskUpdateView,
    TrainingRequestDetailView,
    TrainingRequestListCreateView,
)

urlpatterns = [
    path("training-requests/", TrainingRequestListCreateView.as_view()),
    path("training-requests/<int:pk>/", TrainingRequestDetailView.as_view()),
    path("training-requests/<int:pk>/select-mentor/", SelectMentorView.as_view()),
    path("contracts/", ContractListView.as_view()),
    path("contracts/<int:pk>/", ContractDetailView.as_view()),
    path("contracts/<int:pk>/milestones/", MilestoneListView.as_view()),
    path("contracts/<int:pk>/apply/", ApplyContractView.as_view()),
    path("contracts/<int:pk>/select-student/", SelectStudentView.as_view()),
    path("contracts/<int:pk>/applications/", ApplicationListView.as_view()),
    path("milestones/<int:pk>/submit/", MilestoneSubmitView.as_view()),
    path("milestones/<int:pk>/approve/", MilestoneApproveView.as_view()),
    path("enrollments/", EnrollmentListView.as_view()),
    path("enrollments/<int:pk>/", EnrollmentDetailView.as_view()),
    path("enrollments/<int:pk>/hire/", EnrollmentHireView.as_view()),
    path("enrollments/<int:pk>/tasks/", TaskCreateView.as_view()),
    path("tasks/<int:pk>/", TaskUpdateView.as_view()),
]
