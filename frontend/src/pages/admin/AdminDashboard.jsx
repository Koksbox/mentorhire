import { Link } from "react-router-dom";
import FlowMap from "../../components/FlowMap";
import { ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function AdminDashboard() {
  const stats = useApi("/analytics/admin/");
  const txs = useApi("/escrow/transactions/");
  const disputes = useApi("/disputes/");

  if (stats.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Аналитика платформы"
        subtitle="GMV, комиссия, активные контракты и споры — для защиты и мониторинга."
      />
      <ErrorText>{stats.error}</ErrorText>
      <FlowMap role="admin" />
      <StatGrid
        items={[
          { value: stats.data?.users ?? "—", label: "Пользователи" },
          { value: stats.data?.active_contracts ?? "—", label: "Активные контракты" },
          { value: stats.data?.gmv_released ?? "—", label: "GMV released" },
          { value: stats.data?.platform_commission ?? "—", label: "Комиссия" },
          { value: stats.data?.disputes_open ?? "—", label: "Открытые споры" },
          { value: stats.data?.active_enrollments ?? "—", label: "Обучения" },
        ]}
      />
      <div className="grid-2">
        <Panel title="Последние транзакции" accent>
          <ul className="list compact">
            {(txs.data || []).slice(0, 6).map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.tx_type} · {t.amount}</strong>
                  <p>#{t.contract} · {t.status}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="actions" style={{ marginTop: "0.75rem" }}>
            <Link className="btn" to="/admin/ledger">Весь ledger</Link>
            <Link className="btn" to="/admin/analytics/gmv">GMV</Link>
          </div>
        </Panel>
        <Panel title="Споры">
          <p className="hint">Открыто: {(disputes.data || []).filter((d) => d.status === "open").length}</p>
          <div className="actions">
            <Link className="btn" to="/admin/disputes">Споры</Link>
            <Link className="btn" to="/admin/users">Пользователи</Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
