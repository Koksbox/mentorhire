import { useState } from "react";
import { Link } from "react-router-dom";
import { REQUEST_STATUS, labelOf } from "../../labels";
import { EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

const FILTERS = [
  { value: "all", label: "Все" },
  { value: "open", label: "Открытые" },
  { value: "matched", label: "С ментором" },
  { value: "closed", label: "Закрытые" },
  { value: "cancelled", label: "Отменённые" },
];

export default function CompanyRequests() {
  const [status, setStatus] = useState("open");
  const requests = useApi(status === "all" ? "/training-requests/" : `/training-requests/?status=${status}`);

  if (requests.loading && !requests.data) return <LoadingBlock />;
  const list = requests.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Мои запросы"
        subtitle="По умолчанию открытые. Закрытие и правки — на карточке запроса."
        actions={
          <Link className="btn primary" to="/company/requests/new">
            Создать
          </Link>
        }
      />
      <ErrorText onRetry={requests.reload}>{requests.error}</ErrorText>
      <FilterChips value={status} onChange={setStatus} options={FILTERS} />

      <Panel accent>
        {list.length === 0 ? (
          <EmptyState
            title="У вас пока нет запросов"
            text="Создайте первый — укажите стек, бюджет и сколько человек нужно обучить."
            action={<Link className="btn primary" to="/company/requests/new">Создать запрос</Link>}
          />
        ) : (
          <ul className="list">
            {list.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <p>
                    {item.role_to_train || "роль не указана"} · бюджет {item.budget}
                  </p>
                </div>
                <div className="actions">
                  <StatusPill tone={item.status === "open" ? "hot" : "neutral"}>
                    {labelOf(REQUEST_STATUS, item.status)}
                  </StatusPill>
                  <Link className="btn" to={`/company/requests/${item.id}`}>Открыть</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
