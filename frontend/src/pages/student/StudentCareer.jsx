import ProgressTrack from "../../components/ProgressTrack";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function StudentCareer() {
  const enrollments = useApi("/enrollments/");

  if (enrollments.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Карьера"
        title="Путь к офферу"
        subtitle="Компания видит ваш прогресс и принимает решение о найме."
      />
      <ErrorText>{enrollments.error}</ErrorText>

      {(enrollments.data || []).length === 0 ? (
        <Panel><EmptyState title="Пока нет трека найма" /></Panel>
      ) : (
        (enrollments.data || []).map((en) => (
          <Panel
            key={en.id}
            title={en.company_name || "Компания"}
            subtitle={en.request_title}
            accent
            actions={<StatusPill tone="hot">{en.hire_status}</StatusPill>}
          >
            <ProgressTrack hireStatus={en.hire_status} taskProgress={en.task_progress} />
            {en.company_note && <p className="banner">{en.company_note}</p>}
            {en.progress_note && <p className="hint">От ментора: {en.progress_note}</p>}
            <h3 style={{ marginTop: "1rem" }}>Этапы контракта (компания ↔ ментор)</h3>
            <ul className="milestones">
              {(en.milestones || []).map((m) => (
                <li key={m.id}>
                  <span>{m.order}. {m.title} · <em>{m.status}</em></span>
                </li>
              ))}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
