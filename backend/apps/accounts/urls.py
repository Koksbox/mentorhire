from django.urls import path

from .views import (
    AnalyticsAdminView,
    AnalyticsCompanyView,
    AnalyticsGmvView,
    AnalyticsLedgerView,
    AnalyticsMentorView,
    CompanyProfileUpdateView,
    MeView,
    MentorProfileUpdateView,
    MetaChoicesView,
    RegisterView,
    StudentProfileUpdateView,
    ReviewListCreateView,
    UserBlockView,
    UserListView,
)

urlpatterns = [
    path("auth/register/", RegisterView.as_view()),
    path("me/", MeView.as_view()),
    path("meta/choices/", MetaChoicesView.as_view()),
    path("profiles/mentor/", MentorProfileUpdateView.as_view()),
    path("profiles/company/", CompanyProfileUpdateView.as_view()),
    path("profiles/student/", StudentProfileUpdateView.as_view()),
    path("users/", UserListView.as_view()),
    path("users/<int:pk>/block/", UserBlockView.as_view()),
    path("users/<int:pk>/reviews/", ReviewListCreateView.as_view()),
    path("analytics/admin/", AnalyticsAdminView.as_view()),
    path("analytics/company/", AnalyticsCompanyView.as_view()),
    path("analytics/mentor/", AnalyticsMentorView.as_view()),
    path("analytics/gmv/", AnalyticsGmvView.as_view()),
    path("analytics/ledger/", AnalyticsLedgerView.as_view()),
]
