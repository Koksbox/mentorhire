import { useState } from "react";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function AdminDisputes() {
  const disputes = useApi("/disputes/");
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

  if (disputes.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader eyebrow="Арбитраж" title="Споры" subtitle="Release ментору или refund компании." />
      <Banner>{msg}</Banner>
      <ErrorText>{disputes.error}</ErrorText>
      <Panel accent>
        {(disputes.data || []).length === 0 ? (
          <EmptyState title="Споров нет" text="Хороший сценарий для защиты" />
        ) : (
          <ul className="list">
            {(disputes.data || []).map((d) => (
              <li key={d.id}>
                <div>
                  <strong>#{d.id} · contract {d.contract}</strong>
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
