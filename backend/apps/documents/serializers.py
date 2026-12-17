from rest_framework import serializers

from .models import DocumentSignature, FAQItem, PlatformDocument
from .services import _can_sign_now, _sign_wait_reason


class DocumentSignatureSerializer(serializers.ModelSerializer):
    signer_name = serializers.CharField(source="signer.display_name", read_only=True)

    class Meta:
        model = DocumentSignature
        fields = (
            "id",
            "signer",
            "signer_name",
            "party_role",
            "sign_order",
            "status",
            "comment",
            "signed_at",
        )


class PlatformDocumentSerializer(serializers.ModelSerializer):
    signatures = DocumentSignatureSerializer(many=True, read_only=True)
    doc_type_label = serializers.CharField(source="get_doc_type_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    my_signature = serializers.SerializerMethodField()

    class Meta:
        model = PlatformDocument
        fields = (
            "id",
            "doc_type",
            "doc_type_label",
            "title",
            "body",
            "status",
            "status_label",
            "contract",
            "enrollment",
            "milestone",
            "created_at",
            "updated_at",
            "signed_at",
            "signatures",
            "my_signature",
        )

    def get_my_signature(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        sig = next((s for s in obj.signatures.all() if s.signer_id == request.user.id), None)
        if not sig:
            return None
        data = DocumentSignatureSerializer(sig).data
        data["can_sign"] = _can_sign_now(obj, sig)
        data["wait_reason"] = _sign_wait_reason(obj, sig)
        return data


class FAQItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQItem
        fields = ("id", "audience", "category", "question", "answer", "order", "is_published")
