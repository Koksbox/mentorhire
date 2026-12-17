import { Link } from "react-router-dom";
import BrandMark from "../../components/BrandMark";
import SiteFooter from "../../components/SiteFooter";

export default function PasswordResetPage() {
  return (
    <div className="with-footer">
    <div className="login-layout">
      <section className="login-hero">
        <BrandMark word={false} className="brand-hero" />
        <p className="eyebrow">Доступ</p>
        <h1>Восстановление пароля</h1>
        <p className="lede">
          Почтовый сброс в этой версии не подключён. Для защиты используйте демо-аккаунты на странице входа:
          company, mentor, student1, admin.
        </p>
        <div className="actions">
          <Link className="btn primary" to="/login">
            Ко входу
          </Link>
          <Link className="btn ghost" to="/">
            На главную
          </Link>
        </div>
      </section>
    </div>
    <SiteFooter />
    </div>
  );
}
