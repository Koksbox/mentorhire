from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ProfileSkill, Skill
from .serializers import ProfileSkillSerializer, SkillSerializer
from .services import build_skill_tree


class SkillListView(generics.ListAPIView):
    queryset = Skill.objects.select_related("parent").all()
    serializer_class = SkillSerializer
    permission_classes = [permissions.AllowAny]


class SkillTreeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(build_skill_tree())


class MySkillsView(generics.ListCreateAPIView):
    serializer_class = ProfileSkillSerializer

    def get_queryset(self):
        return ProfileSkill.objects.filter(user=self.request.user).select_related("skill")

    def perform_create(self, serializer):
        owner = (
            ProfileSkill.OwnerType.MENTOR
            if self.request.user.role == "mentor"
            else ProfileSkill.OwnerType.STUDENT
        )
        serializer.save(user=self.request.user, owner_type=owner)
