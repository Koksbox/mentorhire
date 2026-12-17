import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function AdminDisputes() {
  const { id } = useParams();
  const [status, setStatus] = useState("all");
  const disputes = useApi(status === "all" ? "/disputes/" : `/disputes/?status=${status}`);
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);

  async function resolve(id, action) {
    setBusy(`${id}-${action}`);
    try {
      await api(`/disputes/${id}/resolve/`, {
        method: "POST",
        body: JSON.stringify({ action, resolution: `Admin ${action}` }),
      });
      flash(`Спор #${id}: ${action}`);
      await disputes.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (disputes.loading && !disputes.data) return <LoadingBlock />;
  const rows = disputes.data || [];
  const dispute = id ? rows.find((item) => String(item.id) === String(id)) : null;
  const statusLabel = {
    open: "Открыт",
    resolved_release: "Выплата ментору",
    resolved_refund: "Возврат компании",
  };

  if (id) {
    return (
      <div className="stack-page">
        <PageHeader
          eyebrow="Арбитраж"
          title={dispute ? `Спор #${dispute.id}` : "Спор"}
          subtitle={dispute ? `Контракт #${dispute.contract}` : ""}
          actions={<Link className="btn ghost" to="/admin/disputes">К списку</Link>}
        />
        <Banner>{msg}</Banner>
        <ErrorText onRetry={disputes.reload}>{disputes.error}</ErrorText>
        {!dispute ? (
          <Panel><EmptyState title="Спор не найден" /></Panel>
        ) : (
          <Panel accent>
            <StatusPill tone={dispute.status === "open" ? "hot" : "neutral"}>
              {statusLabel[dispute.status] || dispute.status}
            </StatusPill>
            <p className="quote" style={{ marginTop: "0.85rem" }}>
              <strong>Причина</strong>
              {dispute.reason}
            </p>
            {dispute.resolution ? (
              <p className="hint">Решение: {dispute.resolution}</p>
            ) : null}
            {dispute.status === "open" && (
              <div className="actions" style={{ marginTop: "0.85rem" }}>
                <button className="btn ok" disabled={!!busy} onClick={() => resolve(dispute.id, "release")}>
                  Выплатить ментору
                </button>
                <button className="btn danger" disabled={!!busy} onClick={() => resolve(dispute.id, "refund")}>
                  Вернуть компании
                </button>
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
        eyebrow="Арбитраж"
        title="Споры"
        subtitle="Решение — на карточке спора, не в общем списке."
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={disputes.reload}>{disputes.error}</ErrorText>
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[
          { value: "all", label: "Все" },
          { value: "open", label: "Открытые" },
          { value: "resolved_release", label: "Выплата" },
          { value: "resolved_refund", label: "Возврат" },
        ]}
      />
      <Panel accent>
        {rows.length === 0 ? (
          <EmptyState title="Споров нет" />
        ) : (
          <ul className="list">
            {rows.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>#{d.id} · контракт {d.contract}</strong>
                  <p className="clamp">{d.reason}</p>
                </div>
                <div className="actions">
                  <StatusPill tone={d.status === "open" ? "hot" : "neutral"}>
                    {statusLabel[d.status] || d.status}
                  </StatusPill>
                  <Link className={d.status === "open" ? "btn primary" : "btn"} to={`/admin/disputes/${d.id}`}>
                    {d.status === "open" ? "Решить" : "Открыть"}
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
