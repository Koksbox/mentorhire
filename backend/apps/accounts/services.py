from django.db import transaction

from apps.common.exceptions import ApiError

from .models import CompanyProfile, MentorProfile, StudentProfile, User


class AuthError(ApiError):
    pass


@transaction.atomic
def register_user(data):
    role = data["role"]
    if role == User.Role.ADMIN:
        raise AuthError("Роль admin через регистрацию недоступна")
    if User.objects.filter(username=data["username"]).exists():
        raise AuthError("Username already taken")
    user = User.objects.create_user(
        username=data["username"],
        password=data["password"],
        email=data.get("email", ""),
        role=role,
        display_name=data.get("display_name") or data["username"],
    )
    if role == User.Role.COMPANY:
        CompanyProfile.objects.create(
            user=user,
            company_name=data.get("company_name") or f"{user.username} Inc.",
        )
    elif role == User.Role.MENTOR:
        MentorProfile.objects.create(user=user)
    elif role == User.Role.STUDENT:
        StudentProfile.objects.create(user=user)
    return user


def role_profile(user):
    if not user.is_active:
        raise AuthError("Аккаунт заблокирован", status=403)
    if user.role == User.Role.COMPANY:
        return "company", getattr(user, "company_profile", None)
    if user.role == User.Role.MENTOR:
        return "mentor", getattr(user, "mentor_profile", None)
    if user.role == User.Role.STUDENT:
        return "student", getattr(user, "student_profile", None)
    return None, None


def require_profile(user, kind):
    expected = {
        "company": User.Role.COMPANY,
        "mentor": User.Role.MENTOR,
        "student": User.Role.STUDENT,
    }[kind]
    if user.role != expected and not user.is_staff:
        raise AuthError("Профиль этой роли вам недоступен", status=403)
    model = {
        "company": CompanyProfile,
        "mentor": MentorProfile,
        "student": StudentProfile,
    }[kind]
    profile, _ = model.objects.get_or_create(user=user)
    return profile


def admin_users(role=None):
    qs = User.objects.order_by("role", "username")
    if role:
        if role not in User.Role.values:
            raise AuthError("Неизвестная роль")
        qs = qs.filter(role=role)
    return qs[:100]


def toggle_block(actor, pk):
    user = User.objects.filter(pk=pk).first()
    if user is None:
        raise AuthError("Пользователь не найден", status=404)
    if user.id == actor.id:
        raise AuthError("Нельзя заблокировать себя")
    user.is_active = not user.is_active
    user.save(update_fields=["is_active"])
    return user
