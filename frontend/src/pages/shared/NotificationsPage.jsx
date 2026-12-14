import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import { EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useInbox } from "../../hooks/useInbox";

export default function NotificationsPage() {
  const { user } = useAuth();
  const inbox = useInbox(user?.role);

  if (inbox.loading && inbox.items.length === 0) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Кабинет"
        title="Уведомления"
        subtitle="Здесь то, что ждёт вашего действия: этапы, задачи, споры и открытые запросы."
      />
      <ErrorText onRetry={inbox.reload}>{inbox.error}</ErrorText>
      <Panel accent>
        {inbox.items.length === 0 ? (
          <EmptyState title="Нет уведомлений" text="Когда появится сдача, заявка или спор — они будут здесь." />
        ) : (
          <ul className="list">
            {inbox.items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.text}</p>
                </div>
                <Link className="btn primary" to={item.to}>
                  Открыть
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
