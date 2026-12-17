import { useState } from "react";
import { api } from "../api";
import { TextInput } from "./FormFields";
import { EmptyState, ErrorText, Panel } from "./ui";
import { useApi } from "../hooks/useApi";

export default function CurriculumPanel({ requestId, canEdit }) {
  const items = useApi(requestId ? `/training-requests/${requestId}/curriculum/` : null, {
    enabled: Boolean(requestId),
  });
  const [form, setForm] = useState({ title: "", control_title: "", control_text: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api(`/training-requests/${requestId}/curriculum/`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ title: "", control_title: "", control_text: "" });
      await items.reload();
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Навыки и контрольные"
      subtitle="На каждый навык — своя контрольная. Компания загружает программу, ментор может добавить свою."
    >
      <ErrorText>{items.error}</ErrorText>
      {(items.data || []).length === 0 ? (
        <EmptyState title="Программа ещё не загружена" text="Добавьте навык и условие контрольной" />
      ) : (
        <div className="task-list">
          {(items.data || []).map((item) => (
            <article className="task-card" key={item.id}>
              <header>
                <h3>{item.title}</h3>
                <span className="hint">{item.created_by_name}</span>
              </header>
              <p>
                <strong>Контрольная:</strong> {item.control_title}
              </p>
              <p className="quote">
                <strong>Условие</strong>
                {item.control_text}
              </p>
            </article>
          ))}
        </div>
      )}
      {canEdit && (
        <form className="stack" onSubmit={add} style={{ marginTop: "0.85rem" }}>
          <TextInput label="Навык или задача" value={form.title} onChange={(value) => setForm({ ...form, title: value })} />
          <TextInput
            label="Название контрольной"
            value={form.control_title}
            onChange={(value) => setForm({ ...form, control_title: value })}
          />
          <TextInput
            label="Условие контрольной"
            value={form.control_text}
            onChange={(value) => setForm({ ...form, control_text: value })}
            rows={3}
          />
          {error ? <p className="hint">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={busy}>
            Добавить
          </button>
        </form>
      )}
    </Panel>
  );
}
