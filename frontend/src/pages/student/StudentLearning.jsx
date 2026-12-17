import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, uploadFile } from "../../api";
import CurriculumPanel from "../../components/CurriculumPanel";
import FileList from "../../components/FileList";
import { ReviewForm } from "../../components/Reviews";
import ProgressTrack from "../../components/ProgressTrack";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { HIRE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { useApi, useToast } from "../../hooks/useApi";

const OPEN = ["todo", "in_progress", "revision"];
const TASK_ORDER = { revision: 0, todo: 1, in_progress: 2, submitted: 3, done: 4 };

function brief(en) {
  const tasks = en.tasks || [];
  const open = tasks.filter((task) => OPEN.includes(task.status));
  const waiting = tasks.filter((task) => task.status === "submitted");
  let line = "Задач пока нет";
  if (open.length === 1) line = `Нужно сдать: ${open[0].title}`;
  else if (open.length > 1) line = `Нужно сдать: ${open.length}`;
  else if (waiting.length) line = `На проверке: ${waiting.length}`;
  else if (tasks.length) line = "Все задачи сданы";
  return { open, line };
}

export default function StudentLearning() {
  const { id } = useParams();
  const [status, setStatus] = useState("active");
  const enrollments = useApi(
    id ? "/enrollments/" : status === "all" ? "/enrollments/" : `/enrollments/?status=${status}`
  );
  const { msg, flash } = useToast();
  const [texts, setTexts] = useState({});
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState(null);

  async function submitTask(task) {
    const file = picked[task.id];
    const text = (texts[task.id] || "").trim();
    const hasFile = Boolean(file) || (task.files || []).length > 0;
    if (!text && !hasFile) {
      flash("Напишите текст или прикрепите файл");
      return;
    }
    setBusy(task.id);
    try {
      if (file) await uploadFile(`/tasks/${task.id}/files/`, file);
      await api(`/tasks/${task.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: "submitted", student_submission: text }),
      });
      setPicked((current) => ({ ...current, [task.id]: null }));
      setTexts((current) => ({ ...current, [task.id]: "" }));
      flash("Отправлено ментору на ревью");
      await enrollments.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (enrollments.loading && !enrollments.data) return <LoadingBlock />;
  const list = (enrollments.data || []).filter((en) => !id || String(en.id) === String(id));
  const course = id ? list[0] : null;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Обучение"
        title={id ? course?.request_title || "Обучение" : "Мои обучения"}
        subtitle={
          id
            ? course ? `Ментор ${course.mentor_name}` : "Карточка одного обучения"
            : "Список обучений. Сдача и файлы — на карточке."
        }
        actions={id ? <Link className="btn ghost" to="/student/enrollments">К списку</Link> : null}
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
            <EmptyState
              title="В этом списке пусто"
              text="Дождитесь выбора ментором или подайте заявку"
              action={<Link className="btn primary" to="/student/contracts">К контрактам</Link>}
            />
          </Panel>
        ) : (
          <Panel accent>
            <ul className="list">
              {list.map((en) => {
                const { open, line } = brief(en);
                return (
                  <li key={en.id}>
                    <div>
                      <strong>{en.request_title}</strong>
                      <p>Ментор {en.mentor_name}</p>
                      <p>{line}</p>
                    </div>
                    <div className="actions">
                      <StatusPill tone={toneOfStatus("hire", en.hire_status)}>
                        {labelOf(HIRE_STATUS, en.hire_status)}
                      </StatusPill>
                      <Link className={open.length ? "btn primary" : "btn"} to={`/student/enrollments/${en.id}`}>
                        {open.length ? "Сдать" : "Открыть"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )
      )}

      {id && !course && (
        <Panel>
          <EmptyState title="Обучение не найдено" />
        </Panel>
      )}

      {course && (
        <>
          <Panel
            title="Ход"
            accent
            actions={
              <StatusPill tone={toneOfStatus("hire", course.hire_status)}>
                {labelOf(HIRE_STATUS, course.hire_status)}
              </StatusPill>
            }
          >
            <ProgressTrack hireStatus={course.hire_status} taskProgress={course.task_progress} />
          </Panel>

          <Panel title="Задачи" subtitle="Текст и файл отправляются вместе с этой задачей.">
            {(course.tasks || []).length === 0 ? (
              <EmptyState title="Задач пока нет" text="Ментор выдаст задание здесь" />
            ) : (
              <div className="task-list">
              {[...course.tasks]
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
                        <strong>Ваша сдача</strong>
                        {task.feedback.student_submission}
                      </p>
                    ) : null}
                    {task.feedback?.mentor_comment ? (
                      <p className="quote">
                        <strong>Комментарий ментора</strong>
                        {task.feedback.mentor_comment}
                      </p>
                    ) : null}
                    <FileList
                      files={task.files}
                      taskId={task.id}
                      label="Ваши файлы"
                      onError={(text) => flash(text)}
                    />
                    {OPEN.includes(task.status) && (
                      <div className="stack">
                        <label className="field">
                          Текст сдачи
                          <textarea
                            rows={3}
                            value={texts[task.id] || ""}
                            onChange={(e) => setTexts((current) => ({ ...current, [task.id]: e.target.value }))}
                            placeholder="Что сделано"
                          />
                        </label>
                        <div className="actions">
                          <label className="btn">
                            Прикрепить файл
                            <input
                              key={picked[task.id]?.name || `empty-${task.id}`}
                              type="file"
                              hidden
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                setPicked((current) => ({ ...current, [task.id]: file }));
                              }}
                            />
                          </label>
                          {picked[task.id] ? <span className="picked-name">{picked[task.id].name}</span> : null}
                          <button className="btn primary" disabled={busy === task.id} onClick={() => submitTask(task)}>
                            {task.status === "revision" ? "Сдать снова" : "Сдать работу"}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Panel>
          <CurriculumPanel requestId={course.training_request} canEdit={false} />
          <ReviewForm userId={course.mentor} title={`Отзыв о менторе ${course.mentor_name}`} />
        </>
      )}
    </div>
  );
}
