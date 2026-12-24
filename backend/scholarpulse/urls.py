from django.contrib import admin
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.urls import include, path


def health(request):
    """Lightweight liveness probe for Docker, previews and uptime checks."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("health", health),
    path("health/", health),
    path("admin/", admin.site.urls),
    path("api/", include("api.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
