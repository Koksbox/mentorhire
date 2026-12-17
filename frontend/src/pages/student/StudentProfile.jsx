import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { SelectField, TextInput } from "../../components/FormFields";
import { ReviewList } from "../../components/Reviews";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const EMPTY = {
  bio: "",
  goal: "",
  city: "",
  format: "online",
  status: "student",
  education: "",
  experience_summary: "",
  target_domain: "backend",
  target_role: "",
  current_level: 1,
  desired_level: 3,
  skills_have: "",
  skills_want: "",
  looking_for_mentor_in: "",
  availability_hours: 10,
  languages: "Русский",
  motivation: "",
};

export default function StudentProfile() {
  const { user, refreshMe } = useAuth();
  const profile = useApi("/profiles/student/");
  const meta = useApi("/meta/choices/");
  const { msg, flash } = useToast();
  const [form, setForm] = useState(null);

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
      ["user", "id", "learning_score", "target_domain_label", "status_label"].forEach((k) => delete payload[k]);
      await api("/profiles/student/", { method: "PATCH", body: JSON.stringify(payload) });
      flash("Профиль сохранён — менторы увидят сферу, уровень и цели");
      await profile.reload();
      await refreshMe();
    } catch (err) {
      flash(String(err.message));
    }
  }

  if (profile.loading || !form) return <LoadingBlock />;
  const m = meta.data || {};

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Личный кабинет студента"
        title="Цели, уровень и навыки"
        subtitle="От этого зависит, подберёт ли вас ментор под вакансию компании."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{profile.error}</ErrorText>

      <form className="stack profile-form" onSubmit={save}>
        <Panel title="Кто вы и куда идёте" accent>
          <div className="form-grid">
            <SelectField label="Статус" value={form.status} onChange={(v) => set("status", v)} options={m.student_statuses} />
            <SelectField label="Целевая сфера" value={form.target_domain} onChange={(v) => set("target_domain", v)} options={m.domains} />
            <TextInput label="Целевая роль" value={form.target_role} onChange={(v) => set("target_role", v)} />
            <TextInput label="Главная цель" value={form.goal} onChange={(v) => set("goal", v)} />
            <SelectField label="Формат" value={form.format} onChange={(v) => set("format", v)} options={m.formats} />
            <TextInput label="Город" value={form.city} onChange={(v) => set("city", v)} />
            <TextInput label="Часов в неделю" type="number" min={1} max={60} value={form.availability_hours} onChange={(v) => set("availability_hours", v)} />
            <TextInput label="Языки" value={form.languages} onChange={(v) => set("languages", v)} />
            <TextInput className="field-span" label="Образование" value={form.education} onChange={(v) => set("education", v)} />
            <TextInput className="field-span" label="Опыт (курсы, пет-проекты, работа)" value={form.experience_summary} onChange={(v) => set("experience_summary", v)} rows={3} />
            <TextInput className="field-span" label="О себе" value={form.bio} onChange={(v) => set("bio", v)} rows={2} />
          </div>
        </Panel>

        <Panel title="Уровень знаний и навыки">
          <div className="form-grid">
            <SelectField label="Текущий уровень" value={form.current_level} onChange={(v) => set("current_level", Number(v))} options={m.levels} />
            <SelectField label="Желаемый уровень" value={form.desired_level} onChange={(v) => set("desired_level", Number(v))} options={m.levels} />
            <p className="hint level-hint field-span">
              Уровни: {form.current_level} → {form.desired_level} (1 новичок … 5 middle)
            </p>
            <TextInput className="field-span" label="Что уже умею" value={form.skills_have} onChange={(v) => set("skills_have", v)} rows={3} />
            <TextInput className="field-span" label="Чему хочу научиться" value={form.skills_want} onChange={(v) => set("skills_want", v)} rows={3} />
            <TextInput className="field-span" label="Какого ментора ищу" value={form.looking_for_mentor_in} onChange={(v) => set("looking_for_mentor_in", v)} rows={2} />
            <TextInput className="field-span" label="Мотивация" value={form.motivation} onChange={(v) => set("motivation", v)} rows={2} />
          </div>
        </Panel>

        <div className="form-actions">
          <button type="submit" className="btn primary">
            Сохранить профиль
          </button>
        </div>
      </form>

      <Panel title="Навыки">
        <p className="hint">Самооценка стека — на отдельном экране. Ментор смотрит её при отборе.</p>
        <Link className="btn" to="/student/skills">Открыть навыки</Link>
      </Panel>
      {user ? <ReviewList userId={user.id} title="Отзывы о студенте" /> : null}
    </div>
  );
}
