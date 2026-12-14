import uuid

from django.utils.text import slugify

from .models import Skill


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
