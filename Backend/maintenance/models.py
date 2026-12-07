from django.conf import settings
from django.db import models
from django.db.models import Q, F
from django.core.validators import MinValueValidator


class Maintenance(models.Model):

    class Status(models.TextChoices):
        ASSIGNED = "ASSIGNED", "Assigned"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        FINISHED = "FINISHED", "Finished"
        RETURNED_TO_STOCK = "RETURNED_TO_STOCK", "Returned to Stock"

    product = models.ForeignKey(
        "inventory.Product",
        on_delete=models.PROTECT,
        related_name="maintenance_records",
    )

    quantity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
    )

    reason = models.TextField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ASSIGNED,
    )

    initiated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="initiated_maintenance_records",
    )

    assigned_at = models.DateTimeField(
        auto_now_add=True,
    )

    started_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    finished_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    returned_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        indexes = [
            models.Index(
                fields=["product", "status"],
                name="maint_product_status_idx",
            ),
        ]

        constraints = [

            # 1. Quantity must be greater than zero.
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="maint_quantity_positive",
            ),

            # 2. Status must be valid.
            models.CheckConstraint(
                condition=Q(
                    status__in=[
                        "ASSIGNED",
                        "IN_PROGRESS",
                        "FINISHED",
                        "RETURNED_TO_STOCK",
                    ]
                ),
                name="maint_valid_status",
            ),

            # 3. Status and timestamps must be consistent.
            models.CheckConstraint(
                condition=(
                    Q(
                        status="ASSIGNED",
                        started_at__isnull=True,
                        finished_at__isnull=True,
                        returned_at__isnull=True,
                    )
                    |
                    Q(
                        status="IN_PROGRESS",
                        started_at__isnull=False,
                        finished_at__isnull=True,
                        returned_at__isnull=True,
                    )
                    |
                    Q(
                        status="FINISHED",
                        started_at__isnull=False,
                        finished_at__isnull=False,
                        returned_at__isnull=True,
                    )
                    |
                    (
                        Q(
                            status="RETURNED_TO_STOCK",
                            returned_at__isnull=False,
                        )
                        &
                        (
                            Q(finished_at__isnull=True)
                            |
                            Q(started_at__isnull=False)
                        )
                    )
                ),
                name="maint_status_timestamp_valid",
            ),

            # 4. Maintenance cannot start before assignment.
            models.CheckConstraint(
                condition=(
                    Q(started_at__isnull=True)
                    |
                    Q(started_at__gte=F("assigned_at"))
                ),
                name="maint_start_after_assignment",
            ),

            # 5. Maintenance cannot finish before starting.
            models.CheckConstraint(
                condition=(
                    Q(finished_at__isnull=True)
                    |
                    Q(
                        started_at__isnull=False,
                        finished_at__gte=F("started_at"),
                    )
                ),
                name="maint_finish_after_start",
            ),

            # 6. Return cannot occur before assignment.
            models.CheckConstraint(
                condition=(
                    Q(returned_at__isnull=True)
                    |
                    Q(returned_at__gte=F("assigned_at"))
                ),
                name="maint_return_after_assignment",
            ),

            # 7. Return cannot occur before starting,
            # if maintenance was started.
            models.CheckConstraint(
                condition=(
                    Q(returned_at__isnull=True)
                    |
                    Q(started_at__isnull=True)
                    |
                    Q(returned_at__gte=F("started_at"))
                ),
                name="maint_return_after_start",
            ),

            # 8. Return cannot occur before finishing,
            # if maintenance was finished.
            models.CheckConstraint(
                condition=(
                    Q(returned_at__isnull=True)
                    |
                    Q(finished_at__isnull=True)
                    |
                    Q(returned_at__gte=F("finished_at"))
                ),
                name="maint_return_after_finish",
            ),
        ]

    def __str__(self):
        return (
            f"{self.product.name} - "
            f"{self.quantity} - "
            f"{self.status}"
        )