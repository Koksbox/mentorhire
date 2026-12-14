import { useMemo, useState } from "react";
import { api } from "../../api";
import { Banner, EmptyState, ErrorText, FilterChips, LoadingBlock, PageHeader, Panel, StatusPill } from "../../components/ui";
import { useApi, useToast } from "../../hooks/useApi";

const ROLES = [
  { value: "all", label: "Все" },
  { value: "company", label: "Компании" },
  { value: "mentor", label: "Менторы" },
  { value: "student", label: "Студенты" },
  { value: "admin", label: "Админы" },
];

const ROLE_LABEL = {
  company: "Компания",
  mentor: "Ментор",
  student: "Студент",
  admin: "Админ",
};

export default function AdminUsers() {
  const users = useApi("/users/");
  const { msg, flash } = useToast();
  const [role, setRole] = useState("all");
  const [busy, setBusy] = useState(null);

  const list = useMemo(
    () => (users.data || []).filter((user) => role === "all" || user.role === role),
    [users.data, role]
  );

  async function toggle(user) {
    const next = user.is_active ? "заблокировать" : "разблокировать";
    if (!window.confirm(`${next} ${user.username}?`)) return;
    setBusy(user.id);
    try {
      await api(`/users/${user.id}/block/`, { method: "POST", body: "{}" });
      flash(user.is_active ? "Пользователь заблокирован" : "Пользователь снова активен");
      await users.reload();
    } catch (err) {
      flash(String(err.message));
    } finally {
      setBusy(null);
    }
  }

  if (users.loading) return <LoadingBlock />;

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Пользователи"
        subtitle="Роли кабинетов и блокировка входа."
      />
      <Banner>{msg}</Banner>
      <ErrorText onRetry={users.reload}>{users.error}</ErrorText>
      <FilterChips value={role} onChange={setRole} options={ROLES} />
      <Panel accent>
        {list.length === 0 ? (
          <EmptyState title="Никого нет" />
        ) : (
          <ul className="list">
            {list.map((user) => (
              <li key={user.id}>
                <div>
                  <strong>{user.display_name || user.username}</strong>
                  <p>
                    {user.username} · {ROLE_LABEL[user.role] || user.role}
                    {user.email ? ` · ${user.email}` : ""}
                  </p>
                </div>
                <div className="actions">
                  <StatusPill tone={user.is_active ? "ok" : "danger"}>
                    {user.is_active ? "Активен" : "Заблокирован"}
                  </StatusPill>
                  <button className="btn" disabled={busy === user.id} onClick={() => toggle(user)}>
                    {user.is_active ? "Блокировать" : "Разблокировать"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
