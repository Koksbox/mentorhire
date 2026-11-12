from django.db.models import Q
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsAdminRole

from .models import FAQItem, PlatformDocument
from .serializers import FAQItemSerializer, PlatformDocumentSerializer
from .services import sign_document


class DocumentListView(APIView):
    def get(self, request):
        user = request.user
        qs = PlatformDocument.objects.prefetch_related("signatures", "signatures__signer")
        if user.role == User.Role.ADMIN or user.is_staff:
            docs = qs.all()
        else:
            docs = qs.filter(
                Q(signatures__signer=user)
                | Q(contract__company=user)
                | Q(contract__mentor=user)
                | Q(enrollment__student=user)
            ).distinct()

        doc_type = request.query_params.get("type")
        doc_status = request.query_params.get("status")
        if doc_type:
            docs = docs.filter(doc_type=doc_type)
        if doc_status:
            docs = docs.filter(status=doc_status)
        if request.query_params.get("pending_me") == "1":
            docs = docs.filter(
                signatures__signer=user,
                signatures__status="pending",
            ).distinct()

        return Response(PlatformDocumentSerializer(docs[:100], many=True, context={"request": request}).data)


class DocumentDetailView(APIView):
    def get(self, request, pk):
        try:
            doc = PlatformDocument.objects.prefetch_related("signatures", "signatures__signer").get(pk=pk)
        except PlatformDocument.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)
        if not self._can_view(request.user, doc):
            return Response({"detail": "Forbidden"}, status=403)
        return Response(PlatformDocumentSerializer(doc, context={"request": request}).data)

    @staticmethod
    def _can_view(user, doc):
        if user.role == User.Role.ADMIN or user.is_staff:
            return True
        if doc.signatures.filter(signer=user).exists():
            return True
        if doc.contract_id and user.id in (doc.contract.company_id, doc.contract.mentor_id):
            return True
        if doc.enrollment_id and doc.enrollment.student_id == user.id:
            return True
        return False


class DocumentSignView(APIView):
    def post(self, request, pk):
        try:
            doc = PlatformDocument.objects.prefetch_related("signatures").get(pk=pk)
        except PlatformDocument.DoesNotExist:
            return Response({"detail": "Not found"}, status=404)

        accept = request.data.get("accept", True)
        if isinstance(accept, str):
            accept = accept.lower() in ("1", "true", "yes")
        comment = request.data.get("comment", "")
        try:
            doc = sign_document(doc, request.user, accept=bool(accept), comment=comment)
        except PermissionError as e:
            return Response({"detail": str(e)}, status=403)
        except ValueError as e:
            return Response({"detail": str(e)}, status=400)

        doc = PlatformDocument.objects.prefetch_related("signatures", "signatures__signer").get(pk=doc.pk)
        return Response(PlatformDocumentSerializer(doc, context={"request": request}).data)


class FAQListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        audience = request.query_params.get("audience", "all")
        qs = FAQItem.objects.filter(is_published=True)
        if audience and audience != "all":
            qs = qs.filter(Q(audience=audience) | Q(audience=FAQItem.Audience.ALL))
        return Response(FAQItemSerializer(qs, many=True).data)


class FAQAdminCreateView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        ser = FAQItemSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        item = FAQItem.objects.create(**ser.validated_data, is_published=True)
        return Response(FAQItemSerializer(item).data, status=status.HTTP_201_CREATED)
