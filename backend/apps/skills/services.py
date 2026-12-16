import uuid

from django.utils.text import slugify

from apps.common.exceptions import ApiError

from .models import ProfileSkill, Skill


def get_skill_with_ancestors(skill: Skill) -> set[int]:
    ids = {skill.id}
    current = skill
    while current.parent_id:
        current = current.parent
        ids.add(current.id)
    return ids


def get_skill_family_ids(skill: Skill) -> set[int]:
    """Skill + ancestors + direct children (adjacent tech)."""
    ids = get_skill_with_ancestors(skill)
    ids.update(skill.children.values_list("id", flat=True))
    return ids


def make_slug(name: str) -> str:
    base = slugify(name) or f"skill-{uuid.uuid4().hex[:8]}"
    slug = base
    n = 2
    while Skill.objects.filter(slug=slug).exists():
        slug = f"{base}-{n}"
        n += 1
    return slug


def build_skill_tree():
    roots = Skill.objects.filter(parent__isnull=True).prefetch_related("children__children")
    def serialize(node):
        return {
            "id": node.id,
            "name": node.name,
            "slug": node.slug,
            "children": [serialize(c) for c in node.children.all()],
        }

    return [serialize(r) for r in roots]


def skills_queryset():
    return Skill.objects.select_related("parent").all()


def create_skill(data):
    payload = dict(data)
    slug = (payload.get("slug") or "").strip()
    payload["slug"] = slug or make_slug(payload["name"])
    return Skill.objects.create(**payload)


def update_skill(skill, data):
    for key, value in data.items():
        setattr(skill, key, value)
    if not (skill.slug or "").strip():
        skill.slug = make_slug(skill.name)
    skill.save()
    return skill


def delete_skill(pk):
    skill = Skill.objects.filter(pk=pk).first()
    if skill is None:
        raise ApiError("Навык не найден", status=404)
    if skill.children.exists() or skill.profile_links.exists():
        raise ApiError("Навык связан с профилями или имеет дочерние — удаление запрещено")
    skill.delete()


def my_skills(user):
    return ProfileSkill.objects.filter(user=user).select_related("skill")


def attach_profile_skill(user, skill, level):
    if user.role not in ("mentor", "student"):
        raise ApiError("Навыки профиля доступны ментору и студенту", status=403)
    if ProfileSkill.objects.filter(user=user, skill=skill).exists():
        raise ApiError("Этот навык уже есть в профиле")
    owner = (
        ProfileSkill.OwnerType.MENTOR
        if user.role == "mentor"
        else ProfileSkill.OwnerType.STUDENT
    )
    return ProfileSkill.objects.create(
        user=user,
        skill=skill,
        level=level,
        owner_type=owner,
    )


def delete_my_skill(user, pk):
    link = ProfileSkill.objects.filter(pk=pk, user=user).first()
    if link is None:
        raise ApiError("Навык не найден", status=404)
    link.delete()
