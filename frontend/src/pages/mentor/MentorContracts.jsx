import { useState } from "react";
import { Link } from "react-router-dom";
import { CONTRACT_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function MentorContracts() {
  const [status, setStatus] = useState("active");
  const contracts = useApi(`/contracts/?status=${status}`);

  if (contracts.loading && !contracts.data) return <LoadingBlock />;
  const list = contracts.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Контракты"
        title="Список"
        subtitle="Сдача этапа — на карточке, не в общем списке."
      />
      <ErrorText onRetry={contracts.reload}>{contracts.error}</ErrorText>
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[
          { value: "active", label: "Активные" },
          { value: "completed", label: "Завершённые" },
          { value: "cancelled", label: "Отменённые" },
        ]}
      />
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState title="В этом фильтре пусто" text="Компания ещё не выбрала вас" />
        ) : (
          <ul className="list">
            {list.map((c) => {
              const ready = (c.milestones || []).some((m) => m.status === "pending");
              return (
                <li key={c.id}>
                  <div>
                    <strong>{c.request_title}</strong>
                    <p>Компания {c.company_name}</p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={toneOfStatus("contract", c.status)}>
                      {labelOf(CONTRACT_STATUS, c.status)}
                    </StatusPill>
                    <Link className={ready ? "btn primary" : "btn"} to={`/mentor/contracts/${c.id}`}>
                      {ready ? "Сдать этап" : "Открыть"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
