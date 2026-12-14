from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole

from .models import ProfileSkill, Skill
from .serializers import ProfileSkillSerializer, SkillSerializer
from .services import build_skill_tree


class SkillListView(generics.ListCreateAPIView):
    queryset = Skill.objects.select_related("parent").all()
    serializer_class = SkillSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminRole()]
        return [permissions.AllowAny()]


class SkillDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Skill.objects.all()
    serializer_class = SkillSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def destroy(self, request, *args, **kwargs):
        skill = self.get_object()
        if skill.children.exists() or skill.profile_links.exists():
            return Response(
                {"detail": "Навык связан с профилями или имеет дочерние — удаление запрещено"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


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


class MySkillDeleteView(generics.DestroyAPIView):
    serializer_class = ProfileSkillSerializer

    def get_queryset(self):
        return ProfileSkill.objects.filter(user=self.request.user)
