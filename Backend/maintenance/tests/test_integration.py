from datetime import timedelta

from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework.exceptions import ValidationError

from inventory.services import (
    available_quantity,
    minimum_required_stock,
)

from rentals.models import Rental, RentalItem

from rentals.services import (
    create_rental,
    dispatch_rental,
)

from maintenance.models import Maintenance

from maintenance.queries import (
    get_maintenance_quantity,
)

from maintenance.services import (
    create_maintenance,
    start_maintenance,
    finish_maintenance,
    return_to_stock,
    can_assign_maintenance,
)

from .base import MaintenanceTestDataMixin


class MaintenanceIntegrationTests(
    MaintenanceTestDataMixin,
    APITestCase,
):

    def setUp(self):

        super().setUp()

        self.today = timezone.localdate()

        self.client.force_authenticate(
            user=self.owner
        )

    def assign_maintenance(self, quantity):

        return create_maintenance(
            shop=self.shop,
            product_id=self.product.pk,
            quantity=quantity,
            reason="Repair",
            initiated_by=self.owner,
        )

    def book_rental(
        self,
        quantity,
        start_date=None,
        end_date=None,
    ):

        if start_date is None:
            start_date = self.today

        if end_date is None:
            end_date = start_date

        return create_rental(
            shop=self.shop,
            customer_id=self.customer.pk,
            start_date=start_date,
            end_date=end_date,
            items=[
                {
                    "product_id": self.product.pk,
                    "quantity": quantity,
                }
            ],
        )

    def test_maintenance_reduces_availability(self):

        self.assign_maintenance(30)

        available = available_quantity(
            self.product,
            self.today,
            self.today,
        )

        self.assertEqual(available, 70)

    def test_maintenance_blocks_future_dates(self):

        self.assign_maintenance(30)

        future_date = (
            self.today + timedelta(days=30)
        )

        available = available_quantity(
            self.product,
            future_date,
            future_date,
        )

        self.assertEqual(available, 70)

    def test_existing_rental_reduces_maintenance_capacity(self):

        self.book_rental(70)

        self.assertTrue(
            can_assign_maintenance(
                self.product,
                30,
            )
        )

        self.assertFalse(
            can_assign_maintenance(
                self.product,
                31,
            )
        )

    def test_future_booking_beyond_ten_days_is_protected(self):

        future_date = (
            self.today + timedelta(days=15)
        )

        self.book_rental(
            quantity=90,
            start_date=future_date,
            end_date=future_date,
        )

        with self.assertRaises(ValidationError):
            self.assign_maintenance(11)

        record = self.assign_maintenance(10)

        self.assertEqual(record.quantity, 10)

    def test_rental_cannot_book_maintenance_stock(self):

        self.assign_maintenance(40)

        with self.assertRaises(ValidationError):
            self.book_rental(61)

        self.assertFalse(
            Rental.objects.filter(
                shop=self.shop
            ).exists()
        )

    def test_rental_can_book_remaining_stock(self):

        self.assign_maintenance(40)

        rental = self.book_rental(60)

        self.assertEqual(
            rental.status,
            Rental.Status.BOOKED,
        )

    def test_finishing_does_not_release_stock(self):

        record = self.assign_maintenance(30)

        start_maintenance(self.shop, record.pk)
        finish_maintenance(self.shop, record.pk)

        available = available_quantity(
            self.product,
            self.today,
            self.today,
        )

        self.assertEqual(available, 70)

    def test_return_restores_booking_availability(self):

        record = self.assign_maintenance(30)

        return_to_stock(
            self.shop,
            record.pk,
        )

        available = available_quantity(
            self.product,
            self.today,
            self.today,
        )

        self.assertEqual(available, 100)

        self.product.refresh_from_db()

        self.assertEqual(
            self.product.total_quantity,
            100,
        )

    def test_minimum_stock_includes_maintenance(self):

        self.book_rental(60)
        self.assign_maintenance(25)

        self.assertEqual(
            minimum_required_stock(self.product),
            85,
        )

    def test_no_double_maintenance_deduction(self):

        self.book_rental(50)
        self.assign_maintenance(20)

        self.assertTrue(
            can_assign_maintenance(
                self.product,
                30,
            )
        )

        self.assertFalse(
            can_assign_maintenance(
                self.product,
                31,
            )
        )

    def test_stock_reduction_below_commitments_is_rejected(self):

        self.book_rental(60)
        self.assign_maintenance(25)

        response = self.client.patch(
            reverse(
                "product-detail",
                args=[self.product.pk],
            ),
            {"total_quantity": 84},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.product.refresh_from_db()

        self.assertEqual(
            self.product.total_quantity,
            100,
        )

    def test_stock_reduction_to_exact_minimum_is_allowed(self):

        self.book_rental(60)
        self.assign_maintenance(25)

        response = self.client.patch(
            reverse(
                "product-detail",
                args=[self.product.pk],
            ),
            {"total_quantity": 85},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.product.refresh_from_db()

        self.assertEqual(
            self.product.total_quantity,
            85,
        )

    def test_active_rental_blocks_maintenance(self):

        rental = self.book_rental(80)

        dispatch_rental(
            self.shop,
            rental.pk,
        )

        with self.assertRaises(ValidationError):
            self.assign_maintenance(21)

        self.assign_maintenance(20)

        self.assertEqual(
            get_maintenance_quantity(self.product),
            20,
        )

    def test_dispatch_with_maintenance_and_sufficient_stock(self):

        self.assign_maintenance(30)

        rental = self.book_rental(70)

        rental = dispatch_rental(
            self.shop,
            rental.pk,
        )

        self.assertEqual(
            rental.status,
            Rental.Status.ACTIVE,
        )

    def test_dispatch_rejects_physically_unavailable_stock(self):

        self.assign_maintenance(40)

        # Deliberately simulate inconsistent legacy data
        # by bypassing the normal booking service.

        rental = Rental.objects.create(
            shop=self.shop,
            customer=self.customer,
            start_date=self.today,
            end_date=self.today,
            status=Rental.Status.BOOKED,
        )

        RentalItem.objects.create(
            rental=rental,
            product=self.product,
            quantity=70,
            daily_rate_snapshot=self.product.daily_rate,
        )

        with self.assertRaises(ValidationError):

            dispatch_rental(
                self.shop,
                rental.pk,
            )

        rental.refresh_from_db()

        self.assertEqual(
            rental.status,
            Rental.Status.BOOKED,
        )