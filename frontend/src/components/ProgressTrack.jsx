const HIRE_STEPS = [
  { key: "training", label: "Обучение" },
  { key: "ready", label: "Готов" },
  { key: "interview", label: "Интервью" },
  { key: "offered", label: "Оффер" },
  { key: "hired", label: "Найм" },
];

const ORDER = ["training", "ready", "interview", "offered", "hired"];

export default function ProgressTrack({ hireStatus, taskProgress }) {
  const idx = ORDER.indexOf(hireStatus === "rejected" ? "ready" : hireStatus);
  return (
    <div className="progress-block">
      {taskProgress && (
        <div className="task-meter">
          <div className="task-meter-bar" style={{ width: `${taskProgress.pct || 0}%` }} />
          <span>
            Задачи {taskProgress.done}/{taskProgress.total}
            {taskProgress.submitted ? ` · на ревью ${taskProgress.submitted}` : ""}
          </span>
        </div>
      )}
      <ol className={`hire-track ${hireStatus === "rejected" ? "rejected" : ""}`}>
        {HIRE_STEPS.map((step, i) => (
          <li
            key={step.key}
            className={
              hireStatus === "rejected" && i > 1
                ? ""
                : i <= idx
                  ? "done"
                  : i === idx + 1
                    ? "next"
                    : ""
            }
          >
            {step.label}
          </li>
        ))}
      </ol>
      {hireStatus === "rejected" && <p className="hint warn">Кандидат не принят компанией</p>}
    </div>
  );
}
