from rest_framework import serializers

from .models import ProfileSkill, Skill


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ("id", "name", "slug", "parent", "description")


class ProfileSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.name", read_only=True)

    class Meta:
        model = ProfileSkill
        fields = ("id", "skill", "skill_name", "level", "is_verified", "owner_type")
        read_only_fields = ("is_verified", "owner_type")

