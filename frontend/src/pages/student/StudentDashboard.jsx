import { Link } from "react-router-dom";
import NextStep, { studentNextStep } from "../../components/NextStep";
import RoleStory from "../../components/RoleStory";
import { TASK_STATUS, labelOf } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function StudentDashboard() {
  const enrollments = useApi("/enrollments/");
  const contracts = useApi("/contracts/");

  if (enrollments.loading) return <LoadingBlock />;

  const enrollmentList = (enrollments.data || []).filter((item) => item.status === "active");
  const contractList = contracts.data || [];
  const openTasks = enrollmentList.flatMap((e) =>
    (e.tasks || [])
      .filter((t) => ["todo", "in_progress", "revision"].includes(t.status))
      .map((t) => ({ ...t, enrollmentId: e.id }))
  );
  const available = contractList.filter(
    (c) =>
      c.status === "active"
      && !String(c.request_title || "").startsWith("[объём]")
      && !enrollmentList.some((e) => e.contract === c.id)
  );

  const next = studentNextStep({ contracts: contractList, enrollments: enrollmentList });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Студент"
        title="Обзор"
        subtitle="Ближайшая задача. Остальное — в обучении и заявках."
        actions={
          <Link className="btn" to="/student/contracts">
            Смотреть контракты
          </Link>
        }
      />
      <ErrorText>{enrollments.error}</ErrorText>

      <NextStep step={next} />
      <RoleStory
        items={[
          "Задачу проверяет ментор. Компания видит результат, когда этап сдан.",
          "В компанию можно подать заявку сразу или попросить подобрать ментора.",
          "Согласие и отчёт подписываете вы, затем ментор и компания.",
        ]}
      />

      <StatGrid
        items={[
          { value: enrollmentList.length, label: "Активных обучений", to: "/student/enrollments" },
          { value: openTasks.length, label: "Открытых задач", to: "/student/enrollments" },
          { value: available.length, label: "Доступных контрактов", to: "/student/contracts" },
        ]}
      />

      <Panel title="Задачи" accent>
        {openTasks.length === 0 ? (
          <EmptyState
            title="Нет срочных задач"
            action={<Link className="btn" to="/student/enrollments">Обучение</Link>}
          />
        ) : (
          <ul className="list">
            {openTasks.slice(0, 3).map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.title}</strong>
                  <p>{labelOf(TASK_STATUS, t.status)}</p>
                </div>
                <Link className="btn primary" to={`/student/enrollments/${t.enrollmentId}`}>
                  {t.status === "revision" ? "Исправить" : "Сдать"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
