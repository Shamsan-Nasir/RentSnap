
from django.contrib import admin

from core.admin import ReadOnlyModelAdmin

from .models import Shop, ShopStaff


@admin.register(Shop)
class ShopAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "name",
        "owner",
        "created_at",
    )

    search_fields = (
        "name",
        "owner__email",
    )

    list_select_related = ("owner",)


@admin.register(ShopStaff)
class ShopStaffAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "shop",
        "user",
        "added_at",
    )

    list_select_related = (
        "shop",
        "user",
    )
