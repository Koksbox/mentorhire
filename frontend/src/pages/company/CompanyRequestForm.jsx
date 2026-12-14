import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api";
import { SelectField, TextInput } from "../../components/FormFields";
import { Banner, ErrorText, LoadingBlock, PageHeader, Panel } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const EMPTY = {
  title: "Junior Python/Django под продукт",
  description: "Обучение под вакансию backend",
  budget: "250000",
  headcount: 2,
  role_to_train: "Junior Python/Django Developer",
  domain: "backend",
  employee_type: "new_hire",
  entry_level: 1,
  target_level: 3,
  skills_focus: "Django, PostgreSQL, REST API",
  success_criteria: "Учебный сервис + mock-интервью",
  skill_ids: [],
  skill_level: 3,
};

export default function CompanyRequestForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const existing = useApi(editing ? `/training-requests/${id}/` : null, { enabled: editing });
  const skills = useApi("/skills/");
  const meta = useApi("/meta/choices/");
  const company = useApi("/profiles/company/", { enabled: !editing });
  const { msg, flash } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [seeded, setSeeded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (seeded) return;
    if (editing) {
      if (!existing.data) return;
      const data = existing.data;
      setForm({
        ...EMPTY,
        ...data,
        budget: String(data.budget ?? ""),
        skill_ids: (data.required_skills || []).map((skill) => skill.skill_id),
        skill_level: data.required_skills?.[0]?.level || 3,
      });
      setSeeded(true);
      return;
    }
    if (company.loading) return;
    if (company.data) {
      setForm((current) => ({
        ...current,
        role_to_train: company.data.roles_to_train || current.role_to_train,
        domain: company.data.primary_domain || current.domain,
        employee_type: company.data.employee_type || current.employee_type,
        entry_level: company.data.entry_level || current.entry_level,
        target_level: company.data.target_level || current.target_level,
        skills_focus: company.data.skills_looking_for || current.skills_focus,
      }));
    }
    setSeeded(true);
  }, [seeded, editing, existing.data, company.data, company.loading]);

  const skillOptions = useMemo(() => {
    const all = skills.data || [];
    const preferred = all.filter((skill) =>
      ["python", "django", "postgresql", "react", "docker", "javascript"].includes(skill.slug)
    );
    return preferred.length ? preferred : all;
  }, [skills.data]);

  function toggleSkill(skillId) {
    setForm((current) => ({
      ...current,
      skill_ids: current.skill_ids.includes(skillId)
        ? current.skill_ids.filter((item) => item !== skillId)
        : [...current.skill_ids, skillId],
    }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    const payload = {
      title: form.title,
      description: form.description,
      budget: form.budget,
      headcount: Number(form.headcount),
      role_to_train: form.role_to_train,
      domain: form.domain,
      employee_type: form.employee_type,
      entry_level: Number(form.entry_level),
      target_level: Number(form.target_level),
      skills_focus: form.skills_focus,
      success_criteria: form.success_criteria,
      skill_ids: form.skill_ids,
      skill_levels: Object.fromEntries(form.skill_ids.map((skillId) => [skillId, Number(form.skill_level)])),
    };
    try {
      if (editing) {
        await api(`/training-requests/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
        flash("Запрос обновлён");
        navigate(`/company/requests/${id}`);
      } else {
        const created = await api("/training-requests/", { method: "POST", body: JSON.stringify(payload) });
        flash("Запрос создан");
        navigate(`/company/requests/${created.id}`);
      }
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  if (!seeded || (editing && existing.loading)) return <LoadingBlock />;
  const choices = meta.data || {};
  const locked = editing && existing.data && existing.data.status !== "open";

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title={editing ? "Редактировать запрос" : "Новый запрос"}
        subtitle="Название, стек, бюджет и сколько человек нужно довести до уровня."
        actions={<Link className="btn ghost" to="/company/requests">К списку</Link>}
      />
      <Banner>{msg}</Banner>
      <ErrorText>{existing.error}</ErrorText>
      {locked && <p className="inline-callout">Запрос уже не в статусе «открыт». Сохранение всё равно обновит карточку.</p>}

      <Panel title="Параметры" accent>
        <form className="stack" onSubmit={onSubmit}>
          <TextInput label="Название" value={form.title} onChange={(value) => setForm({ ...form, title: value })} />
          <TextInput label="Описание" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={2} />
          <TextInput label="Кого обучить" value={form.role_to_train} onChange={(value) => setForm({ ...form, role_to_train: value })} />
          <div className="row">
            <SelectField label="Сфера" value={form.domain} onChange={(value) => setForm({ ...form, domain: value })} options={choices.domains} />
            <SelectField label="Тип сотрудников" value={form.employee_type} onChange={(value) => setForm({ ...form, employee_type: value })} options={choices.employee_types} />
          </div>
          <div className="row">
            <SelectField label="С уровня" value={form.entry_level} onChange={(value) => setForm({ ...form, entry_level: Number(value) })} options={choices.levels} />
            <SelectField label="До уровня" value={form.target_level} onChange={(value) => setForm({ ...form, target_level: Number(value) })} options={choices.levels} />
          </div>
          <TextInput label="Фокус навыков" value={form.skills_focus} onChange={(value) => setForm({ ...form, skills_focus: value })} rows={2} />
          <TextInput label="Критерий успеха" value={form.success_criteria} onChange={(value) => setForm({ ...form, success_criteria: value })} rows={2} />
          <div className="row">
            <TextInput label="Бюджет" type="number" value={form.budget} onChange={(value) => setForm({ ...form, budget: value })} />
            <TextInput label="Сколько человек" type="number" min={1} value={form.headcount} onChange={(value) => setForm({ ...form, headcount: value })} />
          </div>
          <SelectField
            label="Уровень тегов навыков"
            value={form.skill_level}
            onChange={(value) => setForm({ ...form, skill_level: Number(value) })}
            options={choices.levels}
          />
          <div className="chips">
            {skillOptions.map((skill) => (
              <button
                type="button"
                key={skill.id}
                className={`chip ${form.skill_ids.includes(skill.id) ? "on" : ""}`}
                onClick={() => toggleSkill(skill.id)}
              >
                {skill.name}
              </button>
            ))}
          </div>
          <button className="btn primary" disabled={busy}>
            {busy ? "…" : editing ? "Сохранить" : "Создать запрос"}
          </button>
        </form>
      </Panel>
    </div>
  );
}
