import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { SelectField, TextInput } from "../../components/FormFields";
import { Banner, EmptyState, ErrorText, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

export default function CompanyRequests() {
  const requests = useApi("/training-requests/");
  const skills = useApi("/skills/");
  const meta = useApi("/meta/choices/");
  const company = useApi("/profiles/company/");
  const { msg, flash } = useToast();
  const [form, setForm] = useState({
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
  });
  const [busy, setBusy] = useState(false);
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (!company.data || prefilled) return;
    setForm((f) => ({
      ...f,
      role_to_train: company.data.roles_to_train || f.role_to_train,
      domain: company.data.primary_domain || f.domain,
      employee_type: company.data.employee_type || f.employee_type,
      entry_level: company.data.entry_level || f.entry_level,
      target_level: company.data.target_level || f.target_level,
      skills_focus: company.data.skills_looking_for || f.skills_focus,
    }));
    setPrefilled(true);
  }, [company.data, prefilled]);

  const skillOptions = useMemo(
    () =>
      (skills.data || []).filter((s) =>
        ["python", "django", "postgresql", "react", "docker", "javascript"].includes(s.slug)
      ),
    [skills.data]
  );

  async function createRequest(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/training-requests/", {
        method: "POST",
        body: JSON.stringify({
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
          skill_levels: Object.fromEntries(
            form.skill_ids.map((id) => [id, Number(form.skill_level)])
          ),
        }),
      });
      flash("Запрос создан с параметрами уровня и сферы");
      await requests.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(false);
    }
  }

  function toggleSkill(id) {
    setForm((f) => ({
      ...f,
      skill_ids: f.skill_ids.includes(id)
        ? f.skill_ids.filter((x) => x !== id)
        : [...f.skill_ids, id],
    }));
  }

  if (requests.loading) return <LoadingBlock />;
  const m = meta.data || {};

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Компания"
        title="Запросы на обучение"
        subtitle="Укажите роль, сферу, входной и целевой уровень — менторы матчятся по этим параметрам."
      />
      <Banner>{msg}</Banner>
      <ErrorText>{requests.error}</ErrorText>

      <div className="grid-2">
        <Panel title="Новый запрос" accent>
          <form className="stack" onSubmit={createRequest}>
            <TextInput label="Название" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <TextInput label="Описание" value={form.description} onChange={(v) => setForm({ ...form, description: v })} rows={2} />
            <TextInput label="Кого обучить (роль)" value={form.role_to_train} onChange={(v) => setForm({ ...form, role_to_train: v })} />
            <div className="row">
              <SelectField label="Сфера" value={form.domain} onChange={(v) => setForm({ ...form, domain: v })} options={m.domains} />
              <SelectField label="Тип сотрудников" value={form.employee_type} onChange={(v) => setForm({ ...form, employee_type: v })} options={m.employee_types} />
            </div>
            <div className="row">
              <SelectField label="С уровня" value={form.entry_level} onChange={(v) => setForm({ ...form, entry_level: Number(v) })} options={m.levels} />
              <SelectField label="До уровня" value={form.target_level} onChange={(v) => setForm({ ...form, target_level: Number(v) })} options={m.levels} />
            </div>
            <TextInput label="Фокус навыков" value={form.skills_focus} onChange={(v) => setForm({ ...form, skills_focus: v })} rows={2} />
            <TextInput label="Критерий успеха" value={form.success_criteria} onChange={(v) => setForm({ ...form, success_criteria: v })} rows={2} />
            <div className="row">
              <TextInput label="Бюджет" type="number" value={form.budget} onChange={(v) => setForm({ ...form, budget: v })} />
              <TextInput label="Кол-во человек" type="number" min={1} value={form.headcount} onChange={(v) => setForm({ ...form, headcount: v })} />
            </div>
            <SelectField
              label="Уровень тегов навыков"
              value={form.skill_level}
              onChange={(v) => setForm({ ...form, skill_level: Number(v) })}
              options={m.levels}
            />
            <div className="chips">
              {skillOptions.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={`chip ${form.skill_ids.includes(s.id) ? "on" : ""}`}
                  onClick={() => toggleSkill(s.id)}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <button className="btn primary" disabled={busy}>
              {busy ? "…" : "Создать запрос"}
            </button>
          </form>
        </Panel>

        <Panel title="Мои запросы">
          {(requests.data || []).length === 0 ? (
            <EmptyState title="Пока пусто" text="Создайте первый запрос слева" />
          ) : (
            <ul className="list">
              {(requests.data || []).map((r) => (
                <li key={r.id}>
                  <div>
                    <strong>{r.title}</strong>
                    <p>
                      {r.role_to_train || "роль не указана"} · {r.domain || "—"} · уровни{" "}
                      {r.entry_level}→{r.target_level} · бюджет {r.budget}
                    </p>
                    <p className="hint">
                      {(r.required_skills || []).map((s) => `${s.name} L${s.level}`).join(", ") || "без тегов"}
                    </p>
                  </div>
                  <div className="actions">
                    <StatusPill tone={r.status === "open" ? "hot" : "neutral"}>{r.status}</StatusPill>
                    {r.status === "open" && (
                      <Link className="btn primary" to={`/company/requests/${r.id}/match`}>
                        Подобрать ментора
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
