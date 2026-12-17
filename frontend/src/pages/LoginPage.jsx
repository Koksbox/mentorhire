import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../api";
import { useAuth } from "../auth";
import BrandMark from "../components/BrandMark";
import SiteFooter from "../components/SiteFooter";
import { ROLE_HOME } from "../navConfig";
import { useTheme } from "../theme";

const DEMOS = [
  { user: "company", pass: "company123", label: "Компания" },
  { user: "mentor", pass: "mentor123", label: "Ментор" },
  { user: "student1", pass: "student123", label: "Студент" },
  { user: "admin", pass: "admin123", label: "Админ" },
];

export default function LoginPage() {
  const { user, refreshMe } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [username, setUsername] = useState("company");
  const [password, setPassword] = useState("company123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.role) return;
    navigate(ROLE_HOME[user.role] || "/", { replace: true });
  }, [user, navigate]);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(username, password);
      await refreshMe();
    } catch (err) {
      setError(err.status === 401 ? "Неверный логин или пароль" : String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="with-footer login-stage">
      <button type="button" className="login-theme" onClick={toggle}>
        {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
      </button>
      <div className="login-scene">
        <section className="login-hero">
          <BrandMark word={false} className="brand-hero" />
          <p className="eyebrow">Контрактное обучение</p>
          <h1>MentorHire</h1>
          <p className="lede">
            Компания резервирует бюджет. Ментор выбирает студентов и ведёт этапы. Студент идёт к офферу. Оплата — через escrow по результату.
          </p>
        </section>
        <form className="login-card" onSubmit={onSubmit}>
          <h2>Вход в кабинет</h2>
          <label className="field">
            Логин
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </label>
          <label className="field">
            Пароль
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? "Входим…" : "Войти"}
          </button>
          <div className="login-links">
            <Link to="/register">Регистрация</Link>
            <Link to="/password-reset">Забыли пароль</Link>
            <Link to="/">На главную</Link>
          </div>
          <p className="hint">Быстрый вход для демо защиты</p>
          <div className="login-demos">
            {DEMOS.map((d) => (
              <button
                key={d.user}
                type="button"
                className={username === d.user ? "on" : ""}
                onClick={() => {
                  setUsername(d.user);
                  setPassword(d.pass);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </form>
      </div>
      <SiteFooter />
    </div>
  );
}
