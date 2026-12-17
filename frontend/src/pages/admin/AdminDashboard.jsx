import { Link } from "react-router-dom";
import RoleStory from "../../components/RoleStory";
import { ErrorText, LoadingBlock, PageHeader, StatGrid } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function AdminDashboard() {
  const stats = useApi("/analytics/admin/");
  const disputes = useApi("/disputes/?status=open");
  const cancellations = useApi("/cancel-requests/?status=pending");

  if (stats.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Обзор"
        subtitle="Четыре числа. Журнал, споры и навыки — отдельные разделы."
        actions={<Link className="btn" to="/admin/ledger">Журнал</Link>}
      />
      <RoleStory
        items={[
          "Спор решает, уйдут деньги ментору или вернутся компании. Пока он открыт, выплата стоит.",
          "Одобрение отмены платит уже сданные этапы и возвращает остаток резерва.",
          "Журнал показывает резерв, выплату ментору и комиссию платформы.",
        ]}
      />
      <ErrorText>{stats.error}</ErrorText>
      <StatGrid
        items={[
          { value: stats.data?.users ?? "—", label: "Пользователи", to: "/admin/users" },
          { value: stats.data?.active_contracts ?? "—", label: "Активные контракты" },
          { value: stats.data?.gmv_released ?? "—", label: "Выплачено", to: "/admin/analytics/gmv" },
          { value: (disputes.data || []).length, label: "Открытые споры", to: "/admin/disputes" },
          { value: (cancellations.data || []).length, label: "Заявки на отмену", to: "/admin/cancellations" },
        ]}
      />
    </div>
  );
}
