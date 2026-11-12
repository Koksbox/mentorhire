import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function MentorEarnings() {
  const analytics = useApi("/analytics/mentor/");
  const txs = useApi("/escrow/transactions/");
  const contracts = useApi("/contracts/");

  if (analytics.loading) return <LoadingBlock />;

  const mine = (txs.data || []).filter((t) =>
    ["release", "fee"].includes(t.tx_type)
  );

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Доход"
        title="Выплаты и escrow"
        subtitle="Деньги приходят только после подтверждения этапа компанией. Комиссия платформы удерживается автоматически."
      />
      <ErrorText>{analytics.error || txs.error}</ErrorText>
      <StatGrid
        items={[
          { value: analytics.data?.earnings ?? "0", label: "Заработок (mentor payout)" },
          { value: analytics.data?.rating ?? "—", label: "Рейтинг" },
          { value: (contracts.data || []).length, label: "Контрактов" },
        ]}
      />

      <Panel title="История транзакций" accent>
        {mine.length === 0 ? (
          <EmptyState title="Выплат пока нет" text="Сдайте этап и дождитесь approve компании" />
        ) : (
          <ul className="list compact">
            {mine.map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.tx_type} · {t.amount}</strong>
                  <p>
                    payout {t.mentor_payout} · fee {t.platform_fee} · contract #{t.contract}
                  </p>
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
