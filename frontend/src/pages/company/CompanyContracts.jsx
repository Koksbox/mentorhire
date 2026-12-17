import { Link } from "react-router-dom";
import { useState } from "react";
import { CONTRACT_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function CompanyContracts() {
  const [status, setStatus] = useState("active");
  const contracts = useApi(`/contracts/?status=${status}`);

  if (contracts.loading && !contracts.data) return <LoadingBlock />;
  const list = contracts.data || [];
  const waiting = list.filter((c) => (c.milestones || []).some((m) => m.status === "submitted"));

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Контракты"
        title="Список"
        subtitle="Одна строка — один контракт. Выплата открывается в карточке."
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
      {waiting.length > 0 && (
        <p className="inline-callout">
          К оплате: <strong>{waiting.length}</strong>
        </p>
      )}
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState
            title="В этом фильтре пусто"
            action={<Link className="btn" to="/company/requests">К запросам</Link>}
          />
        ) : (
          <ul className="list">
            {list.map((c) => {
              const due = (c.milestones || []).some((m) => m.status === "submitted");
              return (
                <li key={c.id}>
                  <div>
                    <strong>{c.request_title}</strong>
                    <p>Ментор {c.mentor_name} · удержано {c.escrow_held}</p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={toneOfStatus("contract", c.status)}>
                      {labelOf(CONTRACT_STATUS, c.status)}
                    </StatusPill>
                    <Link className={due ? "btn primary" : "btn"} to={`/company/contracts/${c.id}`}>
                      {due ? "Оплатить" : "Открыть"}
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
