import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function MentorContracts() {
  const contracts = useApi("/contracts/");
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);

  async function submitMilestone(id) {
    setBusy(id);
    try {
      await api(`/milestones/${id}/submit/`, { method: "POST", body: "{}" });
      flash(`Этап #${id} отправлен компании`);
      await contracts.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (contracts.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Ментор ↔ компания"
        title="Контракты"
        subtitle="Сдавайте этапы, когда обучение по критериям готово. Выплата — после подтверждения HR."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{contracts.error}</ErrorText>

      {(contracts.data || []).length === 0 ? (
        <Panel><EmptyState title="Контрактов нет" text="Компания ещё не выбрала вас" /></Panel>
      ) : (
        (contracts.data || []).map((c) => (
          <Panel
            key={c.id}
            title={`#${c.id} ${c.request_title}`}
            subtitle={`Компания ${c.company_name} · escrow ${c.escrow_status}`}
            accent={c.status === "active"}
            actions={
              <div className="actions">
                <StatusPill tone="hot">{c.status}</StatusPill>
                <Link className="btn" to={`/mentor/students?contract=${c.id}`}>Студенты</Link>
              </div>
            }
          >
            <ul className="milestones">
              {(c.milestones || []).map((m) => (
                <li key={m.id}>
                  <span>
                    <strong>{m.order}. {m.title}</strong> · {m.amount} · <em>{m.status}</em>
                  </span>
                  {m.status === "pending" && (
                    <button className="btn primary" disabled={busy === m.id} onClick={() => submitMilestone(m.id)}>
                      Сдать этап
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
