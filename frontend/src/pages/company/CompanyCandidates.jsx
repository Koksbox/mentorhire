import { Link } from "react-router-dom";
import { HIRE_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function CompanyCandidates() {
  const enrollments = useApi("/enrollments/");

  if (enrollments.loading) return <LoadingBlock />;
  const list = [...(enrollments.data || [])].sort(
    (a, b) => Number(a.status !== "active") - Number(b.status !== "active")
  );

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Кандидаты"
        title="Список"
        subtitle="Решение по найму — на карточке человека, не в общем списке."
      />
      <ErrorText onRetry={enrollments.reload}>{enrollments.error}</ErrorText>
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState title="Кандидатов пока нет" text="Ментор выбирает студентов на контракте" />
        ) : (
          <ul className="list">
            {list.map((en) => (
              <li key={en.id}>
                <div>
                  <strong>{en.student_name}</strong>
                  <p>
                    {en.request_title}
                    {en.status === "dropped" ? " · обучение прервано" : ""}
                  </p>
                  <p>
                    {en.task_progress?.total
                      ? `Принято ${en.task_progress.done} из ${en.task_progress.total}`
                      : "Задач пока нет"}
                    {en.task_progress?.submitted ? ` · на проверке ${en.task_progress.submitted}` : ""}
                  </p>
                </div>
                <div className="actions">
                  <StatusPill tone={toneOfStatus("hire", en.hire_status)}>
                    {labelOf(HIRE_STATUS, en.hire_status)}
                  </StatusPill>
                  <Link className="btn" to={`/company/candidates/${en.id}`}>Открыть</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
