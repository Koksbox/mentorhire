import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { ReviewBlock, ReviewForm } from "../../components/Reviews";
import { TextInput } from "../../components/FormFields";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function StudentCompanies() {
  const { id } = useParams();
  const list = useApi(id ? null : "/companies/", { enabled: !id });
  const company = useApi(id ? `/companies/${id}/` : null, { enabled: Boolean(id) });
  const { msg, flash } = useToast();
  const [letter, setLetter] = useState("");
  const [vacancy, setVacancy] = useState("");
  const [busy, setBusy] = useState("");

  async function send(kind) {
    if (letter.trim().length < 10) {
      flash("Напишите, почему вам подходит эта компания");
      return;
    }
    if (kind === "mentor_request" && !vacancy) {
      flash("Выберите открытую вакансию");
      return;
    }
    setBusy(kind);
    try {
      await api(`/companies/${id}/`, {
        method: "POST",
        body: JSON.stringify({
          kind,
          training_request: vacancy ? Number(vacancy) : null,
          cover_letter: letter.trim(),
        }),
      });
      flash(kind === "direct" ? "Заявка отправлена компании" : "Запрос на подбор ментора отправлен");
      setLetter("");
    } catch (err) {
      flash(String(err.message || err));
    } finally {
      setBusy("");
    }
  }

  if ((id && company.loading && !company.data) || (!id && list.loading && !list.data)) {
    return <LoadingBlock />;
  }

  if (!id) {
    const rows = list.data || [];
    return (
      <div className="stack-page">
        <PageHeader
          eyebrow="Студент"
          title="Компании"
          subtitle="Откройте компанию, чтобы увидеть суть, вакансии и постоянных менторов."
        />
        <ErrorText onRetry={list.reload}>{list.error}</ErrorText>
        {rows.length === 0 ? (
          <Panel>
            <EmptyState title="Компаний пока нет" />
          </Panel>
        ) : (
          <Panel accent>
            <ul className="list">
              {rows.map((row) => (
                <li key={row.id}>
                  <div>
                    <strong>{row.company_name}</strong>
                    <p>{row.city || "Город не указан"} · {row.industry_label}</p>
                    <p>{row.description || "Описание появится в карточке компании"}</p>
                  </div>
                  <div className="actions">
                    <span className="hint">вакансий: {row.open_requests}</span>
                    <Link className="btn" to={`/student/companies/${row.id}`}>Открыть</Link>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    );
  }

  const data = company.data;
  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title={data?.company_name || "Компания"}
        subtitle={[data?.city, data?.industry_label].filter(Boolean).join(" · ")}
        actions={<Link className="btn ghost" to="/student/companies">К списку</Link>}
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={company.reload}>{company.error}</ErrorText>
      {data && (
        <>
          <Panel title="Суть" accent>
            <p>{data.description || "Краткое описание не заполнено."}</p>
            {data.what_we_do ? <p className="hint">{data.what_we_do}</p> : null}
            {data.roles_to_train ? <p className="hint">Роли: {data.roles_to_train}</p> : null}
            {data.skills_looking_for ? <p className="hint">Навыки: {data.skills_looking_for}</p> : null}
            {data.training_goals ? <p className="hint">Цели обучения: {data.training_goals}</p> : null}
            {data.website ? <p className="hint">{data.website}</p> : null}
          </Panel>

          <Panel title="Открытые вакансии">
            {(data.requests || []).length === 0 ? (
              <EmptyState title="Открытых вакансий нет" text="Прямую заявку всё равно можно отправить" />
            ) : (
              <ul className="list">
                {data.requests.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.role_to_train || "Роль не указана"}</p>
                      <p>Бюджет {item.budget} · мест {item.headcount}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Постоянные менторы" subtitle="Менторы с действующим контрактом этой компании">
            {(data.mentors || []).length === 0 ? (
              <EmptyState title="Постоянных менторов пока нет" />
            ) : (
              <div className="task-list">
                {data.mentors.map((mentor) => (
                  <article className="task-card" key={mentor.id}>
                    <header>
                      <h3>{mentor.name}</h3>
                      <span className="hint">рейтинг {mentor.rating || "—"} · контрактов {mentor.contracts}</span>
                    </header>
                    <ReviewForm userId={mentor.id} title={`Отзыв о менторе ${mentor.name}`} />
                  </article>
                ))}
              </div>
            )}
          </Panel>

          <ReviewBlock userId={data.id} listTitle="Отзывы о компании" formTitle="Отзыв о компании" />

          <Panel title="Заявка в компанию">
            <div className="stack">
              <label className="field">
                Вакансия
                <select value={vacancy} onChange={(event) => setVacancy(event.target.value)}>
                  <option value="">Без вакансии</option>
                  {(data.requests || []).map((item) => (
                    <option key={item.id} value={item.id}>{item.title}</option>
                  ))}
                </select>
              </label>
              <TextInput label="Сопроводительное" value={letter} onChange={setLetter} rows={4} />
              <div className="actions">
                <button className="btn primary" type="button" disabled={busy === "direct"} onClick={() => send("direct")}>
                  Подать заявку
                </button>
                <button className="btn" type="button" disabled={busy === "mentor_request"} onClick={() => send("mentor_request")}>
                  Попросить подобрать ментора
                </button>
              </div>
              <p className="hint">
                Прямая заявка — если навыки уже подходят. Запрос на ментора — компания выберет преподавателя по открытой вакансии.
              </p>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
