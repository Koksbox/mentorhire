import { Link } from "react-router-dom";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function MentorRequests() {
  const requests = useApi("/training-requests/");
  const contracts = useApi("/contracts/");

  if (requests.loading) return <LoadingBlock />;
  const taken = new Set((contracts.data || []).map((contract) => contract.request));

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Ментор"
        title="Запросы компаний"
        subtitle="Открытые вакансии на обучение. Компания сама приглашает ментора — отклик с вашей стороны не нужен, важен актуальный стек."
        actions={<Link className="btn" to="/mentor/skills">Мой стек</Link>}
      />
      <ErrorText onRetry={requests.reload}>{requests.error}</ErrorText>
      <Panel accent>
        {(requests.data || []).length === 0 ? (
          <EmptyState title="Открытых запросов нет" text="Когда компания опубликует вакансию, она появится здесь." />
        ) : (
          <ul className="list">
            {(requests.data || []).map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <p>
                    {item.role_to_train || "роль не указана"} · бюджет {item.budget} · людей {item.headcount}
                  </p>
                  <p className="hint">
                    {(item.required_skills || []).map((skill) => `${skill.name} L${skill.level}`).join(", ") || item.skills_focus || "стек не указан"}
                  </p>
                </div>
                <StatusPill tone={taken.has(item.id) ? "ok" : "hot"}>
                  {taken.has(item.id) ? "Вы в контракте" : "Ждёт выбора компании"}
                </StatusPill>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
