from django.contrib import admin

from .models import ProfileSkill, Skill


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent")
    prepopulated_fields = {"slug": ("name",)}


admin.site.register(ProfileSkill)
