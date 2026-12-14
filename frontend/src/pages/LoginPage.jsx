import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { login } from "../api";
import { useAuth } from "../auth";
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
  const [username, setUsername] = useState("company");
  const [password, setPassword] = useState("company123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(username, password);
      await refreshMe();
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-layout">
      <section className="login-hero">
        <p className="eyebrow">Контрактное обучение</p>
        <h1>MentorHire</h1>
        <p className="lede">
          Компания резервирует бюджет. Ментор выбирает студентов и ведёт этапы.
          Студент идёт к офферу. Оплата — через escrow по результату.
        </p>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={toggle}>
            {theme === "dark" ? "Бежево-коричневая тема" : "Чёрно-красная тема"}
          </button>
        </div>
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
        <p className="hint">
          <Link to="/register">Регистрация</Link>
          {" · "}
          <Link to="/password-reset">Забыли пароль</Link>
          {" · "}
          <Link to="/">На главную</Link>
        </p>
        <p className="hint">Быстрый вход для демо защиты:</p>
        <div className="demo-row">
          {DEMOS.map((d) => (
            <button
              key={d.user}
              type="button"
              className="btn ghost"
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
  );
}
