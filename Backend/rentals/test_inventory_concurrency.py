
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connections
from django.test import TransactionTestCase, skipUnlessDBFeature
from django.urls import reverse
from django.utils import timezone

from rest_framework.test import APIClient

from inventory.models import Product
from shops.models import Shop

from .models import Customer, Rental
from .services import create_rental, dispatch_rental


User = get_user_model()


class InventoryConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.owner = User.objects.create_user(
            email="inventory-race@example.com",
            password="ExampleSecurePassword123!",
        )

        self.shop = Shop.objects.create(
            name="Concurrency Test Shop",
            owner=self.owner,
        )

        self.customer = Customer.objects.create(
            shop=self.shop,
            name="Test Customer",
            phone="01712345678",
        )

        self.product = Product.objects.create(
            shop=self.shop,
            name="Plastic Chair",
            total_quantity=100,
            daily_rate=Decimal("20.00"),
        )

        self.today = timezone.localdate()

    def run_concurrently(self, actions):
        barrier = Barrier(len(actions))

        def execute(action):
            close_old_connections()

            try:
                client = APIClient()
                client.force_authenticate(user=self.owner)

                barrier.wait(timeout=10)

                return action(client).status_code

            finally:
                connections.close_all()

        with ThreadPoolExecutor(
            max_workers=len(actions)
        ) as pool:

            futures = [
                pool.submit(execute, action)
                for action in actions
            ]

            return [
                future.result(timeout=30)
                for future in futures
            ]

    def make_rental(self, quantity=30):
        return create_rental(
            shop=self.shop,
            customer_id=self.customer.pk,
            start_date=self.today,
            end_date=self.today + timedelta(days=2),
            items=[
                {
                    "product_id": self.product.pk,
                    "quantity": quantity,
                }
            ],
        )
    
    
    @skipUnlessDBFeature("has_select_for_update")
    def test_simultaneous_dispatch(self):
        rental = self.make_rental()

        url = reverse(
            "rental-dispatch",
            args=[rental.pk],
        )

        results = self.run_concurrently([
            lambda client: client.post(
                url,
                format="json",
            ),
            lambda client: client.post(
                url,
                format="json",
            ),
        ])

        self.assertEqual(
            sorted(results),
            [200, 400],
        )

        rental.refresh_from_db()

        self.assertEqual(
            rental.status,
            Rental.Status.ACTIVE,
        )


    @skipUnlessDBFeature("has_select_for_update")
    def test_simultaneous_returns(self):
        rental = self.make_rental()

        dispatch_rental(
            shop=self.shop,
            rental_id=rental.pk,
        )

        item = rental.items.get()

        url = reverse(
            "rental-return",
            args=[rental.pk],
        )

        def return_items(client, quantity):
            return client.post(
                url,
                {
                    "items": [
                        {
                            "rental_item_id": item.pk,
                            "returned_quantity": quantity,
                        }
                    ]
                },
                format="json",
            )

        results = self.run_concurrently([
            lambda client: return_items(client, 20),
            lambda client: return_items(client, 30),
        ])

        self.assertEqual(results[1], 200)

        self.assertIn(
            results[0],
            [200, 400],
        )

        item.refresh_from_db()

        self.assertEqual(
            item.returned_quantity,
            30,
        )

    
    @skipUnlessDBFeature("has_select_for_update")
    def test_stock_reduction_vs_booking(self):

        product_url = reverse(
            "product-detail",
            args=[self.product.pk],
        )

        booking_url = reverse("rental-create")

        payload = {
            "customer_id": self.customer.pk,
            "start_date": self.today.isoformat(),
            "end_date": self.today.isoformat(),
            "items": [
                {
                    "product_id": self.product.pk,
                    "quantity": 60,
                }
            ],
        }

        results = self.run_concurrently([
            lambda client: client.patch(
                product_url,
                {"total_quantity": 50},
                format="json",
            ),
            lambda client: client.post(
                booking_url,
                payload,
                format="json",
            ),
        ])

        self.product.refresh_from_db()

        if results[0] == 200:
            self.assertEqual(results[1], 400)

            self.assertEqual(
                self.product.total_quantity,
                50,
            )

            self.assertEqual(
                Rental.objects.count(),
                0,
            )

        else:
            self.assertEqual(results[0], 400)
            self.assertEqual(results[1], 201)

            self.assertEqual(
                self.product.total_quantity,
                100,
            )

            self.assertEqual(
                Rental.objects.count(),
                1,
            )
