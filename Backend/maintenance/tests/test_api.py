from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from maintenance.models import Maintenance
from maintenance.services import (
    create_maintenance,
    start_maintenance,
)

from .base import MaintenanceTestDataMixin


class MaintenanceAPITests(
    MaintenanceTestDataMixin,
    APITestCase,
):

    def setUp(self):

        super().setUp()

        self.client.force_authenticate(
            user=self.owner
        )

        self.list_url = reverse(
            "maintenance-list-create"
        )

    def create_record(self, quantity=10):

        return create_maintenance(
            shop=self.shop,
            product_id=self.product.pk,
            quantity=quantity,
            reason="Routine repair",
            initiated_by=self.owner,
        )

    def test_unauthenticated_request_is_rejected(self):

        self.client.force_authenticate(user=None)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_owner_can_create_maintenance(self):

        response = self.client.post(
            self.list_url,
            {
                "product_id": self.product.pk,
                "quantity": 15,
                "reason": "Repainting",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            response.data["status"],
            "ASSIGNED",
        )

        self.assertEqual(
            response.data["initiated_by"],
            self.owner.pk,
        )

        self.assertTrue(
            response.data["blocks_stock"]
        )

        self.assertIsNone(
            response.data["outcome"]
        )

    def test_staff_cannot_create_maintenance(self):

        self.client.force_authenticate(
            user=self.staff
        )

        response = self.client.post(
            self.list_url,
            {
                "product_id": self.product.pk,
                "quantity": 10,
                "reason": "Repair",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertEqual(
            Maintenance.objects.count(),
            0,
        )

    def test_staff_can_list_maintenance(self):

        self.create_record()

        self.client.force_authenticate(
            user=self.staff
        )

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["count"],
            1,
        )

    def test_list_is_shop_scoped(self):

        self.create_record()

        create_maintenance(
            shop=self.other_shop,
            product_id=self.other_product.pk,
            quantity=5,
            reason="Other shop repair",
            initiated_by=self.other_owner,
        )

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["count"],
            1,
        )

        self.assertEqual(
            response.data["results"][0]["product_id"],
            self.product.pk,
        )

    def test_owner_can_retrieve_details(self):

        record = self.create_record()

        response = self.client.get(
            reverse(
                "maintenance-detail",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["id"],
            record.pk,
        )

        self.assertEqual(
            response.data["product_name"],
            self.product.name,
        )

    def test_cross_shop_detail_returns_404(self):

        record = self.create_record()

        self.client.force_authenticate(
            user=self.other_owner
        )

        response = self.client.get(
            reverse(
                "maintenance-detail",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_cross_shop_creation_returns_404(self):

        response = self.client.post(
            self.list_url,
            {
                "product_id": self.other_product.pk,
                "quantity": 5,
                "reason": "Repair",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_invalid_creation_data(self):

        invalid_payloads = [
            {
                "product_id": self.product.pk,
                "quantity": 0,
                "reason": "Repair",
            },
            {
                "product_id": self.product.pk,
                "quantity": -1,
                "reason": "Repair",
            },
            {
                "product_id": self.product.pk,
                "quantity": 10,
                "reason": "   ",
            },
            {
                "quantity": 10,
                "reason": "Repair",
            },
        ]

        for payload in invalid_payloads:

            with self.subTest(payload=payload):

                response = self.client.post(
                    self.list_url,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

    def test_client_cannot_override_protected_fields(self):

        response = self.client.post(
            self.list_url,
            {
                "product_id": self.product.pk,
                "quantity": 10,
                "reason": "Repair",
                "status": "RETURNED_TO_STOCK",
                "initiated_by": self.other_owner.pk,
                "shop": self.other_shop.pk,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        record = Maintenance.objects.get(
            pk=response.data["id"]
        )

        self.assertEqual(
            record.status,
            Maintenance.Status.ASSIGNED,
        )

        self.assertEqual(
            record.initiated_by,
            self.owner,
        )

        self.assertEqual(
            record.product.shop,
            self.shop,
        )

    def test_staff_can_start_and_finish(self):

        record = self.create_record()

        self.client.force_authenticate(
            user=self.staff
        )

        response = self.client.post(
            reverse(
                "maintenance-start",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["status"],
            "IN_PROGRESS",
        )

        response = self.client.post(
            reverse(
                "maintenance-finish",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["status"],
            "FINISHED",
        )

        self.assertTrue(
            response.data["blocks_stock"]
        )

    def test_staff_cannot_return_stock(self):

        record = self.create_record()

        self.client.force_authenticate(
            user=self.staff
        )

        response = self.client.post(
            reverse(
                "maintenance-return",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_owner_can_return_stock(self):

        record = self.create_record()

        response = self.client.post(
            reverse(
                "maintenance-return",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["status"],
            "RETURNED_TO_STOCK",
        )

        self.assertFalse(
            response.data["blocks_stock"]
        )

        self.assertEqual(
            response.data["outcome"],
            "CANCELLED",
        )

    def test_invalid_transition_returns_400(self):

        record = self.create_record()

        response = self.client.post(
            reverse(
                "maintenance-finish",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_cross_shop_actions_return_404(self):

        record = self.create_record()

        self.client.force_authenticate(
            user=self.other_owner
        )

        for endpoint in (
            "maintenance-start",
            "maintenance-finish",
            "maintenance-return",
        ):

            with self.subTest(endpoint=endpoint):

                response = self.client.post(
                    reverse(
                        endpoint,
                        args=[record.pk],
                    )
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_404_NOT_FOUND,
                )

    def test_direct_update_is_not_allowed(self):

        record = self.create_record()

        response = self.client.patch(
            reverse(
                "maintenance-detail",
                args=[record.pk],
            ),
            {"quantity": 50},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def test_delete_is_not_allowed(self):

        record = self.create_record()

        response = self.client.delete(
            reverse(
                "maintenance-detail",
                args=[record.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def test_status_filter(self):

        self.create_record()

        second = self.create_record()

        start_maintenance(
            self.shop,
            second.pk,
        )

        response = self.client.get(
            self.list_url,
            {"status": "IN_PROGRESS"},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["count"],
            1,
        )

        self.assertEqual(
            response.data["results"][0]["id"],
            second.pk,
        )

    def test_search_by_product_name(self):

        self.create_record()

        response = self.client.get(
            self.list_url,
            {"search": "Chair"},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["count"],
            1,
        )

    def test_ordering_by_quantity(self):

        self.create_record(10)
        self.create_record(30)

        response = self.client.get(
            self.list_url,
            {"ordering": "-quantity"},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        quantities = [
            item["quantity"]
            for item in response.data["results"]
        ]

        self.assertEqual(
            quantities,
            [30, 10],
        )

    def test_pagination(self):

        for _ in range(21):
            self.create_record(1)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["count"],
            21,
        )

        self.assertEqual(
            len(response.data["results"]),
            20,
        )

        self.assertIsNotNone(
            response.data["next"]
        )