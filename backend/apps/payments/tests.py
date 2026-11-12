from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.accounts.models import CompanyProfile, MentorProfile
from apps.contracts.models import ContractMilestone, TrainingContract, TrainingRequest
from apps.payments.models import EscrowTransaction
from apps.payments.services import EscrowError, approve_and_release_milestone, fund_escrow, get_or_create_escrow, submit_milestone

User = get_user_model()


class EscrowIdempotencyTests(TestCase):
    def setUp(self):
        self.company = User.objects.create_user(
            username="c1", password="x", role=User.Role.COMPANY, display_name="C"
        )
        CompanyProfile.objects.create(user=self.company, company_name="C Inc")
        self.mentor = User.objects.create_user(
            username="m1", password="x", role=User.Role.MENTOR, display_name="M"
        )
        MentorProfile.objects.create(user=self.mentor, capacity=2, experience_years=3)
        req = TrainingRequest.objects.create(
            company=self.company, title="T", budget=Decimal("1000"), headcount=1
        )
        self.contract = TrainingContract.objects.create(
            request=req,
            company=self.company,
            mentor=self.mentor,
            total_amount=Decimal("1000"),
            status=TrainingContract.Status.ACTIVE,
        )
        self.ms = ContractMilestone.objects.create(
            contract=self.contract,
            order=1,
            title="M1",
            amount=Decimal("1000"),
        )
        get_or_create_escrow(self.contract)
        fund_escrow(self.contract, Decimal("1000"), self.company, event_id="fund-1")
        fund_escrow(self.contract, Decimal("1000"), self.company, event_id="fund-1")
        self.contract.escrow.refresh_from_db()
        self.assertEqual(self.contract.escrow.funded_amount, Decimal("1000"))


    def test_double_release_blocked(self):
        submit_milestone(self.ms, self.mentor)
        approve_and_release_milestone(self.ms, self.company, event_id="rel-1")
        approve_and_release_milestone(self.ms, self.company, event_id="rel-1")
        releases = EscrowTransaction.objects.filter(
            tx_type=EscrowTransaction.TxType.RELEASE
        ).count()
        self.assertEqual(releases, 1)
        self.ms.refresh_from_db()
        with self.assertRaises(EscrowError):
            approve_and_release_milestone(self.ms, self.company, event_id="rel-2")
