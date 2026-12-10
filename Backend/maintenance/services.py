from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from datetime import timedelta

from rest_framework.exceptions import ValidationError, NotFound

from .queries import get_maintenance_quantity

from inventory.models import Product
from inventory.services import minimum_required_stock

from .models import Maintenance

 
 


def can_assign_maintenance(product, quantity) -> bool:

    if quantity <= 0:
        return False

    required_quantity = minimum_required_stock(product)

    available_quantity = max(
        0,
        product.total_quantity - required_quantity
    )

    return quantity <= available_quantity
@transaction.atomic
def create_maintenance(
    shop,
    product_id,
    quantity,
    reason,
    initiated_by,
):

    product = (
        Product.objects
        .select_for_update()
        .filter(
            pk=product_id,
            shop=shop,
        )
        .first()
    )

    if product is None:
        raise NotFound("Product not found.")

    if quantity <= 0:
        raise ValidationError({
            "quantity": "Quantity must be greater than zero."
        })

    reason = reason.strip()

    if not reason:
        raise ValidationError({
            "reason": "Maintenance reason is required."
        })

    if not can_assign_maintenance(product, quantity):
        raise ValidationError({
            "quantity": (
                "Insufficient available stock for maintenance."
            )
        })

    maintenance = Maintenance.objects.create(
        product=product,
        quantity=quantity,
        reason=reason,
        initiated_by=initiated_by,
    )

    return maintenance

def get_maintenance_warning(maintenance) -> str:

    if maintenance.status == Maintenance.Status.RETURNED_TO_STOCK:
        return "NONE"

    elapsed_time = timezone.now() - maintenance.assigned_at

    if elapsed_time >= timedelta(days=10):
        return "HARD"

    if elapsed_time > timedelta(days=7):
        return "SOFT"

    return "NONE"


def _get_locked_maintenance(shop, maintenance_id):

    maintenance = (
        Maintenance.objects
        .select_for_update(of=("self",))
        .filter(
            pk=maintenance_id,
            product__shop=shop,
        )
        .first()
    )

    if maintenance is None:
        raise NotFound("Maintenance record not found.")

    return maintenance


@transaction.atomic
def start_maintenance(shop, maintenance_id):

    maintenance = _get_locked_maintenance(
        shop=shop,
        maintenance_id=maintenance_id,
    )

    if maintenance.status != Maintenance.Status.ASSIGNED:
        raise ValidationError({
            "status": "Only assigned maintenance can be started."
        })

    maintenance.status = Maintenance.Status.IN_PROGRESS
    maintenance.started_at = timezone.now()

    maintenance.save(
        update_fields=["status", "started_at"]
    )

    return maintenance


@transaction.atomic
def finish_maintenance(shop, maintenance_id):

    maintenance = _get_locked_maintenance(
        shop=shop,
        maintenance_id=maintenance_id,
    )

    if maintenance.status != Maintenance.Status.IN_PROGRESS:
        raise ValidationError({
            "status": "Only maintenance in progress can be finished."
        })

    maintenance.status = Maintenance.Status.FINISHED
    maintenance.finished_at = timezone.now()

    maintenance.save(
        update_fields=["status", "finished_at"]
    )

    return maintenance

@transaction.atomic
def return_to_stock(shop, maintenance_id):

    maintenance = _get_locked_maintenance(
        shop=shop,
        maintenance_id=maintenance_id,
    )

    allowed_statuses = [
        Maintenance.Status.ASSIGNED,
        Maintenance.Status.IN_PROGRESS,
        Maintenance.Status.FINISHED,
    ]

    if maintenance.status not in allowed_statuses:
        raise ValidationError({
            "status": "This maintenance record cannot be returned to stock."
        })

    product = (
        Product.objects
        .select_for_update()
        .filter(
            pk=maintenance.product_id,
            shop=shop,
        )
        .first()
    )

    if product is None:
        raise NotFound("Product not found.")

    maintenance.status = Maintenance.Status.RETURNED_TO_STOCK
    maintenance.returned_at = timezone.now()

    maintenance.save(
        update_fields=["status", "returned_at"]
    )

    return maintenance