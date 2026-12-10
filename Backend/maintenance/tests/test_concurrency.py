from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import (
    close_old_connections,
    connections,
)

from django.test import (
    TransactionTestCase,
    skipUnlessDBFeature,
)

from django.utils import timezone

from rest_framework.exceptions import ValidationError

from inventory.services import (
    minimum_required_stock,
)

from maintenance.models import Maintenance

from maintenance.queries import (
    get_maintenance_quantity,
)

from maintenance.services import (
    create_maintenance,
    start_maintenance,
    return_to_stock,
)

from rentals.models import Rental

from rentals.services import create_rental

from .base import MaintenanceTestDataMixin


@skipUnlessDBFeature("has_select_for_update")
class MaintenanceConcurrencyTests(
    MaintenanceTestDataMixin,
    TransactionTestCase,
):

    def run_simultaneously(self, first, second):

        barrier = Barrier(2)

        def worker(operation):

            close_old_connections()

            try:
                barrier.wait(timeout=10)

                try:
                    operation()

                    return "SUCCESS"

                except ValidationError:
                    return "REJECTED"

            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:

            future_one = executor.submit(
                worker,
                first,
            )

            future_two = executor.submit(
                worker,
                second,
            )

            return [
                future_one.result(timeout=30),
                future_two.result(timeout=30),
            ]

    def assign_maintenance(self, quantity):

        return create_maintenance(
            shop=self.shop,
            product_id=self.product.pk,
            quantity=quantity,
            reason="Concurrent maintenance",
            initiated_by=self.owner,
        )

    def test_simultaneous_maintenance_assignments(self):

        results = self.run_simultaneously(
            lambda: self.assign_maintenance(60),
            lambda: self.assign_maintenance(60),
        )

        self.assertCountEqual(
            results,
            ["SUCCESS", "REJECTED"],
        )

        self.assertEqual(
            get_maintenance_quantity(self.product),
            60,
        )

        self.assertEqual(
            Maintenance.objects.filter(
                product=self.product
            ).count(),
            1,
        )

    def test_maintenance_and_booking_compete_for_stock(self):

        today = timezone.localdate()

        def book_rental():

            return create_rental(
                shop=self.shop,
                customer_id=self.customer.pk,
                start_date=today,
                end_date=today,
                items=[
                    {
                        "product_id": self.product.pk,
                        "quantity": 60,
                    }
                ],
            )

        results = self.run_simultaneously(
            lambda: self.assign_maintenance(60),
            book_rental,
        )

        self.assertCountEqual(
            results,
            ["SUCCESS", "REJECTED"],
        )

        self.assertEqual(
            minimum_required_stock(self.product),
            60,
        )

        successful_records = (
            Maintenance.objects.filter(
                product=self.product
            ).count()
            +
            Rental.objects.filter(
                shop=self.shop
            ).count()
        )

        self.assertEqual(
            successful_records,
            1,
        )

    def test_simultaneous_start_requests(self):

        record = self.assign_maintenance(20)

        results = self.run_simultaneously(
            lambda: start_maintenance(
                self.shop,
                record.pk,
            ),
            lambda: start_maintenance(
                self.shop,
                record.pk,
            ),
        )

        self.assertCountEqual(
            results,
            ["SUCCESS", "REJECTED"],
        )

        record.refresh_from_db()

        self.assertEqual(
            record.status,
            Maintenance.Status.IN_PROGRESS,
        )

        self.assertIsNotNone(
            record.started_at
        )

        self.assertEqual(
            get_maintenance_quantity(self.product),
            20,
        )

    def test_simultaneous_return_requests(self):

        record = self.assign_maintenance(30)

        results = self.run_simultaneously(
            lambda: return_to_stock(
                self.shop,
                record.pk,
            ),
            lambda: return_to_stock(
                self.shop,
                record.pk,
            ),
        )

        self.assertCountEqual(
            results,
            ["SUCCESS", "REJECTED"],
        )

        record.refresh_from_db()

        self.assertEqual(
            record.status,
            Maintenance.Status.RETURNED_TO_STOCK,
        )

        self.assertEqual(
            get_maintenance_quantity(self.product),
            0,
        )

        self.product.refresh_from_db()

        self.assertEqual(
            self.product.total_quantity,
            100,
        )