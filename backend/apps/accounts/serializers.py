from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from .models import CompanyProfile, MentorProfile, StudentProfile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "role", "display_name", "first_name", "last_name")
        read_only_fields = fields


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "role", "display_name", "is_active", "date_joined")
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=6)
    email = serializers.EmailField(required=False, allow_blank=True)
    role = serializers.ChoiceField(
        choices=[c for c in User.Role.choices if c[0] != User.Role.ADMIN]
    )
    display_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    company_name = serializers.CharField(max_length=200, required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Username already taken")
        return value

    @transaction.atomic
    def create(self, validated_data):
        role = validated_data["role"]
        user = User.objects.create_user(
            username=validated_data["username"],
            password=validated_data["password"],
            email=validated_data.get("email", ""),
            role=role,
            display_name=validated_data.get("display_name") or validated_data["username"],
        )
        if role == User.Role.COMPANY:
            CompanyProfile.objects.create(
                user=user,
                company_name=validated_data.get("company_name") or f"{user.username} Inc.",
            )
        elif role == User.Role.MENTOR:
            MentorProfile.objects.create(user=user)
        elif role == User.Role.STUDENT:
            StudentProfile.objects.create(user=user)
        return user


class MentorProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    remaining_capacity = serializers.IntegerField(read_only=True)
    active_enrollments_count = serializers.IntegerField(read_only=True)
    domain_label = serializers.CharField(source="get_domain_display", read_only=True)

    class Meta:
        model = MentorProfile
        fields = (
            "id",
            "user",
            "bio",
            "experience_years",
            "format",
            "city",
            "capacity",
            "rating",
            "portfolio_url",
            "completed_contracts",
            "remaining_capacity",
            "active_enrollments_count",
            "domain",
            "domain_label",
            "industries",
            "specializations",
            "current_role",
            "languages",
            "who_i_seek",
            "student_min_level",
            "student_max_level",
            "outcome_level",
            "prepares_for_roles",
            "teaching_approach",
            "looking_for_companies",
        )


class CompanyProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    industry_label = serializers.CharField(source="get_industry_display", read_only=True)
    primary_domain_label = serializers.CharField(source="get_primary_domain_display", read_only=True)
    employee_type_label = serializers.CharField(source="get_employee_type_display", read_only=True)

    class Meta:
        model = CompanyProfile
        fields = (
            "id",
            "user",
            "company_name",
            "description",
            "what_we_do",
            "industry",
            "industry_label",
            "company_size",
            "website",
            "city",
            "primary_domain",
            "primary_domain_label",
            "roles_to_train",
            "employee_type",
            "employee_type_label",
            "skills_looking_for",
            "entry_level",
            "target_level",
            "training_goals",
            "hire_after_training",
            "preferred_mentor_profile",
        )


class StudentProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    target_domain_label = serializers.CharField(source="get_target_domain_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = StudentProfile
        fields = (
            "id",
            "user",
            "bio",
            "goal",
            "city",
            "format",
            "learning_score",
            "status",
            "status_label",
            "education",
            "experience_summary",
            "target_domain",
            "target_domain_label",
            "target_role",
            "current_level",
            "desired_level",
            "skills_have",
            "skills_want",
            "looking_for_mentor_in",
            "availability_hours",
            "languages",
            "motivation",
        )
        read_only_fields = ("learning_score",)
