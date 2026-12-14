import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import SiteFooter from "../../components/SiteFooter";
import { ROLE_HOME } from "../../navConfig";

const COPY = {
  403: {
    title: "Нет доступа",
    text: "Этот кабинет принадлежит другой роли. Откройте свой главный экран.",
  },
  404: {
    title: "Страница не найдена",
    text: "Такого маршрута нет. Вернитесь на главную или в свой кабинет.",
  },
  500: {
    title: "Что-то сломалось",
    text: "Повторите действие чуть позже или вернитесь на главную.",
  },
};

export default function ErrorPage({ code = 404 }) {
  const { user } = useAuth();
  const copy = COPY[code] || COPY[404];
  const home = user ? ROLE_HOME[user.role] || "/" : "/";

  return (
    <div className="with-footer">
    <div className="error-page">
      <p className="eyebrow">{code}</p>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.text}</p>
      <div className="actions">
        <Link className="btn primary" to={home}>
          {user ? "В кабинет" : "На главную"}
        </Link>
        {!user && (
          <Link className="btn ghost" to="/login">
            Войти
          </Link>
        )}
      </div>
    </div>
    <SiteFooter />
    </div>
  );
}
