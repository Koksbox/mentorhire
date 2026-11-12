from django.contrib import admin

from .models import DocumentSignature, FAQItem, PlatformDocument


class SignatureInline(admin.TabularInline):
    model = DocumentSignature
    extra = 0


@admin.register(PlatformDocument)
class PlatformDocumentAdmin(admin.ModelAdmin):
    list_display = ("id", "doc_type", "title", "status", "contract", "created_at")
    list_filter = ("doc_type", "status")
    inlines = [SignatureInline]


admin.site.register(DocumentSignature)
admin.site.register(FAQItem)
