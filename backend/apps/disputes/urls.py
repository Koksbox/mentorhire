from django.urls import path

from .views import DisputeCreateView, DisputeListView, DisputeResolveView

urlpatterns = [
    path("disputes/", DisputeListView.as_view()),
    path("disputes/open/", DisputeCreateView.as_view()),
    path("disputes/<int:pk>/resolve/", DisputeResolveView.as_view()),
]
