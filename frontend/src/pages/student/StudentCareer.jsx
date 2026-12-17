import { Link } from "react-router-dom";
import { HIRE_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function StudentCareer() {
  const enrollments = useApi("/enrollments/");

  if (enrollments.loading) return <LoadingBlock />;
  const list = enrollments.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Карьера"
        title="Статус найма"
        subtitle="Здесь только решение компании. Задачи — в обучении."
      />
      <ErrorText onRetry={enrollments.reload}>{enrollments.error}</ErrorText>
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState title="Пока нет трека найма" />
        ) : (
          <ul className="list">
            {list.map((en) => (
              <li key={en.id}>
                <div>
                  <strong>{en.company_name || "Компания"}</strong>
                  <p>{en.request_title}</p>
                </div>
                <div className="actions">
                  <StatusPill tone={toneOfStatus("hire", en.hire_status)}>
                    {labelOf(HIRE_STATUS, en.hire_status)}
                  </StatusPill>
                  <Link className="btn" to={`/student/enrollments/${en.id}`}>Задачи</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
