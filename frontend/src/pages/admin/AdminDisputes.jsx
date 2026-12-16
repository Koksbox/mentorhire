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
  const rows = (disputes.data || []).filter((item) => !id || String(item.id) === String(id));

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Арбитраж"
        title={id ? `Спор #${id}` : "Споры"}
        subtitle="Release ментору или refund компании."
        actions={id ? <Link className="btn ghost" to="/admin/disputes">Все споры</Link> : null}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={disputes.reload}>{disputes.error}</ErrorText>
      {!id && (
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
      )}
      <Panel accent>
        {rows.length === 0 ? (
          <EmptyState title={id ? "Спор не найден" : "Споров нет"} text={id ? "Проверьте номер спора." : "Хороший сценарий для защиты"} />
        ) : (
          <ul className="list">
            {rows.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>
                    <Link to={`/admin/disputes/${d.id}`}>#{d.id}</Link> · contract {d.contract}
                  </strong>
                  <p>{d.reason}</p>
                  {d.resolution && <p className="hint">{d.resolution}</p>}
                </div>
                <div className="actions">
                  <StatusPill tone="hot">{d.status}</StatusPill>
                  {d.status === "open" && (
                    <>
                      <button className="btn ok" disabled={!!busy} onClick={() => resolve(d.id, "release")}>Release</button>
                      <button className="btn danger" disabled={!!busy} onClick={() => resolve(d.id, "refund")}>Refund</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
