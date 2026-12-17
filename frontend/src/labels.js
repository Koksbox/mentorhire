/** Человекочитаемые статусы и тон для UI */

export const REQUEST_STATUS = {
  open: "Открыт — ищем ментора",
  matched: "Ментор выбран",
  contracted: "В контракте",
  closed: "Закрыт",
  cancelled: "Отменён",
};

export const CONTRACT_STATUS = {
  draft: "Черновик",
  pending_mentor: "Ждёт ментора",
  active: "Активен",
  completed: "Завершён",
  disputed: "Спор",
  cancelled: "Отменён",
};

export const MILESTONE_STATUS = {
  pending: "Ещё не сдан",
  submitted: "Ждёт подтверждения",
  approved: "Оплачен",
  released: "Выплачен",
  disputed: "Спор",
  rejected: "Отклонён",
};

export const ESCROW_STATUS = {
  unfunded: "Не пополнен",
  held: "Средства заморожены",
  partially_released: "Частично выплачено",
  released: "Выплачено",
  refunded: "Возврат",
};

export const HIRE_STATUS = {
  training: "Обучение",
  ready: "Готов к компании",
  interview: "На интервью",
  offered: "Оффер выдан",
  hired: "Принят",
  rejected: "Отклонён",
};

export const TASK_STATUS = {
  todo: "К выполнению",
  in_progress: "В работе",
  submitted: "На проверке",
  revision: "Нужна доработка",
  done: "Принято",
};

export const APP_STATUS = {
  applied: "Заявка",
  selected: "Выбран",
  rejected: "Отклонён",
  withdrawn: "Отозвана",
};

export function labelOf(map, value, fallback) {
  if (value == null || value === "") return fallback || "—";
  return map[value] || String(value);
}

export function toneOfStatus(kind, value) {
  if (!value) return "neutral";
  if (kind === "hire") {
    if (value === "hired") return "ok";
    if (value === "rejected") return "danger";
    if (["ready", "interview", "offered"].includes(value)) return "hot";
    return "neutral";
  }
  if (kind === "milestone") {
    if (value === "submitted") return "hot";
    if (value === "approved" || value === "released") return "ok";
    if (value === "rejected") return "danger";
    return "neutral";
  }
  if (kind === "task") {
    if (value === "submitted") return "hot";
    if (value === "revision") return "danger";
    if (value === "done") return "ok";
    return "neutral";
  }
  if (kind === "request") {
    if (value === "open") return "hot";
    return "neutral";
  }
  if (kind === "contract") {
    if (value === "active") return "hot";
    if (value === "completed") return "ok";
    return "neutral";
  }
  return "neutral";
}
