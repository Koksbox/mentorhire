"""Transparent mentor/student matching with score + human-readable explanation."""

from __future__ import annotations

from dataclasses import dataclass
from math import log1p

from django.contrib.auth import get_user_model

from apps.accounts.models import MentorProfile, StudentProfile
from apps.contracts.models import TrainingRequest
from apps.skills.models import ProfileSkill
from apps.skills.services import get_skill_family_ids

User = get_user_model()

W_STACK = 0.45
W_DOMAIN = 0.15
W_LEVEL = 0.10
W_EXPERIENCE = 0.15
W_REPUTATION = 0.15


@dataclass
class MatchResult:
    mentor_id: int
    score: float
    explanation: str
    mentor_name: str
    remaining_capacity: int
    rating: float
    details: dict


def _required_skills(request: TrainingRequest) -> list[ProfileSkill]:
    return list(
        ProfileSkill.objects.filter(
            training_request=request,
            owner_type=ProfileSkill.OwnerType.REQUEST,
        ).select_related("skill")
    )


def _mentor_skills_map(mentor: User) -> dict[int, int]:
    return {
        ps.skill_id: ps.level
        for ps in ProfileSkill.objects.filter(
            user=mentor, owner_type=ProfileSkill.OwnerType.MENTOR
        )
    }


def stack_match(required: list[ProfileSkill], mentor_levels: dict[int, int]) -> tuple[float, list[str], list[str]]:
    if not required:
        return 1.0, [], []

    covered_names: list[str] = []
    partial_names: list[str] = []
    total = 0.0

    for req in required:
        weight = 1.0
        level = mentor_levels.get(req.skill_id)
        if level is not None and level >= req.level:
            total += weight
            covered_names.append(req.skill.name)
            continue

        family = get_skill_family_ids(req.skill) - {req.skill_id}
        best_adj = 0.0
        adj_name = None
        for sid in family:
            ml = mentor_levels.get(sid)
            if ml is not None and ml >= max(1, req.level - 1):
                best_adj = 0.5
                adj_name = req.skill.name
                break
        if best_adj:
            total += best_adj * weight
            partial_names.append(adj_name or req.skill.name)

    return total / len(required), covered_names, partial_names


def _domain_match(request_domain: str, mentor_domain: str) -> float:
    if not request_domain or not mentor_domain:
        return 0.6
    if request_domain == mentor_domain:
        return 1.0
    if "fullstack" in (request_domain, mentor_domain) and mentor_domain in (
        "backend",
        "frontend",
        "fullstack",
    ):
        return 0.75
    return 0.25


def _level_fit(request: TrainingRequest, profile: MentorProfile) -> float:
    """Company wants entry→target; mentor must cover that band."""
    entry = request.entry_level or 1
    target = request.target_level or 3
    if profile.student_min_level <= entry and profile.outcome_level >= target:
        return 1.0
    if profile.student_min_level <= entry + 1 and profile.outcome_level >= target - 1:
        return 0.7
    return 0.35


def score_mentor_for_request(request: TrainingRequest, mentor: User) -> MatchResult | None:
    if mentor.role != User.Role.MENTOR or not hasattr(mentor, "mentor_profile"):
        return None
    profile: MentorProfile = mentor.mentor_profile
    remaining = profile.remaining_capacity
    if remaining <= 0:
        return MatchResult(
            mentor_id=mentor.id,
            score=0.0,
            explanation="Совпадение 0%: ментор полностью загружен (ёмкость исчерпана).",
            mentor_name=str(mentor),
            remaining_capacity=0,
            rating=float(profile.rating),
            details={"capacity_blocked": True},
        )

    required = _required_skills(request)
    mentor_levels = _mentor_skills_map(mentor)
    stack, covered, partial = stack_match(required, mentor_levels)
    domain = _domain_match(request.domain or "", profile.domain or "")
    level = _level_fit(request, profile)

    experience = min(1.0, profile.experience_years / 5.0) * 0.6 + min(
        1.0, profile.completed_contracts / 5.0
    ) * 0.4
    reputation = float(profile.rating) / 5.0 * (log1p(profile.completed_contracts) / log1p(10))
    reputation = min(1.0, reputation)

    score = (
        W_STACK * stack
        + W_DOMAIN * domain
        + W_LEVEL * level
        + W_EXPERIENCE * experience
        + W_REPUTATION * reputation
    )
    pct = round(score * 100)

    parts = [f"Совпадение {pct}%"]
    if profile.domain:
        parts.append(f"сфера ментора: {profile.get_domain_display()}")
    if request.domain and domain >= 0.75:
        parts.append("сфера совпадает с запросом компании")
    elif request.domain:
        parts.append("сфера частично пересекается")
    if covered:
        parts.append(f"владеет {', '.join(covered)}")
    if partial:
        parts.append(f"смежные навыки: {', '.join(partial)}")
    parts.append(
        f"берёт уровни {profile.student_min_level}–{profile.student_max_level}, "
        f"доводит до {profile.outcome_level}"
    )
    if profile.who_i_seek:
        parts.append(f"ищет: {profile.who_i_seek[:80]}")
    parts.append(f"свободен для {remaining} студент(ов)")

    return MatchResult(
        mentor_id=mentor.id,
        score=round(score, 4),
        explanation="; ".join(parts) + ".",
        mentor_name=str(mentor),
        remaining_capacity=remaining,
        rating=float(profile.rating),
        details={
            "stack": round(stack, 4),
            "domain": round(domain, 4),
            "level": round(level, 4),
            "experience": round(experience, 4),
            "reputation": round(reputation, 4),
            "covered": covered,
            "partial": partial,
            "mentor_domain": profile.domain,
            "who_i_seek": profile.who_i_seek,
            "outcome_level": profile.outcome_level,
            "specializations": profile.specializations,
        },
    )


