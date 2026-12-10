from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from drf_spectacular.utils import extend_schema

from shops.permissions import IsShopOwner, IsShopMember
from shops.services import get_user_shop

from .models import Maintenance

from .serializers import (
    MaintenanceCreateSerializer,
    MaintenanceReadSerializer,
)

from .services import (
    create_maintenance,
    start_maintenance,
    finish_maintenance,
    return_to_stock,
)

class MaintenanceListCreateView(generics.ListAPIView):

    serializer_class = MaintenanceReadSerializer

    filterset_fields = [
        "status",
        "product",
    ]

    search_fields = [
        "product__name",
        "reason",
    ]

    ordering_fields = [
        "assigned_at",
        "quantity",
        "started_at",
        "finished_at",
        "returned_at",
    ]

    ordering = ["-assigned_at", "-id"]

    def get_permissions(self):

        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                IsShopOwner(),
            ]

        return [
            IsAuthenticated(),
            IsShopMember(),
        ]

    def get_queryset(self):

        shop = get_user_shop(self.request.user)

        return (
            Maintenance.objects
            .filter(product__shop=shop)
            .select_related(
                "product",
                "initiated_by",
            )
            .order_by("-assigned_at", "-id")
        )

    @extend_schema(
        request=MaintenanceCreateSerializer,
        responses={201: MaintenanceReadSerializer},
    )
    def post(self, request):

        serializer = MaintenanceCreateSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        shop = get_user_shop(request.user)

        maintenance = create_maintenance(
            shop=shop,
            initiated_by=request.user,
            **serializer.validated_data,
        )

        return Response(
            MaintenanceReadSerializer(maintenance).data,
            status=status.HTTP_201_CREATED,
        )
        
class MaintenanceDetailView(generics.RetrieveAPIView):

    serializer_class = MaintenanceReadSerializer

    permission_classes = [
        IsAuthenticated,
        IsShopMember,
    ]

    filter_backends = []

    def get_queryset(self):

        shop = get_user_shop(self.request.user)

        return (
            Maintenance.objects
            .filter(product__shop=shop)
            .select_related(
                "product",
                "initiated_by",
            )
        )
        
class MaintenanceStartView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsShopMember,
    ]

    @extend_schema(
        request=None,
        responses={200: MaintenanceReadSerializer},
    )
    def post(self, request, pk):

        shop = get_user_shop(request.user)

        maintenance = start_maintenance(
            shop=shop,
            maintenance_id=pk,
        )

        return Response(
            MaintenanceReadSerializer(maintenance).data,
            status=status.HTTP_200_OK,
        )
class MaintenanceFinishView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsShopMember,
    ]

    @extend_schema(
        request=None,
        responses={200: MaintenanceReadSerializer},
    )
    def post(self, request, pk):

        shop = get_user_shop(request.user)

        maintenance = finish_maintenance(
            shop=shop,
            maintenance_id=pk,
        )

        return Response(
            MaintenanceReadSerializer(maintenance).data,
            status=status.HTTP_200_OK,
        )

class MaintenanceReturnView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsShopOwner,
    ]

    @extend_schema(
        request=None,
        responses={200: MaintenanceReadSerializer},
    )
    def post(self, request, pk):

        shop = get_user_shop(request.user)

        maintenance = return_to_stock(
            shop=shop,
            maintenance_id=pk,
        )

        return Response(
            MaintenanceReadSerializer(maintenance).data,
            status=status.HTTP_200_OK,
        )