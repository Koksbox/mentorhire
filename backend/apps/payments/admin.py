from django.contrib import admin

from .models import EscrowAccount, EscrowTransaction

admin.site.register(EscrowAccount)
admin.site.register(EscrowTransaction)
