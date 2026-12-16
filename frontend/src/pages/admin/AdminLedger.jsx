import { useState } from "react";
import { downloadFile } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const STATUSES = ["", "pending", "held", "released", "refunded", "disputed"];
const TYPES = ["", "fund", "release", "refund", "fee", "adjustment"];

export default function AdminLedger() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [txType, setTxType] = useState("");
  const [contract, setContract] = useState("");
  const { msg, flash } = useToast();

  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (status) params.set("status", status);
  if (txType) params.set("tx_type", txType);
  if (contract) params.set("contract", contract);
  const query = params.toString();
  const txs = useApi(`/analytics/ledger/${query ? `?${query}` : ""}`);

  async function saveCsv() {
    try {
      const csvQuery = query ? `${query}&format=csv` : "format=csv";
      await downloadFile(`/analytics/ledger/?${csvQuery}`, "ledger.csv");
      flash("Файл ledger.csv сохранён");
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (txs.loading && !txs.data) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Журнал"
        title="Выплаты"
        subtitle="Только чтение. Строку нельзя исправить или удалить, повторный event_id не создаёт вторую выплату."
        actions={<button type="button" className="btn" onClick={saveCsv}>Скачать CSV</button>}
      />
      <Banner>{msg}</Banner>
      <form className="row" onSubmit={(e) => e.preventDefault()}>
        <label className="field">С<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field">По<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="field">
          Статус
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((item) => <option key={item || "any"} value={item}>{item || "любой"}</option>)}
          </select>
        </label>
        <label className="field">
          Тип
          <select value={txType} onChange={(e) => setTxType(e.target.value)}>
            {TYPES.map((item) => <option key={item || "any"} value={item}>{item || "любой"}</option>)}
          </select>
        </label>
        <label className="field">
          Контракт
          <input value={contract} onChange={(e) => setContract(e.target.value)} placeholder="id" />
        </label>
      </form>
      <ErrorText onRetry={txs.reload}>{txs.error}</ErrorText>
      <Panel accent>
        {(txs.data || []).length === 0 ? (
          <EmptyState title="Транзакций нет" text="Смените фильтр или дождитесь выплаты по этапу." />
        ) : (
          <ul className="list">
            {(txs.data || []).map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{row.tx_type} · {row.amount}</strong>
                  <p>
                    contract #{row.contract} · milestone {row.milestone || "—"} · fee {row.platform_fee} · payout {row.mentor_payout}
                  </p>
                  <p className="hint">event {row.event_id}</p>
                </div>
                <StatusPill tone="hot">{row.status}</StatusPill>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
