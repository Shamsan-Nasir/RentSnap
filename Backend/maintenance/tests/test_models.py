from datetime import timedelta

from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone

from maintenance.models import Maintenance

from .base import MaintenanceTestDataMixin


class MaintenanceModelTests(
    MaintenanceTestDataMixin,
    TestCase,
):

    def create_record(self, **overrides):

        data = {
            "product": self.product,
            "quantity": 10,
            "reason": "Routine maintenance",
            "initiated_by": self.owner,
        }

        data.update(overrides)

        return Maintenance.objects.create(**data)

    def test_default_status_is_assigned(self):

        record = self.create_record()

        self.assertEqual(
            record.status,
            Maintenance.Status.ASSIGNED,
        )

        self.assertIsNotNone(record.assigned_at)
        self.assertIsNone(record.started_at)
        self.assertIsNone(record.finished_at)
        self.assertIsNone(record.returned_at)

    def test_zero_quantity_is_rejected(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(quantity=0)

    def test_negative_quantity_is_rejected(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(quantity=-5)

    def test_invalid_status_is_rejected(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(status="UNKNOWN")

    def test_assigned_cannot_have_start_timestamp(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(
                    started_at=timezone.now(),
                )

    def test_in_progress_requires_started_at(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(
                    status=Maintenance.Status.IN_PROGRESS,
                )

    def test_finished_requires_timestamps(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(
                    status=Maintenance.Status.FINISHED,
                )

    def test_returned_requires_return_timestamp(self):

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_record(
                    status=Maintenance.Status.RETURNED_TO_STOCK,
                )

    def test_start_cannot_precede_assignment(self):

        record = self.create_record()

        record.status = Maintenance.Status.IN_PROGRESS

        record.started_at = (
            record.assigned_at - timedelta(hours=1)
        )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                record.save(
                    update_fields=[
                        "status",
                        "started_at",
                    ]
                )

    def test_finish_cannot_precede_start(self):

        record = self.create_record()

        record.status = Maintenance.Status.FINISHED

        record.started_at = (
            record.assigned_at + timedelta(hours=2)
        )

        record.finished_at = (
            record.assigned_at + timedelta(hours=1)
        )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                record.save()

    def test_return_cannot_precede_finish(self):

        record = self.create_record()

        record.status = Maintenance.Status.RETURNED_TO_STOCK

        record.started_at = (
            record.assigned_at + timedelta(hours=1)
        )

        record.finished_at = (
            record.assigned_at + timedelta(hours=3)
        )

        record.returned_at = (
            record.assigned_at + timedelta(hours=2)
        )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                record.save()

    def test_valid_cancellation_without_start(self):

        record = self.create_record()

        record.status = Maintenance.Status.RETURNED_TO_STOCK
        record.returned_at = timezone.now()

        record.save(
            update_fields=[
                "status",
                "returned_at",
            ]
        )

        record.refresh_from_db()

        self.assertIsNone(record.started_at)
        self.assertIsNone(record.finished_at)
        self.assertIsNotNone(record.returned_at)

    def test_product_reverse_relationship(self):

        record = self.create_record()

        self.assertTrue(
            self.product.maintenance_records.filter(
                pk=record.pk
            ).exists()
        )