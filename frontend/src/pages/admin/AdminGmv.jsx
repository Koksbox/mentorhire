import { useState } from "react";
import { ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function AdminGmv() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const query = params.toString();
  const gmv = useApi(`/analytics/gmv/${query ? `?${query}` : ""}`);

  if (gmv.loading && !gmv.data) return <LoadingBlock />;
  const data = gmv.data || {};
  const months = data.months || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="GMV и комиссия"
        subtitle="Выплаты released, комиссия и разрез по месяцам. Чужая роль этот отчёт не получает."
      />
      <form className="row" onSubmit={(e) => e.preventDefault()}>
        <label className="field">
          С
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          По
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </form>
      <ErrorText onRetry={gmv.reload}>{gmv.error}</ErrorText>
      <StatGrid
        items={[
          { value: data.released_sum ?? "—", label: "Выплачено" },
          { value: data.fee_sum ?? "—", label: "Комиссия" },
          { value: data.active_contracts ?? "—", label: "Активные контракты" },
          { value: data.completed_contracts ?? "—", label: "Завершённые" },
        ]}
      />
      <Panel title="По месяцам" accent>
        {months.length === 0 ? (
          <p className="hint">За этот период выплат нет.</p>
        ) : (
          <ul className="list">
            {months.map((row) => (
              <li key={row.month}>
                <div>
                  <strong>{row.month}</strong>
                  <p>
                    операций {row.operations} · release {row.release_sum} · комиссия {row.fee_sum}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
