from decimal import Decimal

from django.contrib.auth import get_user_model

from shops.models import Shop, ShopStaff
from inventory.models import Product
from rentals.models import Customer


User = get_user_model()


class MaintenanceTestDataMixin:

    def setUp(self):
        super().setUp()

        self.owner = User.objects.create_user(
            email="owner@example.com",
            password="TestPassword123!",
        )

        self.staff = User.objects.create_user(
            email="staff@example.com",
            password="TestPassword123!",
        )

        self.other_owner = User.objects.create_user(
            email="other@example.com",
            password="TestPassword123!",
        )

        self.shop = Shop.objects.create(
            name="Event Rental Shop",
            owner=self.owner,
        )

        self.other_shop = Shop.objects.create(
            name="Another Rental Shop",
            owner=self.other_owner,
        )

        ShopStaff.objects.create(
            shop=self.shop,
            user=self.staff,
        )

        self.product = Product.objects.create(
            shop=self.shop,
            name="Event Chair",
            total_quantity=100,
            daily_rate=Decimal("50.00"),
        )

        self.other_product = Product.objects.create(
            shop=self.other_shop,
            name="Event Table",
            total_quantity=50,
            daily_rate=Decimal("100.00"),
        )

        self.customer = Customer.objects.create(
            shop=self.shop,
            name="Test Customer",
            phone="01700000000",
        )