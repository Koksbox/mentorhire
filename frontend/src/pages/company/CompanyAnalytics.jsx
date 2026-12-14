import { Link } from "react-router-dom";
import { CONTRACT_STATUS, labelOf } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function CompanyAnalytics() {
  const analytics = useApi("/analytics/company/");
  const requests = useApi("/training-requests/");
  const contracts = useApi("/contracts/");

  if (analytics.loading && requests.loading) return <LoadingBlock />;

  const requestList = requests.data || [];
  const contractList = contracts.data || [];
  const open = requestList.filter((item) => item.status === "open").length;
  const matched = requestList.filter((item) => item.status === "matched").length;
  const completed = contractList.filter((item) => item.status === "completed").length;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Аналитика"
        subtitle="Как запросы превращаются в контракты и завершённое обучение."
      />
      <ErrorText onRetry={() => { analytics.reload(); requests.reload(); contracts.reload(); }}>
        {analytics.error || requests.error || contracts.error}
      </ErrorText>
      <StatGrid
        items={[
          { value: requestList.length, label: "Запросов" },
          { value: open, label: "Ещё ищут ментора" },
          { value: analytics.data?.contracts_active ?? "—", label: "Активных контрактов" },
          { value: analytics.data?.contracts_completed ?? completed, label: "Завершено" },
          { value: analytics.data?.students_trained ?? "—", label: "Студентов в обучении" },
          { value: matched, label: "Запросов с ментором" },
        ]}
      />
      <Panel title="Воронка" accent>
        {requestList.length === 0 ? (
          <EmptyState title="Пока нечего считать" action={<Link className="btn" to="/company/requests/new">Создать запрос</Link>} />
        ) : (
          <ul className="list">
            <li><div><strong>Запросы</strong><p>{requestList.length}</p></div></li>
            <li><div><strong>Дошли до контракта</strong><p>{contractList.length}</p></div></li>
            <li><div><strong>Активны</strong><p>{contractList.filter((item) => item.status === "active").length}</p></div></li>
            <li><div><strong>Завершены</strong><p>{contractList.filter((item) => item.status === "completed").length}</p></div></li>
          </ul>
        )}
      </Panel>
      <Panel title="Контракты по статусу">
        <ul className="list compact">
          {Object.keys(CONTRACT_STATUS).map((status) => {
            const count = contractList.filter((item) => item.status === status).length;
            if (!count) return null;
            return (
              <li key={status}>
                <div>
                  <strong>{labelOf(CONTRACT_STATUS, status)}</strong>
                  <p>{count}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
