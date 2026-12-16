import { useMemo, useState } from "react";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const AUDIENCES = [
  { value: "all", label: "Все" },
  { value: "company", label: "Компания" },
  { value: "mentor", label: "Ментор" },
  { value: "student", label: "Студент" },
  { value: "admin", label: "Админ" },
];

export default function FaqPage({ audience = "all", title = "FAQ", canEdit = false }) {
  const faq = useApi(`/faq/?audience=${audience}`);
  const { msg, flash } = useToast();
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState({ audience: "all", category: "", question: "", answer: "" });
  const [edit, setEdit] = useState(null);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of faq.data || []) {
      const key = item.category || "Общее";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return [...map.entries()];
  }, [faq.data]);

  async function createItem(e) {
    e.preventDefault();
    try {
      await api("/faq/admin/", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      flash("Вопрос добавлен");
      setDraft({ audience: "all", category: "", question: "", answer: "" });
      await faq.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      await api(`/faq/${edit.id}/`, {
        method: "PATCH",
        body: JSON.stringify(edit),
      });
      flash("Вопрос обновлён");
      setEdit(null);
      await faq.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function remove(id) {
    if (!window.confirm("Удалить вопрос?")) return;
    try {
      await api(`/faq/${id}/`, { method: "DELETE" });
      flash("Вопрос удалён");
      await faq.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (faq.loading && !faq.data) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Справка"
        title={title}
        subtitle="Ответы по ролям. Администратор ещё создаёт и правит вопросы."
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={faq.reload}>{faq.error}</ErrorText>

      {canEdit && (
        <Panel title={edit ? "Правка вопроса" : "Новый вопрос"} accent>
          <form className="stack" onSubmit={edit ? saveEdit : createItem}>
            <label className="field">
              Аудитория
              <select
                value={edit ? edit.audience : draft.audience}
                onChange={(e) => (edit
                  ? setEdit({ ...edit, audience: e.target.value })
                  : setDraft({ ...draft, audience: e.target.value }))}
              >
                {AUDIENCES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Категория
              <input
                value={edit ? edit.category : draft.category}
                onChange={(e) => (edit
                  ? setEdit({ ...edit, category: e.target.value })
                  : setDraft({ ...draft, category: e.target.value }))}
              />
            </label>
            <label className="field">
              Вопрос
              <input
                required
                value={edit ? edit.question : draft.question}
                onChange={(e) => (edit
                  ? setEdit({ ...edit, question: e.target.value })
                  : setDraft({ ...draft, question: e.target.value }))}
              />
            </label>
            <label className="field">
              Ответ
              <textarea
                required
                rows={3}
                value={edit ? edit.answer : draft.answer}
                onChange={(e) => (edit
                  ? setEdit({ ...edit, answer: e.target.value })
                  : setDraft({ ...draft, answer: e.target.value }))}
              />
            </label>
            {edit && (
              <label className="field">
                <input
                  type="checkbox"
                  checked={Boolean(edit.is_published)}
                  onChange={(e) => setEdit({ ...edit, is_published: e.target.checked })}
                />
                {" "}Опубликован
              </label>
            )}
            <div className="actions">
              <button className="btn primary" type="submit">{edit ? "Сохранить" : "Добавить"}</button>
              {edit && (
                <button className="btn ghost" type="button" onClick={() => setEdit(null)}>Отмена</button>
              )}
            </div>
          </form>
        </Panel>
      )}

      {grouped.length === 0 ? (
        <Panel>
          <EmptyState title="FAQ пока пуст" />
        </Panel>
      ) : (
        grouped.map(([category, items]) => (
          <Panel key={category} title={category} accent>
            <ul className="faq-list">
              {items.map((item) => {
                const opened = openId === item.id;
                return (
                  <li key={item.id} className={`faq-item ${opened ? "open" : ""}`}>
                    <button type="button" className="faq-q" onClick={() => setOpenId(opened ? null : item.id)}>
                      <span>{item.question}</span>
                      <em>{opened ? "−" : "+"}</em>
                    </button>
                    {opened && <div className="faq-a">{item.answer}</div>}
                    {canEdit && (
                      <div className="actions">
                        <button type="button" className="btn" onClick={() => setEdit({ ...item })}>Править</button>
                        <button type="button" className="btn danger" onClick={() => remove(item.id)}>Удалить</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
