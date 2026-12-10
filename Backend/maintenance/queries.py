from django.db.models import Sum

from .models import Maintenance


def get_maintenance_quantity(product) -> int:

    result = (
        Maintenance.objects
        .filter(product=product)
        .exclude(
            status=Maintenance.Status.RETURNED_TO_STOCK
        )
        .aggregate(
            total=Sum("quantity", default=0)
        )
    )

    return result["total"]