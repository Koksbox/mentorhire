from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole

from .serializers import ProfileSkillSerializer, SkillSerializer
from .services import (
    attach_profile_skill,
    build_skill_tree,
    create_skill,
    delete_my_skill,
    delete_skill,
    my_skills,
    skills_queryset,
    update_skill,
)


class SkillListView(generics.ListCreateAPIView):
    serializer_class = SkillSerializer

    def get_queryset(self):
        return skills_queryset()

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminRole()]
        return [permissions.AllowAny()]

    def perform_create(self, serializer):
        serializer.instance = create_skill(serializer.validated_data)


class SkillDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SkillSerializer

    def get_queryset(self):
        return skills_queryset()

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def perform_update(self, serializer):
        serializer.instance = update_skill(serializer.instance, serializer.validated_data)

    def destroy(self, request, *args, **kwargs):
        delete_skill(kwargs["pk"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class SkillTreeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(build_skill_tree())


class MySkillsView(generics.ListCreateAPIView):
    serializer_class = ProfileSkillSerializer

    def get_queryset(self):
        return my_skills(self.request.user)

    def perform_create(self, serializer):
        link = attach_profile_skill(
            self.request.user,
            serializer.validated_data["skill"],
            serializer.validated_data["level"],
        )
        serializer.instance = link


class MySkillDeleteView(generics.DestroyAPIView):
    serializer_class = ProfileSkillSerializer

    def get_queryset(self):
        return my_skills(self.request.user)

    def destroy(self, request, *args, **kwargs):
        delete_my_skill(request.user, kwargs["pk"])
        return Response(status=status.HTTP_204_NO_CONTENT)
