import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { SelectField } from "../../components/FormFields";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function SkillsPage({ role }) {
  const isMentor = role === "mentor";
  const skills = useApi("/skills/");
  const mine = useApi("/me/skills/");
  const profile = useApi(isMentor ? "/profiles/mentor/" : "/profiles/student/");
  const meta = useApi("/meta/choices/");
  const { msg, flash } = useToast();
  const [skillId, setSkillId] = useState("");
  const [level, setLevel] = useState(isMentor ? 4 : 2);
  const [busy, setBusy] = useState(false);

  async function addSkill(e) {
    e.preventDefault();
    if (!skillId) return;
    setBusy(true);
    try {
      await api("/me/skills/", {
        method: "POST",
        body: JSON.stringify({ skill: Number(skillId), level: Number(level) }),
      });
      flash("Навык добавлен");
      setSkillId("");
      await mine.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  async function removeSkill(id) {
    try {
      await api(`/me/skills/${id}/`, { method: "DELETE" });
      flash("Навык убран");
      await mine.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (skills.loading || mine.loading) return <LoadingBlock />;
  const list = mine.data || [];
  const levels = meta.data?.levels || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow={isMentor ? "Ментор" : "Студент"}
        title={isMentor ? "Мой стек" : "Профиль навыков"}
        subtitle={
          isMentor
            ? "Навыки, уровень и ёмкость участвуют в подборе под запрос компании."
            : "Самооценка стека нужна, чтобы ментор видел пересечение с вакансией."
        }
        actions={
          <Link className="btn ghost" to={isMentor ? "/mentor/profile" : "/student/profile"}>
            Анкета
          </Link>
        }
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={() => { skills.reload(); mine.reload(); }}>{skills.error || mine.error}</ErrorText>

      <Panel title="Сейчас в профиле" accent>
        {profile.data && (
          <p className="hint">
            {isMentor
              ? `Ёмкость ${profile.data.capacity} · свободно ${profile.data.remaining_capacity ?? "—"} · формат ${profile.data.format || "—"} · город ${profile.data.city || "—"}`
              : `Цель: ${profile.data.target_role || profile.data.goal || "не указана"} · формат ${profile.data.format || "—"} · уровень ${profile.data.current_level}→${profile.data.desired_level}`}
          </p>
        )}
        {list.length === 0 ? (
          <EmptyState title="Навыков пока нет" text="Добавьте стек — без него матчинг почти слепой." />
        ) : (
          <ul className="list">
            {list.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.skill_name}</strong>
                  <p>Уровень {item.level}</p>
                </div>
                <button type="button" className="btn danger" onClick={() => removeSkill(item.id)}>
                  Убрать
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Добавить навык">
        <form className="form-grid" onSubmit={addSkill}>
          <SelectField
            label="Навык из справочника"
            value={skillId}
            onChange={setSkillId}
            allowEmpty
            options={(skills.data || []).map((skill) => ({ value: skill.id, label: skill.name }))}
          />
          <SelectField label="Уровень" value={level} onChange={(value) => setLevel(Number(value))} options={levels} />
          <div className="field-span">
            <button className="btn primary" disabled={busy || !skillId}>
              {busy ? "…" : "Добавить"}
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
