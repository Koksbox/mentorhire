from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import CompanyProfile, MentorProfile, StudentProfile, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    list_display = ("username", "email", "role", "is_staff")
    fieldsets = DjangoUserAdmin.fieldsets + (
        ("MentorHire", {"fields": ("role", "display_name")}),
    )
    add_fieldsets = DjangoUserAdmin.add_fieldsets + (
        ("MentorHire", {"fields": ("role", "display_name")}),
    )


admin.site.register(CompanyProfile)
admin.site.register(MentorProfile)
admin.site.register(StudentProfile)