def match_mentors(request: TrainingRequest, limit: int = 10) -> list[dict]:
    mentors = User.objects.filter(role=User.Role.MENTOR).select_related("mentor_profile")
    results = []
    for m in mentors:
        r = score_mentor_for_request(request, m)
        if r and r.score > 0:
            results.append(
                {
                    "mentor_id": r.mentor_id,
                    "mentor_name": r.mentor_name,
                    "score": r.score,
                    "score_pct": round(r.score * 100),
                    "explanation": r.explanation,
                    "remaining_capacity": r.remaining_capacity,
                    "rating": r.rating,
                    "details": r.details,
                }
            )
    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:limit]


def match_students_for_contract(contract, limit: int = 20) -> list[dict]:
    """Mentor → student: skill gap + domain + level band + format."""
    request = contract.request
    required = _required_skills(request)
    req_map = {ps.skill_id: ps.level for ps in required}
    mentor = contract.mentor
    mp = getattr(mentor, "mentor_profile", None)
    mentor_format = getattr(mp, "format", "online")
    mentor_domain = getattr(mp, "domain", "") or ""
    min_lvl = getattr(mp, "student_min_level", 1)
    max_lvl = getattr(mp, "student_max_level", 5)

    students = User.objects.filter(role=User.Role.STUDENT).select_related("student_profile")
    out = []
    for s in students:
        if not hasattr(s, "student_profile"):
            continue
        if contract.enrollments.filter(student=s).exists():
            continue
        sp: StudentProfile = s.student_profile
        student_levels = {
            ps.skill_id: ps.level
            for ps in ProfileSkill.objects.filter(
                user=s, owner_type=ProfileSkill.OwnerType.STUDENT
            )
        }
        if req_map:
            fit_sum = 0.0
            for sid, need in req_map.items():
                have = student_levels.get(sid, 0)
                if have >= need:
                    fit_sum += 0.7
                else:
                    fit_sum += have / max(need, 1)
            skill_gap_fit = fit_sum / len(req_map)
        else:
            skill_gap_fit = 0.5

        learning = float(sp.learning_score)
        fmt = 1.0 if sp.format == mentor_format or sp.format in ("hybrid",) or mentor_format == "hybrid" else 0.4
        domain = _domain_match(sp.target_domain or "", mentor_domain or request.domain or "")
        # Student current level should fall into mentor's intake band
        if min_lvl <= sp.current_level <= max_lvl:
            level_band = 1.0
        elif abs(sp.current_level - min_lvl) <= 1 or abs(sp.current_level - max_lvl) <= 1:
            level_band = 0.6
        else:
            level_band = 0.25
        # Desired level should be reachable by mentor outcome
        outcome = getattr(mp, "outcome_level", 3)
        ambition = 1.0 if sp.desired_level <= outcome + 1 else 0.5

        score = (
            0.35 * skill_gap_fit
            + 0.2 * domain
            + 0.15 * level_band
            + 0.1 * ambition
            + 0.12 * learning
            + 0.08 * fmt
        )
        out.append(
            {
                "student_id": s.id,
                "student_name": str(s),
                "score": round(score, 4),
                "score_pct": round(score * 100),
                "explanation": (
                    f"Совпадение {round(score * 100)}%: сфера «{sp.get_target_domain_display()}», "
                    f"уровень {sp.current_level}→{sp.desired_level}; "
                    f"близость к стеку {round(skill_gap_fit * 100)}%; "
                    f"цель — {sp.target_role or sp.goal or 'не указана'}."
                ),
                "goal": sp.goal,
                "target_role": sp.target_role,
                "target_domain": sp.target_domain,
                "current_level": sp.current_level,
                "desired_level": sp.desired_level,
                "skills_have": sp.skills_have,
                "skills_want": sp.skills_want,
                "city": sp.city,
                "format": sp.format,
                "status": sp.status,
            }
        )
    out.sort(key=lambda x: x["score"], reverse=True)
    return out[:limit]
