import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import ProgressTrack from "../../components/ProgressTrack";
import { ReviewForm } from "../../components/Reviews";
import { HIRE_STATUS, labelOf, toneOfStatus } from "../../labels";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const NEXT = {
  ready: { action: "interview", label: "Назначить интервью" },
  interview: { action: "offer", label: "Выдать оффер" },
  offered: { action: "hire", label: "Принять" },
};

export default function CompanyCandidate() {
  const { id } = useParams();
  const enrollment = useApi(`/enrollments/${id}/`);
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(false);
  const person = enrollment.data;
  const next = person ? NEXT[person.hire_status] : null;

  async function act(action) {
    setBusy(true);
    try {
      await api(`/enrollments/${id}/hire/`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      flash(action === "reject" ? "Кандидат отклонён" : "Решение сохранено");
      await enrollment.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  if (enrollment.loading && !person) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Кандидат"
        title={person?.student_name || "Карточка"}
        subtitle={person ? person.request_title : ""}
        actions={<Link className="btn ghost" to="/company/candidates">К списку</Link>}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={enrollment.reload}>{enrollment.error}</ErrorText>
      {person && (
        <Panel accent>
          <StatusPill tone={toneOfStatus("hire", person.hire_status)}>
            {labelOf(HIRE_STATUS, person.hire_status)}
          </StatusPill>
          <ProgressTrack hireStatus={person.hire_status} taskProgress={person.task_progress} />
          {person.hire_status === "training" ? (
            <p className="hint">Ментор ещё ведёт обучение. Интервью появится, когда он передаст кандидата.</p>
          ) : null}
          {person.progress_note ? <p className="hint">Ментор: {person.progress_note}</p> : null}
          <div className="actions" style={{ marginTop: "0.75rem" }}>
            {next && (
              <button className="btn primary" disabled={busy} onClick={() => act(next.action)}>
                {next.label}
              </button>
            )}
            {!["hired", "rejected"].includes(person.hire_status) && (
              <button className="btn ghost" disabled={busy} onClick={() => act("reject")}>
                Отклонить
              </button>
            )}
          </div>
        </Panel>
      )}
      {person && <ReviewForm userId={person.student} title={`Отзыв о студенте ${person.student_name}`} />}
    </div>
  );
}
