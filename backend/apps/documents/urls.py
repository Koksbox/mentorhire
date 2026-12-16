from django.urls import path

from .views import (
    DocumentDetailView,
    DocumentListView,
    DocumentSignView,
    FAQAdminCreateView,
    FAQAdminDetailView,
    FAQListView,
)

urlpatterns = [
    path("documents/", DocumentListView.as_view()),
    path("documents/<int:pk>/", DocumentDetailView.as_view()),
    path("documents/<int:pk>/sign/", DocumentSignView.as_view()),
    path("faq/", FAQListView.as_view()),
    path("faq/admin/", FAQAdminCreateView.as_view()),
    path("faq/<int:pk>/", FAQAdminDetailView.as_view()),
]
