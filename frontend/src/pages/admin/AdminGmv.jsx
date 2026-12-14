import { useMemo } from "react";
import { ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function AdminGmv() {
  const stats = useApi("/analytics/admin/");
  const txs = useApi("/escrow/transactions/");

  const months = useMemo(() => {
    const bucket = new Map();
    (txs.data || []).forEach((tx) => {
      const key = String(tx.created_at || "").slice(0, 7) || "—";
      const row = bucket.get(key) || { month: key, release: 0, fee: 0, count: 0 };
      const amount = Number(tx.amount) || 0;
      if (tx.tx_type === "release") row.release += amount;
      if (tx.tx_type === "fee") row.fee += amount;
      row.count += 1;
      bucket.set(key, row);
    });
    return [...bucket.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [txs.data]);

  if (stats.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="GMV и комиссия"
        subtitle="Выплаченный объём и комиссия платформы по месяцам транзакций."
      />
      <ErrorText onRetry={() => { stats.reload(); txs.reload(); }}>{stats.error || txs.error}</ErrorText>
      <StatGrid
        items={[
          { value: stats.data?.gmv_released ?? "—", label: "GMV released" },
          { value: stats.data?.platform_commission ?? "—", label: "Комиссия" },
          { value: stats.data?.active_contracts ?? "—", label: "Активные контракты" },
          { value: stats.data?.completed_contracts ?? "—", label: "Завершённые" },
        ]}
      />
      <Panel title="По месяцам" accent>
        {months.length === 0 ? (
          <p className="hint">Транзакций ещё нет.</p>
        ) : (
          <ul className="list">
            {months.map((row) => (
              <li key={row.month}>
                <div>
                  <strong>{row.month}</strong>
                  <p>
                    операций {row.count} · release {row.release} · комиссия {row.fee}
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
