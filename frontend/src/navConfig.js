/** primary — в верхней панели; more — в бургер-меню */
export const ROLE_NAV = {
  company: {
    primary: [
      { to: "/company", end: true, label: "Обзор" },
      { to: "/company/requests", label: "Запросы" },
      { to: "/company/contracts", label: "Контракты" },
      { to: "/company/candidates", label: "Кандидаты" },
    ],
    more: [
      { to: "/company/documents", label: "Документы" },
      { to: "/company/faq", label: "FAQ" },
      { to: "/company/profile", label: "Профиль" },
    ],
  },
  mentor: {
    primary: [
      { to: "/mentor", end: true, label: "Обзор" },
      { to: "/mentor/contracts", label: "Контракты" },
      { to: "/mentor/students", label: "Студенты" },
      { to: "/mentor/teaching", label: "Обучение" },
      { to: "/mentor/earnings", label: "Доход" },
    ],
    more: [
      { to: "/mentor/documents", label: "Документы" },
      { to: "/mentor/faq", label: "FAQ" },
      { to: "/mentor/profile", label: "Профиль" },
    ],
  },
  student: {
    primary: [
      { to: "/student", end: true, label: "Обзор" },
      { to: "/student/opportunities", label: "Вакансии" },
      { to: "/student/learning", label: "Обучение" },
      { to: "/student/career", label: "Карьера" },
    ],
    more: [
      { to: "/student/documents", label: "Документы" },
      { to: "/student/faq", label: "FAQ" },
      { to: "/student/profile", label: "Профиль" },
    ],
  },
  admin: {
    primary: [
      { to: "/admin", end: true, label: "Обзор" },
      { to: "/admin/ledger", label: "Ledger" },
      { to: "/admin/disputes", label: "Споры" },
    ],
    more: [
      { to: "/admin/documents", label: "Документы" },
      { to: "/admin/faq", label: "FAQ" },
    ],
  },
};

export const ROLE_HOME = {
  company: "/company",
  mentor: "/mentor",
  student: "/student",
  admin: "/admin",
};
