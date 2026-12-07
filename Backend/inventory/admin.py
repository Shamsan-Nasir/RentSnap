
from django.contrib import admin

from core.admin import ReadOnlyModelAdmin

from .models import Product


@admin.register(Product)
class ProductAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "shop",
        "name",
        "total_quantity",
        "daily_rate",
        "is_active",
    )

    list_filter = ("is_active",)

    search_fields = (
        "name",
        "shop__name",
    )

    list_select_related = ("shop",)
