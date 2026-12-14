import { Link } from "react-router-dom";
import NextStep, { studentNextStep, studentPathId } from "../../components/NextStep";
import PathSteps, { STUDENT_PATH } from "../../components/PathSteps";
import ProgressTrack from "../../components/ProgressTrack";
import { HIRE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function StudentDashboard() {
  const enrollments = useApi("/enrollments/");
  const contracts = useApi("/contracts/");

  if (enrollments.loading) return <LoadingBlock />;

  const enrollmentList = enrollments.data || [];
  const contractList = contracts.data || [];
  const openTasks = enrollmentList.flatMap((e) =>
    (e.tasks || [])
      .filter((t) => ["todo", "in_progress", "revision"].includes(t.status))
      .map((t) => ({ ...t, enrollmentId: e.id }))
  );
  const available = contractList.filter(
    (c) => c.status === "active" && !enrollmentList.some((e) => e.contract === c.id)
  );

  const next = studentNextStep({ contracts: contractList, enrollments: enrollmentList });
  const pathId = studentPathId({ enrollments: enrollmentList });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Студент"
        title="Обзор"
        subtitle="Заявка ментору → задачи → готовность → решение компании."
        actions={
          <Link className="btn" to="/student/contracts">
            Смотреть контракты
          </Link>
        }
      />
      <ErrorText>{enrollments.error}</ErrorText>

      <NextStep step={next} />
      <PathSteps steps={STUDENT_PATH} currentId={pathId} title="Ваш путь" />

      <StatGrid
        items={[
          { value: enrollmentList.length, label: "Активных обучений", to: "/student/enrollments" },
          { value: openTasks.length, label: "Открытых задач", to: "/student/enrollments" },
          { value: available.length, label: "Доступных контрактов", to: "/student/contracts" },
        ]}
      />

      <div className="grid-2">
        <Panel title="Мой прогресс" accent>
          {enrollmentList.length === 0 ? (
            <EmptyState
              title="Вы ещё не в обучении"
              text="Подайте заявку ментору — компания не назначает студентов напрямую."
              action={<Link className="btn primary" to="/student/contracts">К контрактам</Link>}
            />
          ) : (
            enrollmentList.map((en) => (
              <div key={en.id} className="contract">
                <header>
                  <strong>{en.request_title}</strong>
                  <StatusPill tone={toneOfStatus("hire", en.hire_status)}>
                    {labelOf(HIRE_STATUS, en.hire_status)}
                  </StatusPill>
                </header>
                <ProgressTrack hireStatus={en.hire_status} taskProgress={en.task_progress} />
                <p className="hint">
                  Ментор {en.mentor_name} · компания {en.company_name}
                </p>
              </div>
            ))
          )}
        </Panel>
        <Panel title="Что сделать" subtitle="Только ваши задачи — остальное у ментора и HR">
          {openTasks.length === 0 ? (
            <EmptyState
              title="Нет срочных задач"
              text="Когда ментор выдаст задание или вернёт на доработку — оно появится здесь."
              action={<Link className="btn" to="/student/enrollments">Обучение</Link>}
            />
          ) : (
            <ul className="list">
              {openTasks.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.title}</strong>
                    <p>{labelOf(TASK_STATUS, t.status)}</p>
                  </div>
                  <Link className="btn primary" to={`/student/enrollments/${t.enrollmentId}`}>
                    {t.status === "revision" ? "Исправить" : "Сдать"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
