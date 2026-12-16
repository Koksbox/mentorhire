import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import ProgressTrack from "../../components/ProgressTrack";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { HIRE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { useApi, useToast } from "../../hooks/useApi";

export default function MentorTeaching() {
  const { id } = useParams();
  const [status, setStatus] = useState("all");
  const enrollments = useApi(
    id ? "/enrollments/" : status === "all" ? "/enrollments/" : `/enrollments/?status=${status}`
  );
  const { msg, flash } = useToast();
  const [taskTitle, setTaskTitle] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  async function addTask(enrollmentId) {
    if (!taskTitle.trim()) {
      flash("Напишите название задачи");
      return;
    }
    try {
      await api(`/enrollments/${enrollmentId}/tasks/`, {
        method: "POST",
        body: JSON.stringify({ title: taskTitle.trim(), description: "Задание от ментора" }),
      });
      flash("Задача выдана");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function removeTask(taskId) {
    if (!window.confirm("Удалить задачу? Это можно только пока её не сдали.")) return;
    try {
      await api(`/tasks/${taskId}/`, { method: "DELETE" });
      flash("Задача удалена");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function reviewTask(taskId, decision) {
    try {
      await api(`/tasks/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({
          mentor_comment: reviewNote,
          review_decision: decision,
          status: decision === "done" ? "done" : "revision",
        }),
      });
      flash(decision === "done" ? "Задача принята" : "На доработку");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function markReady(id) {
    try {
      await api(`/enrollments/${id}/hire/`, {
        method: "POST",
        body: JSON.stringify({ action: "mark_ready", note: "Готов к приёмке компанией" }),
      });
      flash("Студент передан компании");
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
        title={id ? "Карточка студента" : "Мои обучения"}
        subtitle="Выдавайте задания, принимайте или возвращайте на доработку, затем передайте кандидата компании."
        actions={id ? <Link className="btn ghost" to="/mentor/enrollments">Все обучения</Link> : null}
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
        <Panel title="Шаблоны">
          <div className="row">
            <label className="field">Новая задача<input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Например: практический кейс" /></label>
            <label className="field">Комментарий ревью<input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Что принято или что поправить" /></label>
          </div>
        </Panel>
      )}

      {list.length === 0 ? (
        <Panel><EmptyState title={id ? "Обучение не найдено" : "Нет студентов"} text="Выберите студентов в пуле контракта" /></Panel>
      ) : !id ? (
        <Panel accent>
          <ul className="list">
            {list.map((en) => (
              <li key={en.id}>
                <div>
                  <strong>{en.student_name}</strong>
                  <p>{en.request_title} · {labelOf(HIRE_STATUS, en.hire_status)}</p>
                </div>
                <Link className="btn primary" to={`/mentor/enrollments/${en.id}`}>Открыть</Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        list.map((en) => (
          <Panel
            key={en.id}
            title={en.student_name}
            subtitle={en.request_title}
            accent
            actions={
              <div className="actions">
                <StatusPill tone={toneOfStatus("hire", en.hire_status)}>{labelOf(HIRE_STATUS, en.hire_status)}</StatusPill>
                <button className="btn" onClick={() => addTask(en.id)}>+ задача</button>
                {en.hire_status === "training" && (
                  <button className="btn ok" onClick={() => markReady(en.id)}>Готов к компании</button>
                )}
              </div>
            }
          >
            <ProgressTrack hireStatus={en.hire_status} taskProgress={en.task_progress} />
            <ul className="milestones">
              {(en.tasks || []).map((t) => (
                <li key={t.id}>
                  <span>
                    <strong>{t.title}</strong> · <em>{labelOf(TASK_STATUS, t.status)}</em>
                    {t.feedback?.student_submission ? (
                      <p className="hint">Сдал: {t.feedback.student_submission}</p>
                    ) : null}
                  </span>
                  {t.status === "submitted" && (
                    <div className="actions">
                      <button className="btn ok" onClick={() => reviewTask(t.id, "done")}>Принять</button>
                      <button className="btn danger" onClick={() => reviewTask(t.id, "revision")}>Доработать</button>
                    </div>
                  )}
                  {t.status === "todo" && (
                    <button type="button" className="btn" onClick={() => removeTask(t.id)}>Удалить</button>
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
