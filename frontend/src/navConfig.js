/** primary — в верхней панели; more — в бургер-меню */
export const ROLE_NAV = {
  company: {
    primary: [
      { to: "/company", end: true, label: "Обзор" },
      { to: "/company/requests", label: "Запросы" },
      { to: "/company/contracts", label: "Контракты" },
      { to: "/company/documents", label: "Документы" },
    ],
    more: [
      { to: "/company/candidates", label: "Кандидаты" },
      { to: "/company/analytics", label: "Аналитика" },
      { to: "/company/notifications", label: "Уведомления" },
      { to: "/company/faq", label: "FAQ" },
      { to: "/company/profile", label: "Профиль" },
    ],
  },
  mentor: {
    primary: [
      { to: "/mentor", end: true, label: "Обзор" },
      { to: "/mentor/requests", label: "Запросы" },
      { to: "/mentor/contracts", label: "Контракты" },
      { to: "/mentor/enrollments", label: "Обучение" },
    ],
    more: [
      { to: "/mentor/skills", label: "Стек" },
      { to: "/mentor/students", label: "Пул студентов" },
      { to: "/mentor/analytics", label: "Аналитика" },
      { to: "/mentor/documents", label: "Документы" },
      { to: "/mentor/notifications", label: "Уведомления" },
      { to: "/mentor/faq", label: "FAQ" },
      { to: "/mentor/profile", label: "Профиль" },
    ],
  },
  student: {
    primary: [
      { to: "/student", end: true, label: "Обзор" },
      { to: "/student/contracts", label: "Контракты" },
      { to: "/student/applications", label: "Заявки" },
      { to: "/student/enrollments", label: "Обучение" },
    ],
    more: [
      { to: "/student/skills", label: "Навыки" },
      { to: "/student/career", label: "Карьера" },
      { to: "/student/documents", label: "Документы" },
      { to: "/student/notifications", label: "Уведомления" },
      { to: "/student/faq", label: "FAQ" },
      { to: "/student/profile", label: "Профиль" },
    ],
  },
  admin: {
    primary: [
      { to: "/admin", end: true, label: "Обзор" },
      { to: "/admin/users", label: "Пользователи" },
      { to: "/admin/disputes", label: "Споры" },
      { to: "/admin/ledger", label: "Ledger" },
    ],
    more: [
      { to: "/admin/skills", label: "Навыки" },
      { to: "/admin/analytics/gmv", label: "GMV" },
      { to: "/admin/documents", label: "Документы" },
      { to: "/admin/notifications", label: "Уведомления" },
      { to: "/admin/faq", label: "FAQ" },
      { to: "/admin/profile", label: "Профиль" },
    ],
  },
};

export const ROLE_HOME = {
  company: "/company",
  mentor: "/mentor",
  student: "/student",
  admin: "/admin",
};
