import { Link } from "react-router-dom";
import NextStep, { mentorNextStep } from "../../components/NextStep";
import RoleStory from "../../components/RoleStory";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function MentorDashboard() {
  const analytics = useApi("/analytics/mentor/");
  const contracts = useApi("/contracts/");
  const enrollments = useApi("/enrollments/");

  if (analytics.loading) return <LoadingBlock />;

  const contractList = (contracts.data || []).filter((item) => item.status === "active");
  const enrollmentList = (enrollments.data || []).filter((item) => item.status === "active");
  const pendingReview = enrollmentList.flatMap((e) =>
    (e.tasks || []).filter((t) => t.status === "submitted").map((t) => ({ ...t, student: e.student_name, enrollmentId: e.id }))
  );
  const pendingMilestones = contractList.flatMap((c) =>
    (c.milestones || []).filter((m) => m.status === "pending").map((m) => ({ ...m, titleFull: c.request_title, contractId: c.id }))
  );

  const next = mentorNextStep({ contracts: contractList, enrollments: enrollmentList });

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Ментор"
        title="Обзор"
        subtitle="Одна очередь: проверка работ или сдача этапа компании."
        actions={
          <Link className="btn" to="/mentor/students">
            Пул студентов
          </Link>
        }
      />
      <ErrorText>{analytics.error}</ErrorText>

      <NextStep step={next} />
      <RoleStory
        items={[
          "Студентов набираете вы, в пределах свободных мест.",
          "Сначала проверка задачи, потом сдача этапа компании.",
          "Подписать документ можно только когда очередь дошла до вас.",
        ]}
      />

      <StatGrid
        items={[
          { value: contractList.length, label: "Активных контрактов", to: "/mentor/contracts" },
          { value: analytics.data?.active_enrollments ?? "—", label: "Студентов", to: "/mentor/enrollments" },
          { value: analytics.data?.earnings ?? "—", label: "Заработок", to: "/mentor/analytics" },
          { value: pendingReview.length, label: "На проверке", to: "/mentor/enrollments" },
        ]}
      />

      <Panel title="Сейчас" accent>
        {pendingReview.length === 0 && pendingMilestones.length === 0 ? (
          <EmptyState
            title="Очередь пуста"
            text="Сданная задача или этап к оплате появятся здесь."
            action={<Link className="btn" to="/mentor/contracts">К контрактам</Link>}
          />
        ) : (
          <ul className="list">
            {pendingReview.slice(0, 3).map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.title}</strong>
                  <p>{t.student}</p>
                </div>
                <Link className="btn primary" to={`/mentor/enrollments/${t.enrollmentId}`}>Проверить</Link>
              </li>
            ))}
            {pendingMilestones.slice(0, 2).map((m) => (
              <li key={m.id}>
                <div>
                  <strong>{m.title}</strong>
                  <p>{m.titleFull} · {m.amount}</p>
                </div>
                <Link className="btn" to={`/mentor/contracts/${m.contractId}`}>Сдать</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
