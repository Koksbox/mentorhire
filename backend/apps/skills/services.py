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
