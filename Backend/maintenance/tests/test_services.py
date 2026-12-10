from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone

from rest_framework.exceptions import (
    ValidationError,
    NotFound,
)

from maintenance.models import Maintenance

from maintenance.queries import (
    get_maintenance_quantity,
)

from maintenance.services import (
    can_assign_maintenance,
    create_maintenance,
    start_maintenance,
    finish_maintenance,
    return_to_stock,
    get_maintenance_warning,
)

from .base import MaintenanceTestDataMixin


class MaintenanceServiceTests(
    MaintenanceTestDataMixin,
    TestCase,
):

    def create_record(self, quantity=10):

        return create_maintenance(
            shop=self.shop,
            product_id=self.product.pk,
            quantity=quantity,
            reason="Routine repair",
            initiated_by=self.owner,
        )

    def test_create_maintenance(self):

        record = self.create_record(quantity=20)

        self.assertEqual(record.quantity, 20)

        self.assertEqual(
            record.status,
            Maintenance.Status.ASSIGNED,
        )

        self.assertEqual(
            record.initiated_by,
            self.owner,
        )

        self.assertEqual(
            get_maintenance_quantity(self.product),
            20,
        )

    def test_empty_maintenance_quantity(self):

        self.assertEqual(
            get_maintenance_quantity(self.product),
            0,
        )

    def test_multiple_maintenance_records_are_summed(self):

        self.create_record(15)
        self.create_record(20)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            35,
        )

    def test_maintenance_quantity_is_product_specific(self):

        create_maintenance(
            shop=self.other_shop,
            product_id=self.other_product.pk,
            quantity=10,
            reason="Repair",
            initiated_by=self.other_owner,
        )

        self.assertEqual(
            get_maintenance_quantity(self.product),
            0,
        )

    def test_quantity_validation(self):

        self.assertFalse(
            can_assign_maintenance(self.product, 0)
        )

        self.assertFalse(
            can_assign_maintenance(self.product, -1)
        )

        self.assertTrue(
            can_assign_maintenance(self.product, 100)
        )

        self.assertFalse(
            can_assign_maintenance(self.product, 101)
        )

    def test_create_rejects_insufficient_stock(self):

        self.create_record(70)

        with self.assertRaises(ValidationError):
            self.create_record(31)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            70,
        )

    def test_create_rejects_invalid_quantity(self):

        for quantity in (0, -5):

            with self.subTest(quantity=quantity):

                with self.assertRaises(ValidationError):
                    self.create_record(quantity)

    def test_create_rejects_blank_reason(self):

        with self.assertRaises(ValidationError):

            create_maintenance(
                shop=self.shop,
                product_id=self.product.pk,
                quantity=10,
                reason="   ",
                initiated_by=self.owner,
            )

    def test_create_rejects_cross_shop_product(self):

        with self.assertRaises(NotFound):

            create_maintenance(
                shop=self.shop,
                product_id=self.other_product.pk,
                quantity=10,
                reason="Repair",
                initiated_by=self.owner,
            )

    def test_start_maintenance(self):

        record = self.create_record()

        result = start_maintenance(
            self.shop,
            record.pk,
        )

        self.assertEqual(
            result.status,
            Maintenance.Status.IN_PROGRESS,
        )

        self.assertIsNotNone(result.started_at)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            10,
        )

    def test_cannot_start_twice(self):

        record = self.create_record()

        start_maintenance(self.shop, record.pk)

        with self.assertRaises(ValidationError):
            start_maintenance(self.shop, record.pk)

    def test_cannot_finish_before_start(self):

        record = self.create_record()

        with self.assertRaises(ValidationError):
            finish_maintenance(self.shop, record.pk)

    def test_finish_maintenance(self):

        record = self.create_record()

        start_maintenance(self.shop, record.pk)

        result = finish_maintenance(
            self.shop,
            record.pk,
        )

        self.assertEqual(
            result.status,
            Maintenance.Status.FINISHED,
        )

        self.assertIsNotNone(result.finished_at)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            10,
        )

    def test_cannot_finish_twice(self):

        record = self.create_record()

        start_maintenance(self.shop, record.pk)
        finish_maintenance(self.shop, record.pk)

        with self.assertRaises(ValidationError):
            finish_maintenance(self.shop, record.pk)

    def test_completed_maintenance_returns_to_stock(self):

        record = self.create_record(20)

        start_maintenance(self.shop, record.pk)
        finish_maintenance(self.shop, record.pk)

        result = return_to_stock(
            self.shop,
            record.pk,
        )

        self.assertEqual(
            result.status,
            Maintenance.Status.RETURNED_TO_STOCK,
        )

        self.assertIsNotNone(result.returned_at)
        self.assertIsNotNone(result.finished_at)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            0,
        )

        self.product.refresh_from_db()

        self.assertEqual(
            self.product.total_quantity,
            100,
        )

    def test_cancel_assigned_maintenance(self):

        record = self.create_record()

        result = return_to_stock(
            self.shop,
            record.pk,
        )

        self.assertEqual(
            result.status,
            Maintenance.Status.RETURNED_TO_STOCK,
        )

        self.assertIsNone(result.started_at)
        self.assertIsNone(result.finished_at)
        self.assertIsNotNone(result.returned_at)

    def test_interrupt_ongoing_maintenance(self):

        record = self.create_record()

        start_maintenance(self.shop, record.pk)

        result = return_to_stock(
            self.shop,
            record.pk,
        )

        self.assertIsNotNone(result.started_at)
        self.assertIsNone(result.finished_at)
        self.assertIsNotNone(result.returned_at)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            0,
        )

    def test_returned_record_is_terminal(self):

        record = self.create_record()

        return_to_stock(self.shop, record.pk)

        for operation in (
            start_maintenance,
            finish_maintenance,
            return_to_stock,
        ):

            with self.subTest(operation=operation.__name__):

                with self.assertRaises(ValidationError):
                    operation(self.shop, record.pk)

    def test_cross_shop_transitions_are_rejected(self):

        record = self.create_record()

        for operation in (
            start_maintenance,
            finish_maintenance,
            return_to_stock,
        ):

            with self.subTest(operation=operation.__name__):

                with self.assertRaises(NotFound):
                    operation(
                        self.other_shop,
                        record.pk,
                    )

    def test_warning_boundaries(self):

        record = self.create_record()

        now = timezone.now()

        cases = [
            (timedelta(days=5), "NONE"),
            (timedelta(days=7), "NONE"),
            (timedelta(days=7, seconds=1), "SOFT"),
            (timedelta(days=9), "SOFT"),
            (timedelta(days=10), "HARD"),
            (timedelta(days=15), "HARD"),
        ]

        with patch(
            "maintenance.services.timezone.now",
            return_value=now,
        ):

            for age, expected in cases:

                with self.subTest(age=age):

                    record.assigned_at = now - age

                    self.assertEqual(
                        get_maintenance_warning(record),
                        expected,
                    )

    def test_returned_record_has_no_warning(self):

        record = self.create_record()

        record = return_to_stock(
            self.shop,
            record.pk,
        )

        record.assigned_at = (
            timezone.now() - timedelta(days=20)
        )

        self.assertEqual(
            get_maintenance_warning(record),
            "NONE",
        )