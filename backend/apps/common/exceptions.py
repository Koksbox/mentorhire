from rest_framework.response import Response
from rest_framework.views import exception_handler


class ApiError(Exception):
    status = 400

    def __init__(self, detail, status=None):
        super().__init__(detail)
        self.detail = str(detail)
        if status is not None:
            self.status = status


def api_exception_handler(exc, context):
    if isinstance(exc, ApiError):
        if exc.status == 403 and exc.detail == "":
            return Response(status=403)
        return Response({"detail": exc.detail}, status=exc.status)

    response = exception_handler(exc, context)
    if response is None:
        return None
    response.data = {"detail": _flatten(response.data)}
    return response


def _flatten(data):
    if isinstance(data, list):
        return "; ".join(_flatten(item) for item in data if item is not None)
    if isinstance(data, dict):
        if set(data.keys()) == {"detail"}:
            return _flatten(data["detail"])
        parts = []
        for key, value in data.items():
            text = _flatten(value)
            parts.append(text if key == "detail" else f"{key}: {text}")
        return "; ".join(parts)
    return str(data)
