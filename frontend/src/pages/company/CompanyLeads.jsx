import { Link } from "react-router-dom";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

const KIND = {
  direct: "Прямая заявка",
  mentor_request: "Просит подобрать ментора",
};

export default function CompanyLeads() {
  const leads = useApi("/company-leads/");
  if (leads.loading && !leads.data) return <LoadingBlock />;
  const rows = leads.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Обращения"
        subtitle="Студент либо сразу просится в компанию, либо просит подобрать ментора."
      />
      <ErrorText onRetry={leads.reload}>{leads.error}</ErrorText>
      {rows.length === 0 ? (
        <Panel>
          <EmptyState title="Обращений нет" text="Они появятся из каталога компаний у студента" />
        </Panel>
      ) : (
        <Panel accent>
          <ul className="list">
            {rows.map((lead) => (
              <li key={lead.id}>
                <div>
                  <strong>{lead.student_name}</strong>
                  <p>{lead.request_title || "Без вакансии"}</p>
                  <p className="clamp">{lead.cover_letter}</p>
                </div>
                <StatusPill>{KIND[lead.kind] || lead.kind}</StatusPill>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="hint">
        Чтобы взять студента в обучение, откройте <Link to="/company/requests">запрос</Link> и выберите ментора.
      </p>
    </div>
  );
}
