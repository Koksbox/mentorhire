from django.urls import path

from .views import MySkillDeleteView, MySkillsView, SkillDetailView, SkillListView, SkillTreeView

urlpatterns = [
    path("skills/", SkillListView.as_view()),
    path("skills/tree/", SkillTreeView.as_view()),
    path("skills/<int:pk>/", SkillDetailView.as_view()),
    path("me/skills/", MySkillsView.as_view()),
    path("me/skills/<int:pk>/", MySkillDeleteView.as_view()),
]
