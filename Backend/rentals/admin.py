
from django.contrib import admin

from core.admin import ReadOnlyModelAdmin

from .models import Customer, Rental, RentalItem


@admin.register(Customer)
class CustomerAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "shop",
        "name",
        "phone",
    )

    search_fields = (
        "name",
        "phone",
    )

    list_select_related = ("shop",)


@admin.register(Rental)
class RentalAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "shop",
        "customer",
        "status",
        "start_date",
        "end_date",
    )

    list_filter = ("status",)

    search_fields = (
        "customer__name",
        "customer__phone",
    )

    list_select_related = (
        "shop",
        "customer",
    )


@admin.register(RentalItem)
class RentalItemAdmin(ReadOnlyModelAdmin):

    list_display = (
        "id",
        "rental",
        "product",
        "quantity",
        "returned_quantity",
        "daily_rate_snapshot",
    )

    list_select_related = (
        "rental",
        "product",
    )
