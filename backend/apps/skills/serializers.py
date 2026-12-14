from rest_framework import serializers

from .models import ProfileSkill, Skill
from .services import make_slug


class SkillSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)

    class Meta:
        model = Skill
        fields = ("id", "name", "slug", "parent", "description")

    def create(self, validated_data):
        slug = (validated_data.get("slug") or "").strip()
        validated_data["slug"] = slug or make_slug(validated_data["name"])
        return super().create(validated_data)


class ProfileSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.name", read_only=True)

    class Meta:
        model = ProfileSkill
        fields = ("id", "skill", "skill_name", "level", "is_verified", "owner_type")
        read_only_fields = ("is_verified", "owner_type")

