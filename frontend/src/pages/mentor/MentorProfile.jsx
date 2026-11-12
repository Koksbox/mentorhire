import { useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { SelectField, TextInput } from "../../components/FormFields";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const EMPTY = {
  bio: "",
  experience_years: 1,
  format: "online",
  city: "",
  capacity: 2,
  portfolio_url: "",
  domain: "backend",
  industries: "",
  specializations: "",
  current_role: "",
  languages: "Русский",
  who_i_seek: "",
  student_min_level: 1,
  student_max_level: 3,
  outcome_level: 3,
  prepares_for_roles: "",
  teaching_approach: "",
  looking_for_companies: "",
};

export default function MentorProfile() {
  const { refreshMe } = useAuth();
  const profile = useApi("/profiles/mentor/");
  const skills = useApi("/skills/");
  const mySkills = useApi("/me/skills/");
  const meta = useApi("/meta/choices/");
  const { msg, flash } = useToast();
  const [form, setForm] = useState(null);
  const [skillId, setSkillId] = useState("");
  const [level, setLevel] = useState(4);

  useEffect(() => {
    if (profile.data) setForm({ ...EMPTY, ...profile.data });
  }, [profile.data]);

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e) {
    e.preventDefault();
    try {
      const payload = { ...form };
      ["user", "id", "rating", "completed_contracts", "remaining_capacity", "active_enrollments_count", "domain_label"].forEach(
        (k) => delete payload[k]
      );
      await api("/profiles/mentor/", { method: "PATCH", body: JSON.stringify(payload) });
      flash("Профиль ментора сохранён — сфера и уровни влияют на матчинг");
      await profile.reload();
      await refreshMe();
    } catch (err) {
      flash(String(err.message));
    }
  }

  async function addSkill(e) {
    e.preventDefault();
    if (!skillId) return;
    try {
      await api("/me/skills/", {
        method: "POST",
        body: JSON.stringify({ skill: Number(skillId), level: Number(level) }),
      });
      flash("Навык добавлен");
      setSkillId("");
      await mySkills.reload();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (profile.loading || !form) return <LoadingBlock />;
  const m = meta.data || {};
  const skillList = mySkills.data || [];

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Личный кабинет ментора"
        title="Сфера, навыки и кого вы берёте"
        subtitle="Компании видят вашу экспертизу; студенты попадают в ваш диапазон уровней."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{profile.error}</ErrorText>

      <form className="stack profile-form" onSubmit={save}>
        <Panel title="Экспертиза и сфера" accent>
          <div className="form-grid">
            <SelectField label="Сфера, в которой помогаете" value={form.domain} onChange={(v) => set("domain", v)} options={m.domains} />
            <TextInput label="Текущая роль / грейд" value={form.current_role} onChange={(v) => set("current_role", v)} />
            <TextInput label="Опыт (лет)" type="number" min={0} value={form.experience_years} onChange={(v) => set("experience_years", v)} />
            <TextInput label="Ёмкость (студентов одновременно)" type="number" min={1} value={form.capacity} onChange={(v) => set("capacity", v)} />
            <SelectField label="Формат" value={form.format} onChange={(v) => set("format", v)} options={m.formats} />
            <TextInput label="Город" value={form.city} onChange={(v) => set("city", v)} />
            <TextInput label="Индустрии опыта" value={form.industries} onChange={(v) => set("industries", v)} />
            <TextInput label="Языки" value={form.languages} onChange={(v) => set("languages", v)} />
            <TextInput className="field-span" label="О себе" value={form.bio} onChange={(v) => set("bio", v)} rows={3} />
            <TextInput className="field-span" label="Специализации / стек" value={form.specializations} onChange={(v) => set("specializations", v)} rows={2} />
            <TextInput className="field-span" label="Портфолио URL" value={form.portfolio_url} onChange={(v) => set("portfolio_url", v)} />
          </div>
        </Panel>

        <Panel title="Кого ищете и до какого уровня доводите">
          <div className="form-grid">
            <TextInput className="field-span" label="Кого берёте в менти" value={form.who_i_seek} onChange={(v) => set("who_i_seek", v)} rows={3} />
            <SelectField label="Мин. уровень студента" value={form.student_min_level} onChange={(v) => set("student_min_level", Number(v))} options={m.levels} />
            <SelectField label="Макс. уровень на входе" value={form.student_max_level} onChange={(v) => set("student_max_level", Number(v))} options={m.levels} />
            <SelectField label="До какого уровня доводите" value={form.outcome_level} onChange={(v) => set("outcome_level", Number(v))} options={m.levels} />
            <TextInput label="К каким ролям готовите" value={form.prepares_for_roles} onChange={(v) => set("prepares_for_roles", v)} />
            <p className="hint level-hint field-span">
              Уровни: {form.student_min_level}–{form.student_max_level} → {form.outcome_level} (1 новичок … 5 middle)
            </p>
            <TextInput className="field-span" label="Подход к обучению" value={form.teaching_approach} onChange={(v) => set("teaching_approach", v)} rows={3} />
            <TextInput className="field-span" label="Какие запросы компаний интересны" value={form.looking_for_companies} onChange={(v) => set("looking_for_companies", v)} rows={2} />
          </div>
        </Panel>

        <div className="form-actions">
          <button type="submit" className="btn primary">
            Сохранить профиль
          </button>
        </div>
      </form>

      <Panel title="Навыки (теги для матчинга)">
        {skillList.length > 0 ? (
          <div className="skill-tags">
            {skillList.map((s) => (
              <span key={s.id} className="skill-tag">
                {s.skill_name}
                <em>L{s.level}</em>
              </span>
            ))}
          </div>
        ) : (
          <p className="hint">Пока нет навыков — добавьте стек для матчинга.</p>
        )}
        <form className="form-grid skill-add" onSubmit={addSkill}>
          <SelectField
            label="Навык"
            value={skillId}
            onChange={setSkillId}
            allowEmpty
            options={(skills.data || []).map((s) => ({ value: s.id, label: s.name }))}
          />
          <SelectField label="Уровень" value={level} onChange={(v) => setLevel(Number(v))} options={m.levels || []} />
          <div className="field-span skill-add-actions">
            <button type="submit" className="btn">
              Добавить навык
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
