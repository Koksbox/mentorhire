from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole

from .serializers import FAQItemSerializer, PlatformDocumentSerializer
from .services import (
    create_faq,
    delete_faq,
    documents_for,
    faq_for,
    get_document,
    sign_document,
    update_faq,
)


class DocumentListView(APIView):
    def get(self, request):
        docs = documents_for(request.user, request.query_params)
        return Response(
            PlatformDocumentSerializer(docs, many=True, context={"request": request}).data
        )


class DocumentDetailView(APIView):
    def get(self, request, pk):
        doc = get_document(request.user, pk)
        return Response(PlatformDocumentSerializer(doc, context={"request": request}).data)


class DocumentSignView(APIView):
    def post(self, request, pk):
        doc = get_document(request.user, pk)
        accept = request.data.get("accept", True)
        if isinstance(accept, str):
            accept = accept.lower() in ("1", "true", "yes")
        doc = sign_document(doc, request.user, accept=bool(accept), comment=request.data.get("comment", ""))
        doc = get_document(request.user, doc.pk)
        return Response(PlatformDocumentSerializer(doc, context={"request": request}).data)


class FAQListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        audience = request.query_params.get("audience", "all")
        return Response(FAQItemSerializer(faq_for(audience), many=True).data)


class FAQAdminCreateView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        ser = FAQItemSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        item = create_faq(ser.validated_data)
        return Response(FAQItemSerializer(item).data, status=status.HTTP_201_CREATED)


class FAQAdminDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        ser = FAQItemSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        item = update_faq(pk, ser.validated_data)
        return Response(FAQItemSerializer(item).data)

    def delete(self, request, pk):
        delete_faq(pk)
        return Response(status=status.HTTP_204_NO_CONTENT)
