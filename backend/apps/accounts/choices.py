"""Shared domain / level choices for company, mentor, student, training requests."""

DOMAIN_CHOICES = [
    ("backend", "Backend / серверная разработка"),
    ("frontend", "Frontend / клиентская разработка"),
    ("fullstack", "Fullstack"),
    ("mobile", "Mobile"),
    ("data", "Data / аналитика / ML"),
    ("devops", "DevOps / инфраструктура"),
    ("qa", "QA / тестирование"),
    ("product", "Product / управление продуктом"),
    ("design", "Design / UX"),
    ("other", "Другое"),
]

INDUSTRY_CHOICES = [
    ("it_product", "IT-продукт"),
    ("fintech", "Финтех"),
    ("ecommerce", "E-commerce"),
    ("edtech", "EdTech"),
    ("outsourcing", "Аутсорс / заказная разработка"),
    ("startup", "Стартап"),
    ("enterprise", "Крупный бизнес"),
    ("other", "Другое"),
]

COMPANY_SIZE_CHOICES = [
    ("1-10", "1–10"),
    ("11-50", "11–50"),
    ("51-200", "51–200"),
    ("201-1000", "201–1000"),
    ("1000+", "1000+"),
]

EMPLOYEE_TYPE_CHOICES = [
    ("new_hire", "Новые джуны / стажёры"),
    ("existing", "Текущие сотрудники (рескилл)"),
    ("intern", "Стажёры под оффер"),
    ("career_switch", "Карьерный переход"),
]

LEVEL_CHOICES = [
    (1, "1 — новичок"),
    (2, "2 — базовый"),
    (3, "3 — уверенный junior"),
    (4, "4 — сильный junior / middle-"),
    (5, "5 — middle"),
]

STUDENT_STATUS_CHOICES = [
    ("student", "Студент вуза/колледжа"),
    ("graduate", "Выпускник"),
    ("junior", "Junior без опыта / мало опыта"),
    ("switcher", "Смена профессии"),
    ("employed", "Уже работаю, хочу вырасти"),
]
