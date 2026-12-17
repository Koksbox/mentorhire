import { useState } from "react";
import { Link } from "react-router-dom";
import { APP_STATUS, labelOf } from "../../labels";
import { EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

const FILTERS = [
  { value: "all", label: "Все" },
  { value: "applied", label: "На рассмотрении" },
  { value: "selected", label: "Приняты" },
  { value: "rejected", label: "Отклонены" },
  { value: "withdrawn", label: "Отозваны" },
];

export default function StudentApplications() {
  const [status, setStatus] = useState("all");
  const apps = useApi(status === "all" ? "/applications/" : `/applications/?status=${status}`);

  if (apps.loading && !apps.data) return <LoadingBlock />;
  const list = apps.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Студент"
        title="Мои заявки"
        subtitle="Ментор решает, кого взять. Компания вас напрямую не назначает."
        actions={<Link className="btn" to="/student/contracts">К контрактам</Link>}
      />
      <ErrorText onRetry={apps.reload}>{apps.error}</ErrorText>
      <FilterChips value={status} onChange={setStatus} options={FILTERS} />
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState
            title="Заявок пока нет"
            text="Подайте заявку на активный контракт — ментор увидит её в пуле."
            action={<Link className="btn primary" to="/student/contracts">Смотреть контракты</Link>}
          />
        ) : (
          <ul className="list">
            {list.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.contract_title || `Контракт #${item.contract}`}</strong>
                  <p>
                    {item.company_name} · ментор {item.mentor_name}
                  </p>
                  {item.cover_letter ? <p className="clamp">{item.cover_letter}</p> : null}
                </div>
                <StatusPill tone={item.status === "selected" ? "ok" : item.status === "rejected" ? "danger" : "hot"}>
                  {labelOf(APP_STATUS, item.status)}
                </StatusPill>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
