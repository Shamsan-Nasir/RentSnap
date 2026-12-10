from rest_framework import serializers

from .models import Maintenance
from .services import get_maintenance_warning


class MaintenanceCreateSerializer(serializers.Serializer):

    product_id = serializers.IntegerField(min_value=1)

    quantity = serializers.IntegerField(
        min_value=1,
        max_value=2147483647,
    )

    reason = serializers.CharField(
        allow_blank=False,
        trim_whitespace=True,
    )
    
    
class MaintenanceReadSerializer(serializers.ModelSerializer):

    product_id = serializers.IntegerField(
        read_only=True,
    )

    product_name = serializers.CharField(
        source="product.name",
        read_only=True,
    )

    initiated_by_email = serializers.EmailField(
        source="initiated_by.email",
        read_only=True,
        allow_null=True,
    )

    warning = serializers.SerializerMethodField()

    blocks_stock = serializers.SerializerMethodField()

    outcome = serializers.SerializerMethodField()

    class Meta:
        model = Maintenance

        fields = [
            "id",
            "product_id",
            "product_name",
            "quantity",
            "reason",
            "status",
            "initiated_by",
            "initiated_by_email",
            "assigned_at",
            "started_at",
            "finished_at",
            "returned_at",
            "warning",
            "blocks_stock",
            "outcome",
        ]

        read_only_fields = fields

    def get_warning(self, obj) -> str:
        return get_maintenance_warning(obj)

    def get_blocks_stock(self, obj) -> bool:
        return (
            obj.status
            != Maintenance.Status.RETURNED_TO_STOCK
        )

    def get_outcome(self, obj) -> str | None:

        if obj.status != Maintenance.Status.RETURNED_TO_STOCK:
            return None

        if obj.finished_at is not None:
            return "COMPLETED"

        if obj.started_at is not None:
            return "INTERRUPTED"

        return "CANCELLED"    