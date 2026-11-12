import { useState } from "react";
import { api } from "../../api";
import ProgressTrack from "../../components/ProgressTrack";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function CompanyCandidates() {
  const enrollments = useApi("/enrollments/");
  const { msg, flash } = useToast();
  const [busy, setBusy] = useState(null);

  async function hireAction(id, action) {
    setBusy(`${id}-${action}`);
    try {
      await api(`/enrollments/${id}/hire/`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      flash(`Решение: ${action}`);
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (enrollments.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания ↔ студент"
        title="Кандидаты и найм"
        subtitle="Вы видите прогресс, проводите интервью и выдаёте оффер. Обучение ведёт ментор."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{enrollments.error}</ErrorText>

      {(enrollments.data || []).length === 0 ? (
        <Panel><EmptyState title="Кандидатов пока нет" text="Ментор должен выбрать студентов на контракте" /></Panel>
      ) : (
        (enrollments.data || []).map((en) => (
          <Panel
            key={en.id}
            title={en.student_name}
            subtitle={`${en.request_title} · ментор ${en.mentor_name}`}
            actions={<StatusPill tone="hot">{en.hire_status}</StatusPill>}
          >
            <ProgressTrack hireStatus={en.hire_status} taskProgress={en.task_progress} />
            {en.progress_note && <p className="hint">{en.progress_note}</p>}
            <div className="actions" style={{ marginTop: "0.75rem" }}>
              {["training", "ready"].includes(en.hire_status) && (
                <button className="btn" disabled={!!busy} onClick={() => hireAction(en.id, "interview")}>
                  На интервью
                </button>
              )}
              {["ready", "interview"].includes(en.hire_status) && (
                <button className="btn ok" disabled={!!busy} onClick={() => hireAction(en.id, "offer")}>
                  Выдать оффер
                </button>
              )}
              {["offered", "interview"].includes(en.hire_status) && (
                <button className="btn primary" disabled={!!busy} onClick={() => hireAction(en.id, "hire")}>
                  Принять
                </button>
              )}
              {!["hired", "rejected"].includes(en.hire_status) && (
                <button className="btn danger" disabled={!!busy} onClick={() => hireAction(en.id, "reject")}>
                  Отклонить
                </button>
              )}
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}
