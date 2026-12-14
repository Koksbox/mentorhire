from django.conf import settings
from rest_framework import serializers

from apps.skills.models import ProfileSkill, Skill

from .models import (
    ContractMilestone,
    Enrollment,
    StudentApplication,
    Task,
    TaskFeedback,
    TrainingContract,
    TrainingRequest,
)


class TrainingRequestSerializer(serializers.ModelSerializer):
    skill_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    skill_levels = serializers.DictField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    required_skills = serializers.SerializerMethodField()

    class Meta:
        model = TrainingRequest
        fields = (
            "id",
            "company",
            "title",
            "description",
            "budget",
            "deadline",
            "headcount",
            "status",
            "created_at",
            "role_to_train",
            "domain",
            "employee_type",
            "entry_level",
            "target_level",
            "skills_focus",
            "success_criteria",
            "skill_ids",
            "skill_levels",
            "required_skills",
        )
        read_only_fields = ("company", "status", "created_at")


    def get_required_skills(self, obj):
        return [
            {"skill_id": ps.skill_id, "name": ps.skill.name, "level": ps.level}
            for ps in obj.required_skills.select_related("skill")
        ]

    def create(self, validated_data):
        skill_ids = validated_data.pop("skill_ids", [])
        skill_levels = validated_data.pop("skill_levels", {})
        request_obj = TrainingRequest.objects.create(
            company=self.context["request"].user,
            **validated_data,
        )
        for sid in skill_ids:
            level = int(skill_levels.get(str(sid), skill_levels.get(sid, 3)))
            if Skill.objects.filter(pk=sid).exists():
                ProfileSkill.objects.create(
                    training_request=request_obj,
                    skill_id=sid,
                    level=level,
                    owner_type=ProfileSkill.OwnerType.REQUEST,
                )
        return request_obj

    def update(self, instance, validated_data):
        skill_ids = validated_data.pop("skill_ids", None)
        skill_levels = validated_data.pop("skill_levels", {})
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if skill_ids is not None:
            instance.required_skills.all().delete()
            for sid in skill_ids:
                level = int(skill_levels.get(str(sid), skill_levels.get(sid, 3)))
                if Skill.objects.filter(pk=sid).exists():
                    ProfileSkill.objects.create(
                        training_request=instance,
                        skill_id=sid,
                        level=level,
                        owner_type=ProfileSkill.OwnerType.REQUEST,
                    )
        return instance


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContractMilestone
        fields = (
            "id",
            "contract",
            "order",
            "title",
            "amount",
            "criteria",
            "status",
            "due_date",
            "submitted_at",
            "approved_at",
        )
        read_only_fields = ("status", "submitted_at", "approved_at")


class TrainingContractSerializer(serializers.ModelSerializer):
    milestones = MilestoneSerializer(many=True, read_only=True)
    mentor_name = serializers.CharField(source="mentor.display_name", read_only=True)
    company_name = serializers.CharField(source="company.display_name", read_only=True)
    request_title = serializers.CharField(source="request.title", read_only=True)
    escrow_status = serializers.SerializerMethodField()
    escrow_held = serializers.SerializerMethodField()

    class Meta:
        model = TrainingContract
        fields = (
            "id",
            "request",
            "request_title",
            "company",
            "company_name",
            "mentor",
            "mentor_name",
            "total_amount",
            "platform_fee_rate",
            "status",
            "created_at",
            "activated_at",
            "completed_at",
            "milestones",
            "escrow_status",
            "escrow_held",
        )
        read_only_fields = fields

    def get_escrow_status(self, obj):
        if hasattr(obj, "escrow"):
            return obj.escrow.status
        return None

    def get_escrow_held(self, obj):
        if hasattr(obj, "escrow"):
            return str(obj.escrow.held_amount)
        return "0"


class StudentApplicationSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.display_name", read_only=True)
    contract_title = serializers.CharField(source="contract.request.title", read_only=True)
    company_name = serializers.CharField(source="contract.company.display_name", read_only=True)
    mentor_name = serializers.CharField(source="contract.mentor.display_name", read_only=True)

    class Meta:
        model = StudentApplication
        fields = (
            "id",
            "contract",
            "contract_title",
            "company_name",
            "mentor_name",
            "student",
            "student_name",
            "cover_letter",
            "status",
            "applied_at",
            "selected_by_mentor",
        )
        read_only_fields = ("student", "status", "applied_at", "selected_by_mentor")


class TaskFeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskFeedback
        fields = ("id", "student_submission", "mentor_comment", "reviewed_at")


class TaskSerializer(serializers.ModelSerializer):
    feedback = TaskFeedbackSerializer(read_only=True)

    class Meta:
        model = Task
        fields = (
            "id",
            "enrollment",
            "title",
            "description",
            "due_date",
            "status",
            "created_at",
            "feedback",
        )
        read_only_fields = ("created_at",)


class EnrollmentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.display_name", read_only=True)
    mentor_name = serializers.CharField(source="mentor.display_name", read_only=True)
    company_name = serializers.CharField(source="contract.company.display_name", read_only=True)
    request_title = serializers.CharField(source="contract.request.title", read_only=True)
    tasks = TaskSerializer(many=True, read_only=True)
    task_progress = serializers.SerializerMethodField()
    milestones = serializers.SerializerMethodField()

    class Meta:
        model = Enrollment
        fields = (
            "id",
            "contract",
            "student",
            "student_name",
            "mentor",
            "mentor_name",
            "company_name",
            "request_title",
            "started_at",
            "status",
            "hire_status",
            "progress_note",
            "company_note",
            "tasks",
            "task_progress",
            "milestones",
        )
        read_only_fields = ("started_at", "mentor", "student", "contract")

    def get_task_progress(self, obj):
        return obj.task_progress

    def get_milestones(self, obj):
        return [
            {
                "id": m.id,
                "order": m.order,
                "title": m.title,
                "status": m.status,
                "amount": str(m.amount),
            }
            for m in obj.contract.milestones.all()
        ]

