import { useState } from "react";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function StudentOpportunities() {
  const contracts = useApi("/contracts/");
  const enrollments = useApi("/enrollments/");
  const { msg, flash } = useToast();
  const [letter, setLetter] = useState("Готов учиться под вакансию и выполнять задания ментора");
  const [busy, setBusy] = useState(null);

  const enrolled = new Set((enrollments.data || []).map((e) => e.contract));

  async function apply(id) {
    setBusy(id);
    try {
      await api(`/contracts/${id}/apply/`, {
        method: "POST",
        body: JSON.stringify({ cover_letter: letter }),
      });
      flash("Заявка отправлена ментору");
      await enrollments.reload();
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
        eyebrow="Студент"
        title="Доступные контракты"
        subtitle="Подаёте заявку ментору. Статус появится в разделе «Заявки»."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{contracts.error}</ErrorText>

      <Panel title="Сопроводительное">
        <textarea rows={3} value={letter} onChange={(e) => setLetter(e.target.value)} />
      </Panel>

      <Panel title="Активные контракты" accent>
        {(contracts.data || []).length === 0 ? (
          <EmptyState title="Пока нет открытых контрактов" />
        ) : (
          <ul className="list">
            {(contracts.data || []).map((c) => (
              <li key={c.id}>
                <div>
                  <strong>#{c.id} {c.request_title}</strong>
                  <p>
                    компания {c.company_name} · ментор {c.mentor_name}
                    {enrolled.has(c.id) ? " · вы уже зачислены" : ""}
                  </p>
                </div>
                <div className="actions">
                  <StatusPill tone="hot">{c.status}</StatusPill>
                  {c.status === "active" && !enrolled.has(c.id) && (
                    <button className="btn primary" disabled={busy === c.id} onClick={() => apply(c.id)}>
                      Подать заявку
                    </button>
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
