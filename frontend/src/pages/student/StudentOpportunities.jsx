import { Link } from "react-router-dom";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function StudentOpportunities() {
  const contracts = useApi("/contracts/?status=active");
  const enrollments = useApi("/enrollments/");

  const enrolled = new Set((enrollments.data || []).filter((item) => item.status === "active").map((e) => e.contract));
  const rows = [...(contracts.data || [])].sort((a, b) => {
    const rank = (item) => {
      if (enrolled.has(item.id)) return 0;
      if (String(item.request_title || "").startsWith("[объём]")) return 2;
      return 1;
    };
    return rank(a) - rank(b);
  });

  if (contracts.loading && !contracts.data) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Контракты"
        title="Куда можно подать заявку"
        subtitle="Текст заявки пишется на следующем экране."
      />
      <ErrorText onRetry={contracts.reload}>{contracts.error}</ErrorText>

      <Panel accent>
        {rows.length === 0 ? (
          <EmptyState title="Пока нет открытых контрактов" />
        ) : (
          <ul className="list">
            {rows.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>#{c.id} {c.request_title}</strong>
                  <p>
                    компания {c.company_name} · ментор {c.mentor_name}
                    {enrolled.has(c.id) ? " · вы уже зачислены" : ""}
                  </p>
                </div>
                <Link className="btn" to={enrolled.has(c.id) ? "/student/enrollments" : `/student/contracts/${c.id}`}>
                  {enrolled.has(c.id) ? "Уже в обучении" : "Заявка"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
