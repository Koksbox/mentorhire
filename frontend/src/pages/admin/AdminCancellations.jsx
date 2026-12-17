import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const STATUS = {
  pending: "Ждёт решения",
  approved: "Контракт отменён",
  rejected: "Отклонена",
};

export default function AdminCancellations() {
  const { id } = useParams();
  const [status, setStatus] = useState("pending");
  const requests = useApi(id || status === "all" ? "/cancel-requests/" : `/cancel-requests/?status=${status}`);
  const { msg, flash } = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(action) {
    setBusy(true);
    try {
      await api(`/cancel-requests/${id}/decide/`, {
        method: "POST",
        body: JSON.stringify({ action, note }),
      });
      flash(action === "approve" ? "Контракт отменён" : "Заявка отклонена, контракт остаётся");
      setNote("");
      await requests.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  if (requests.loading && !requests.data) return <LoadingBlock />;
  const rows = requests.data || [];
  const item = id ? rows.find((row) => String(row.id) === String(id)) : null;

  if (id) {
    return (
      <div className="stack-page">
        <PageHeader
          eyebrow="Отмена"
          title={item ? item.contract_title : "Заявка"}
          subtitle={item ? `Контракт #${item.contract} · ${item.requested_by_name}` : ""}
          actions={<Link className="btn ghost" to="/admin/cancellations">К списку</Link>}
        />
        <Banner>{msg}</Banner>
        <ErrorText onRetry={requests.reload}>{requests.error}</ErrorText>
        {!item ? (
          <Panel><EmptyState title="Заявка не найдена" /></Panel>
        ) : (
          <Panel accent>
            <StatusPill tone={item.status === "pending" ? "hot" : "neutral"}>
              {STATUS[item.status] || item.status}
            </StatusPill>
            <p className="hint" style={{ marginTop: "0.75rem" }}>
              {item.company_name} · ментор {item.mentor_name}
            </p>
            <p className="quote" style={{ marginTop: "0.85rem" }}>
              <strong>Причина</strong>
              {item.reason}
            </p>
            {item.decision_note ? <p className="hint">Решение: {item.decision_note}</p> : null}
            {item.status === "pending" && (
              <div className="stack" style={{ marginTop: "0.85rem" }}>
                <label className="field">
                  Комментарий к решению
                  <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" />
                </label>
                <div className="actions">
                  <p className="hint">Одобрение выплачивает сданные этапы ментору и возвращает остаток компании.</p>
                  <button className="btn danger" disabled={busy} onClick={() => decide("approve")}>
                    Оплатить пройденные и отменить
                  </button>
                  <button className="btn" disabled={busy} onClick={() => decide("reject")}>
                    Оставить контракт
                  </button>
                </div>
              </div>
            )}
          </Panel>
        )}
      </div>
    );
  }

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Заявки на отмену"
        subtitle="Контракт закрывается только здесь. Причина — на карточке заявки."
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={requests.reload}>{requests.error}</ErrorText>
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[
          { value: "pending", label: "Ждут" },
          { value: "approved", label: "Отменены" },
          { value: "rejected", label: "Отклонены" },
          { value: "all", label: "Все" },
        ]}
      />
      <Panel accent>
        {rows.length === 0 ? (
          <EmptyState title="Заявок нет" />
        ) : (
          <ul className="list">
            {rows.map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{row.contract_title}</strong>
                  <p>{row.company_name} · ментор {row.mentor_name}</p>
                  <p className="clamp">{row.reason}</p>
                </div>
                <div className="actions">
                  <StatusPill tone={row.status === "pending" ? "hot" : "neutral"}>
                    {STATUS[row.status] || row.status}
                  </StatusPill>
                  <Link className={row.status === "pending" ? "btn primary" : "btn"} to={`/admin/cancellations/${row.id}`}>
                    {row.status === "pending" ? "Решить" : "Открыть"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
