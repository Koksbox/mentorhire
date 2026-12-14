import { Link } from "react-router-dom";
import NextStep, { mentorNextStep, mentorPathId } from "../../components/NextStep";
import PathSteps, { MENTOR_PATH } from "../../components/PathSteps";
import { MILESTONE_STATUS, TASK_STATUS, labelOf, toneOfStatus } from "../../labels";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid, StatusPill } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function MentorDashboard() {
  const analytics = useApi("/analytics/mentor/");
  const contracts = useApi("/contracts/");
  const enrollments = useApi("/enrollments/");

  if (analytics.loading) return <LoadingBlock />;

  const contractList = contracts.data || [];
  const enrollmentList = enrollments.data || [];
  const pendingReview = enrollmentList.flatMap((e) =>
    (e.tasks || []).filter((t) => t.status === "submitted").map((t) => ({ ...t, student: e.student_name, enrollmentId: e.id }))
  );
  const pendingMilestones = contractList.flatMap((c) =>
    (c.milestones || []).filter((m) => m.status === "pending").map((m) => ({ ...m, titleFull: c.request_title, contractId: c.id }))
  );

  const next = mentorNextStep({ contracts: contractList, enrollments: enrollmentList });
  const pathId = mentorPathId({ contracts: contractList, enrollments: enrollmentList });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Ментор"
        title="Обзор"
        subtitle="Вы выбираете студентов, ведёте обучение и сдаёте этапы компании на оплату."
        actions={
          <Link className="btn" to="/mentor/students">
            Пул студентов
          </Link>
        }
      />
      <ErrorText>{analytics.error}</ErrorText>

      <NextStep step={next} />
      <PathSteps steps={MENTOR_PATH} currentId={pathId} title="Ваш путь" />

      <StatGrid
        items={[
          { value: analytics.data?.contracts ?? "—", label: "Контрактов", to: "/mentor/contracts" },
          { value: analytics.data?.active_enrollments ?? "—", label: "Студентов", to: "/mentor/enrollments" },
          { value: analytics.data?.earnings ?? "—", label: "Заработок", to: "/mentor/analytics" },
          { value: pendingReview.length, label: "На проверке", to: "/mentor/enrollments" },
        ]}
      />

      <div className="grid-2">
        <Panel title="Очередь ревью" subtitle="Сначала разберите сданные работы" accent>
          {pendingReview.length === 0 ? (
            <EmptyState
              title="Нет работ на проверке"
              text="Когда студент сдаст задачу — она появится здесь."
              action={<Link className="btn" to="/mentor/enrollments">К обучению</Link>}
            />
          ) : (
            <ul className="list">
              {pendingReview.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.title}</strong>
                    <p>
                      {t.student} · {labelOf(TASK_STATUS, t.status)}
                    </p>
                  </div>
                  <Link className="btn primary" to={`/mentor/enrollments/${t.enrollmentId}`}>
                    Проверить
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Этапы к сдаче компании">
          {pendingMilestones.length === 0 ? (
            <EmptyState title="Нечего сдавать" text="Когда критерии этапа выполнены — сдайте его в контрактах." />
          ) : (
            <ul className="list">
              {pendingMilestones.slice(0, 5).map((m) => (
                <li key={m.id}>
                  <div>
                    <strong>{m.title}</strong>
                    <p>
                      {m.titleFull} · {m.amount}
                    </p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={toneOfStatus("milestone", m.status)}>
                      {labelOf(MILESTONE_STATUS, m.status)}
                    </StatusPill>
                    <Link className="btn" to={`/mentor/contracts/${m.contractId}`}>
                      Сдать
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
