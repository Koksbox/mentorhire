import { Link } from "react-router-dom";

/**
 * Линейный путь роли: шаги с номерами, текущий подсвечен.
 * steps: [{ id, label, hint?, to? }]
 * currentId — id активного шага (или null)
 */
export default function PathSteps({ steps = [], currentId, title = "Как это работает" }) {
  const currentIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === currentId)
  );

  return (
    <section className="path-steps" aria-label={title}>
      <div className="path-steps-head">
        <h2>{title}</h2>
        {currentId && (
          <p className="hint">
            Сейчас: <strong>{steps[currentIndex]?.label || "—"}</strong>
          </p>
        )}
      </div>
      <ol className="path-steps-list">
        {steps.map((step, i) => {
          const state =
            currentId == null
              ? ""
              : i < currentIndex
                ? "done"
                : i === currentIndex
                  ? "current"
                  : "todo";
          const inner = (
            <>
              <span className="path-num">{i + 1}</span>
              <span className="path-body">
                <strong>{step.label}</strong>
                {step.hint && <em>{step.hint}</em>}
              </span>
            </>
          );
          return (
            <li key={step.id} className={`path-step ${state}`}>
              {step.to ? (
                <Link to={step.to} className="path-link">
                  {inner}
                </Link>
              ) : (
                <div className="path-link">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export const COMPANY_PATH = [
  { id: "request", label: "Запрос", hint: "Роль, уровни, бюджет", to: "/company/requests" },
  { id: "mentor", label: "Ментор", hint: "Матчинг и контракт", to: "/company/requests" },
  { id: "escrow", label: "Этапы", hint: "Подтверждение выплат", to: "/company/contracts" },
  { id: "candidates", label: "Кандидаты", hint: "Прогресс обучения", to: "/company/candidates" },
  { id: "hire", label: "Найм", hint: "Интервью и оффер", to: "/company/candidates" },
];

export const MENTOR_PATH = [
  { id: "contract", label: "Контракт", hint: "От компании", to: "/mentor/contracts" },
  { id: "students", label: "Студенты", hint: "Выбор из пула", to: "/mentor/students" },
  { id: "teach", label: "Обучение", hint: "Задачи и ревью", to: "/mentor/teaching" },
  { id: "milestone", label: "Сдача этапа", hint: "Компании на оплату", to: "/mentor/contracts" },
  { id: "pay", label: "Выплата", hint: "После подтверждения", to: "/mentor/analytics" },
];

export const STUDENT_PATH = [
  { id: "apply", label: "Заявка", hint: "Ментору на вакансию", to: "/student/opportunities" },
  { id: "learn", label: "Обучение", hint: "Задачи ментора", to: "/student/learning" },
  { id: "ready", label: "Готовность", hint: "Передача компании", to: "/student/career" },
  { id: "interview", label: "Интервью", hint: "Решение HR", to: "/student/career" },
  { id: "offer", label: "Оффер", hint: "Результат найма", to: "/student/career" },
];
