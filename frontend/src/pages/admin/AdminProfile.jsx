import { useAuth } from "../../auth";
import { PageHeader, Panel } from "../../components/ui";

export default function AdminProfile() {
  const { user } = useAuth();

  return (
    <div className="stack-page">
      <PageHeader
        eyebrow="Админ"
        title="Профиль"
        subtitle="Служебный кабинет платформы."
      />
      <Panel title="Аккаунт" accent>
        <p>
          <strong>{user?.display_name || user?.username}</strong>
        </p>
        <p className="hint">
          Логин {user?.username}
          {user?.email ? ` · ${user.email}` : ""}
        </p>
        <p className="hint">Смена пароля из кабинета в этой версии не подключена. Для демо пароль admin123.</p>
      </Panel>
    </div>
  );
}
