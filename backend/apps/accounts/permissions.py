from rest_framework.permissions import BasePermission

from .models import User


class IsRole(BasePermission):
    role = None

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == self.role
        )


class IsCompany(IsRole):
    role = User.Role.COMPANY


class IsMentor(IsRole):
    role = User.Role.MENTOR


class IsStudent(IsRole):
    role = User.Role.STUDENT


class IsAdminRole(IsRole):
    role = User.Role.ADMIN

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == User.Role.ADMIN or request.user.is_staff)
        )
