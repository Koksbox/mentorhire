from django.urls import path

from .views import MySkillsView, SkillListView, SkillTreeView

urlpatterns = [
    path("skills/", SkillListView.as_view()),
    path("skills/tree/", SkillTreeView.as_view()),
    path("me/skills/", MySkillsView.as_view()),
]
