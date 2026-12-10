from django.urls import path

from .views import (
    MaintenanceListCreateView,
    MaintenanceDetailView,
    MaintenanceStartView,
    MaintenanceFinishView,
    MaintenanceReturnView,
)


urlpatterns = [
    path(
        "",
        MaintenanceListCreateView.as_view(),
        name="maintenance-list-create",
    ),

    path(
        "<int:pk>/",
        MaintenanceDetailView.as_view(),
        name="maintenance-detail",
    ),

    path(
        "<int:pk>/start/",
        MaintenanceStartView.as_view(),
        name="maintenance-start",
    ),

    path(
        "<int:pk>/finish/",
        MaintenanceFinishView.as_view(),
        name="maintenance-finish",
    ),

    path(
        "<int:pk>/return/",
        MaintenanceReturnView.as_view(),
        name="maintenance-return",
    ),
]