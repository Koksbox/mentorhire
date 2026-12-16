import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { REQUEST_STATUS, labelOf } from "../../labels";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const FILTERS = [
  { value: "all", label: "Все" },
  { value: "open", label: "Открытые" },
  { value: "matched", label: "С ментором" },
  { value: "closed", label: "Закрытые" },
  { value: "cancelled", label: "Отменённые" },
];

export default function CompanyRequests() {
  const [status, setStatus] = useState("all");
  const requests = useApi(status === "all" ? "/training-requests/" : `/training-requests/?status=${status}`);
  const { msg, flash } = useToast();

  async function closeRequest(id) {
    if (!window.confirm("Закрыть запрос? Строка останется, новые менторы на него не подберутся.")) return;
    try {
      await api(`/training-requests/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: "closed" }),
      });
      flash("Запрос закрыт");
      await requests.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (requests.loading && !requests.data) return <LoadingBlock />;
  const list = requests.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Мои запросы"
        subtitle="Сначала карточка вакансии, затем подбор ментора и контракт."
        actions={
          <Link className="btn primary" to="/company/requests/new">
            Создать
          </Link>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={requests.reload}>{requests.error}</ErrorText>
      <FilterChips value={status} onChange={setStatus} options={FILTERS} />

      <Panel accent>
        {list.length === 0 ? (
          <EmptyState
            title="У вас пока нет запросов"
            text="Создайте первый — укажите стек, бюджет и сколько человек нужно обучить."
            action={<Link className="btn primary" to="/company/requests/new">Создать запрос</Link>}
          />
        ) : (
          <ul className="list">
            {list.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <p>
                    {item.role_to_train || "роль не указана"} · бюджет {item.budget} · людей {item.headcount}
                  </p>
                  <p className="hint">
                    {(item.required_skills || []).map((skill) => `${skill.name} L${skill.level}`).join(", ") || "без тегов"}
                  </p>
                </div>
                <div className="actions">
                  <StatusPill tone={item.status === "open" ? "hot" : "neutral"}>
                    {labelOf(REQUEST_STATUS, item.status)}
                  </StatusPill>
                  <Link className="btn" to={`/company/requests/${item.id}`}>
                    {item.status === "open" ? "Матчи" : "Открыть"}
                  </Link>
                  {item.status === "open" && (
                    <Link className="btn ghost" to={`/company/requests/${item.id}/edit`}>
                      Изменить
                    </Link>
                  )}
                  {item.status !== "closed" && item.status !== "cancelled" && (
                    <button type="button" className="btn" onClick={() => closeRequest(item.id)}>
                      Закрыть
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
