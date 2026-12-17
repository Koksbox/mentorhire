import { useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { CheckboxField, SelectField, TextInput } from "../../components/FormFields";
import { ReviewList } from "../../components/Reviews";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const EMPTY = {
  company_name: "",
  description: "",
  what_we_do: "",
  industry: "it_product",
  company_size: "11-50",
  website: "",
  city: "",
  primary_domain: "backend",
  roles_to_train: "",
  employee_type: "new_hire",
  skills_looking_for: "",
  entry_level: 1,
  target_level: 3,
  training_goals: "",
  hire_after_training: true,
  preferred_mentor_profile: "",
};

export default function CompanyProfile() {
  const { user, refreshMe } = useAuth();
  const profile = useApi("/profiles/company/");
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
      delete payload.user;
      delete payload.id;
      delete payload.industry_label;
      delete payload.primary_domain_label;
      delete payload.employee_type_label;
      await api("/profiles/company/", { method: "PATCH", body: JSON.stringify(payload) });
      flash("Профиль компании сохранён — эти данные участвуют в подборе менторов");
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
        eyebrow="Личный кабинет компании"
        title="Профиль и требования к обучению"
        subtitle="Чем занимаетесь, каких сотрудников учите, какие навыки и до какого уровня — основа матчинга."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{profile.error}</ErrorText>

      <form className="stack profile-form" onSubmit={save}>
        <Panel title="О компании" accent>
          <div className="form-grid">
            <TextInput label="Название" value={form.company_name} onChange={(v) => set("company_name", v)} />
            <TextInput label="Город" value={form.city} onChange={(v) => set("city", v)} />
            <SelectField label="Индустрия" value={form.industry} onChange={(v) => set("industry", v)} options={m.industries} />
            <SelectField label="Размер" value={form.company_size} onChange={(v) => set("company_size", v)} options={m.company_sizes} />
            <TextInput label="Сайт" value={form.website} onChange={(v) => set("website", v)} />
            <SelectField label="Основная сфера найма/обучения" value={form.primary_domain} onChange={(v) => set("primary_domain", v)} options={m.domains} />
            <TextInput className="field-span" label="Краткое описание" value={form.description} onChange={(v) => set("description", v)} rows={2} />
            <TextInput className="field-span" label="Что делает компания (продукты / услуги)" value={form.what_we_do} onChange={(v) => set("what_we_do", v)} rows={3} />
          </div>
        </Panel>

        <Panel title="Кого нужно обучить и какие навыки ищем">
          <div className="form-grid">
            <TextInput label="Роли для обучения" value={form.roles_to_train} onChange={(v) => set("roles_to_train", v)} />
            <SelectField label="Тип сотрудников" value={form.employee_type} onChange={(v) => set("employee_type", v)} options={m.employee_types} />
            <SelectField label="Входной уровень" value={form.entry_level} onChange={(v) => set("entry_level", Number(v))} options={m.levels} />
            <SelectField label="Целевой уровень знаний" value={form.target_level} onChange={(v) => set("target_level", Number(v))} options={m.levels} />
            <p className="hint level-hint field-span">
              Уровни: {form.entry_level} → {form.target_level} (1 новичок … 5 middle)
            </p>
            <TextInput className="field-span" label="Какие навыки ищете" value={form.skills_looking_for} onChange={(v) => set("skills_looking_for", v)} rows={3} />
            <TextInput className="field-span" label="Цели обучения" value={form.training_goals} onChange={(v) => set("training_goals", v)} rows={3} />
            <TextInput className="field-span" label="Какого ментора хотите" value={form.preferred_mentor_profile} onChange={(v) => set("preferred_mentor_profile", v)} rows={2} />
            <CheckboxField
              className="field-span"
              label="Планируем нанимать после успешного обучения"
              checked={form.hire_after_training}
              onChange={(v) => set("hire_after_training", v)}
            />
          </div>
        </Panel>

        <div className="form-actions">
          <button type="submit" className="btn primary">
            Сохранить профиль
          </button>
        </div>
      </form>
      {user ? <ReviewList userId={user.id} title="Отзывы о компании" /> : null}
    </div>
  );
}
