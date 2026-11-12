from rest_framework import serializers

from .models import EscrowAccount, EscrowTransaction


class EscrowAccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = EscrowAccount
        fields = (
            "id",
            "contract",
            "funded_amount",
            "held_amount",
            "released_amount",
            "refunded_amount",
            "status",
            "updated_at",
        )


class EscrowTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = EscrowTransaction
        fields = (
            "id",
            "contract",
            "milestone",
            "amount",
            "platform_fee",
            "mentor_payout",
            "status",
            "tx_type",
            "event_id",
            "actor",
            "note",
            "created_at",
            "released_at",
        )
