import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function AdminLedger() {
  const txs = useApi("/escrow/transactions/");
  if (txs.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Escrow"
        title="Ledger"
        subtitle="Аудит выплат с event_id — защита от двойных списаний."
      />
      <ErrorText>{txs.error}</ErrorText>
      <Panel accent>
        {(txs.data || []).length === 0 ? (
          <EmptyState title="Транзакций нет" />
        ) : (
          <ul className="list">
            {(txs.data || []).map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.tx_type} · {t.amount}</strong>
                  <p>
                    contract #{t.contract} · milestone {t.milestone || "—"} · fee {t.platform_fee} · payout {t.mentor_payout}
                  </p>
                  <p className="hint">event {t.event_id}</p>
                </div>
                <StatusPill tone="hot">{t.status}</StatusPill>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
