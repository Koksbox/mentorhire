from django.contrib import admin

from .models import (
    ContractMilestone,
    Enrollment,
    StudentApplication,
    Task,
    TaskFeedback,
    TrainingContract,
    TrainingRequest,
)

admin.site.register(TrainingRequest)
admin.site.register(TrainingContract)
admin.site.register(ContractMilestone)
admin.site.register(StudentApplication)
admin.site.register(Enrollment)
admin.site.register(Task)
admin.site.register(TaskFeedback)
