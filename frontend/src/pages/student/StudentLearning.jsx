import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import ProgressTrack from "../../components/ProgressTrack";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { HIRE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { useApi, useToast } from "../../hooks/useApi";

export default function StudentLearning() {
  const { id } = useParams();
  const [status, setStatus] = useState("all");
  const enrollments = useApi(
    id ? "/enrollments/" : status === "all" ? "/enrollments/" : `/enrollments/?status=${status}`
  );
  const { msg, flash } = useToast();
  const [submission, setSubmission] = useState("");

  async function submitTask(taskId) {
    if (!submission.trim()) {
      flash("Напишите, что сдаёте");
      return;
    }
    try {
      await api(`/tasks/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: "submitted", student_submission: submission.trim() }),
      });
      flash("Отправлено ментору на ревью");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (enrollments.loading) return <LoadingBlock />;
  const list = (enrollments.data || []).filter((en) => !id || String(en.id) === String(id));

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Обучение"
        title={id ? "Задачи обучения" : "Мои обучения"}
        subtitle="Сдавайте работу, читайте фидбек, дорабатывайте при необходимости."
        actions={id ? <Link className="btn ghost" to="/student/enrollments">Все обучения</Link> : null}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={enrollments.reload}>{enrollments.error}</ErrorText>
      {!id && (
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "Все" },
            { value: "active", label: "Идут" },
            { value: "completed", label: "Завершены" },
            { value: "dropped", label: "Прерваны" },
          ]}
        />
      )}

      {id && (
        <Panel title="Текст сдачи">
          <textarea rows={3} value={submission} onChange={(e) => setSubmission(e.target.value)} placeholder="Что сделано и где лежит результат" />
        </Panel>
      )}

      {list.length === 0 ? (
        <Panel>
          <EmptyState
            title={id ? "Обучение не найдено" : "Нет зачислений"}
            text="Дождитесь выбора ментором или подайте заявку"
            action={!id ? <Link className="btn primary" to="/student/contracts">К контрактам</Link> : null}
          />
        </Panel>
      ) : !id ? (
        <Panel accent>
          <ul className="list">
            {list.map((en) => (
              <li key={en.id}>
                <div>
                  <strong>{en.request_title}</strong>
                  <p>Ментор {en.mentor_name} · {labelOf(HIRE_STATUS, en.hire_status)}</p>
                </div>
                <Link className="btn primary" to={`/student/enrollments/${en.id}`}>Открыть</Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        list.map((en) => (
          <Panel
            key={en.id}
            title={en.request_title}
            subtitle={`Ментор ${en.mentor_name}`}
            accent
            actions={<StatusPill tone={toneOfStatus("hire", en.hire_status)}>{labelOf(HIRE_STATUS, en.hire_status)}</StatusPill>}
          >
            <ProgressTrack hireStatus={en.hire_status} taskProgress={en.task_progress} />
            <ul className="milestones">
              {(en.tasks || []).length === 0 && <li><span>Задач пока нет</span></li>}
              {(en.tasks || []).map((t) => (
                <li key={t.id}>
                  <span>
                    <strong>{t.title}</strong> · <em>{labelOf(TASK_STATUS, t.status)}</em>
                    {t.description ? <p className="hint">{t.description}</p> : null}
                    {t.feedback?.mentor_comment ? (
                      <p className="hint">Фидбек: {t.feedback.mentor_comment}</p>
                    ) : null}
                  </span>
                  {["todo", "in_progress", "revision"].includes(t.status) && (
                    <button className="btn primary" onClick={() => submitTask(t.id)}>
                      {t.status === "revision" ? "Сдать снова" : "Сдать"}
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
