from django.contrib import admin

from core.admin import ReadOnlyModelAdmin

from .models import Maintenance


@admin.register(Maintenance)
class MaintenanceAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "product",
        "shop_name",
        "quantity",
        "status",
        "initiated_by",
        "assigned_at",
        "returned_at",
    )

    list_filter = (
        "status",
        "assigned_at",
        "returned_at",
    )

    search_fields = (
        "product__name",
        "product__shop__name",
        "reason",
        "initiated_by__email",
    )

    list_select_related = (
        "product__shop",
        "initiated_by",
    )

    ordering = ("-assigned_at", "-id")

    date_hierarchy = "assigned_at"

    @admin.display(
        description="Shop",
        ordering="product__shop__name",
    )
    def shop_name(self, obj):
        return obj.product.shop.name