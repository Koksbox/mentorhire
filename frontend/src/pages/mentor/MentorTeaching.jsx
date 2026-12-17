import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import CurriculumPanel from "../../components/CurriculumPanel";
import FileList from "../../components/FileList";
import { ReviewForm } from "../../components/Reviews";
import ProgressTrack from "../../components/ProgressTrack";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { HIRE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { useApi, useToast } from "../../hooks/useApi";

const TASK_ORDER = { submitted: 0, revision: 1, in_progress: 2, todo: 3, done: 4 };

function brief(en) {
  const progress = en.task_progress || { total: 0, done: 0, submitted: 0 };
  const waiting = (en.tasks || []).filter((task) => task.status === "submitted");
  let line = "Задач пока нет";
  if (waiting.length === 1) line = `Ждёт проверки: ${waiting[0].title}`;
  else if (waiting.length > 1) line = `Ждёт проверки: ${waiting.length}`;
  else if (progress.total) line = `Принято ${progress.done} из ${progress.total}`;
  return { progress, waiting, line };
}

export default function MentorTeaching() {
  const { id } = useParams();
  const [status, setStatus] = useState("active");
  const enrollments = useApi(
    id ? "/enrollments/" : status === "all" ? "/enrollments/" : `/enrollments/?status=${status}`
  );
  const { msg, flash } = useToast();
  const [taskTitle, setTaskTitle] = useState("");
  const [notes, setNotes] = useState({});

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
      setTaskTitle("");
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
          mentor_comment: notes[taskId] || "",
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

  async function markReady(enrollmentId) {
    try {
      await api(`/enrollments/${enrollmentId}/hire/`, {
        method: "POST",
        body: JSON.stringify({ action: "mark_ready", note: "Готов к приёмке компанией" }),
      });
      flash("Студент передан компании");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (enrollments.loading && !enrollments.data) return <LoadingBlock />;
  const list = (enrollments.data || []).filter((en) => !id || String(en.id) === String(id));
  const person = id ? list[0] : null;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Обучение"
        title={id ? person?.student_name || "Студент" : "Студенты"}
        subtitle={
          id
            ? person?.request_title || "Карточка одного обучения"
            : "Список студентов. Задачи, файлы и проверка — на карточке."
        }
        actions={id ? <Link className="btn ghost" to="/mentor/enrollments">К списку</Link> : null}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={enrollments.reload}>{enrollments.error}</ErrorText>
      {!id && (
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "active", label: "Идут" },
            { value: "completed", label: "Завершены" },
            { value: "dropped", label: "Прерваны" },
            { value: "all", label: "Все" },
          ]}
        />
      )}

      {!id && (
        list.length === 0 ? (
          <Panel>
            <EmptyState title="В этом списке никого нет" text="Выберите студентов в пуле контракта" />
          </Panel>
        ) : (
          <Panel accent>
            <ul className="list">
              {list.map((en) => {
                const { waiting, line } = brief(en);
                return (
                  <li key={en.id}>
                    <div>
                      <strong>{en.student_name}</strong>
                      <p>{en.request_title}</p>
                      <p>{line}</p>
                    </div>
                    <div className="actions">
                      <StatusPill tone={toneOfStatus("hire", en.hire_status)}>
                        {labelOf(HIRE_STATUS, en.hire_status)}
                      </StatusPill>
                      <Link className={waiting.length ? "btn primary" : "btn"} to={`/mentor/enrollments/${en.id}`}>
                        {waiting.length ? "Проверить" : "Открыть"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )
      )}

      {id && !person && (
        <Panel>
          <EmptyState title="Обучение не найдено" text="Вернитесь к списку студентов" />
        </Panel>
      )}

      {person && (
        <>
          <Panel
            title="Ход обучения"
            subtitle={brief(person).line}
            accent
            actions={
              <StatusPill tone={toneOfStatus("hire", person.hire_status)}>
                {labelOf(HIRE_STATUS, person.hire_status)}
              </StatusPill>
            }
          >
            <ProgressTrack hireStatus={person.hire_status} taskProgress={person.task_progress} />
            {person.hire_status === "training" && (
              <div className="actions" style={{ marginTop: "0.85rem" }}>
                <button className="btn ok" onClick={() => markReady(person.id)}>Передать компании</button>
              </div>
            )}
          </Panel>

          <Panel title="Задачи" subtitle="Сдача и файл — у задачи. Комментарий пишется перед решением.">
            {(person.tasks || []).length === 0 ? (
              <EmptyState title="Задач нет" text="Выдайте первую задачу ниже" />
            ) : (
              <div className="task-list">
              {[...person.tasks]
                .sort((a, b) => (TASK_ORDER[a.status] ?? 9) - (TASK_ORDER[b.status] ?? 9))
                .map((task) => (
                  <article className={`task-card is-${task.status}`} key={task.id}>
                    <header>
                      <h3>{task.title}</h3>
                      <StatusPill tone={toneOfStatus("task", task.status)}>
                        {labelOf(TASK_STATUS, task.status)}
                      </StatusPill>
                    </header>
                    {task.description ? <p className="hint">{task.description}</p> : null}
                    {task.feedback?.student_submission ? (
                      <p className="quote">
                        <strong>Сдача студента</strong>
                        {task.feedback.student_submission}
                      </p>
                    ) : null}
                    <FileList
                      files={task.files}
                      taskId={task.id}
                      label="Файл студента"
                      onError={(text) => flash(text)}
                    />
                    {task.status === "submitted" && (
                      <div className="stack">
                        <label className="field">
                          Комментарий к этой задаче
                          <textarea
                            rows={3}
                            value={notes[task.id] || ""}
                            onChange={(e) => setNotes((current) => ({ ...current, [task.id]: e.target.value }))}
                            placeholder="Что принято или что поправить"
                          />
                        </label>
                        <div className="actions">
                          <button className="btn ok" onClick={() => reviewTask(task.id, "done")}>Принять</button>
                          <button className="btn danger" onClick={() => reviewTask(task.id, "revision")}>На доработку</button>
                        </div>
                      </div>
                    )}
                    {task.status === "todo" && (
                      <div className="actions">
                        <button type="button" className="btn" onClick={() => removeTask(task.id)}>Удалить задачу</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Panel>

          <CurriculumPanel requestId={person.training_request} canEdit />
          <ReviewForm userId={person.student} title={`Отзыв о студенте ${person.student_name}`} />

          <Panel title="Новая задача">
            <div className="stack">
              <label className="field">
                Название
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Например: практический кейс"
                />
              </label>
              <div className="actions">
                <button className="btn primary" onClick={() => addTask(person.id)}>Выдать задачу</button>
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
