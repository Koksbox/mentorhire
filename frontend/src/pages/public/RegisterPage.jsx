import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, login } from "../../api";
import { useAuth } from "../../auth";
import BrandMark from "../../components/BrandMark";
import SiteFooter from "../../components/SiteFooter";
import { ROLE_HOME } from "../../navConfig";

const ROLES = [
  { value: "company", label: "Компания" },
  { value: "mentor", label: "Ментор" },
  { value: "student", label: "Студент" },
];

export default function RegisterPage() {
  const { user, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    role: "student",
    display_name: "",
    company_name: "",
  });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.role) return;
    navigate(ROLE_HOME[user.role] || "/", { replace: true });
  }, [user, navigate]);

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    if (!consent) {
      setError("Отметьте согласие на обработку персональных данных.");
      return;
    }
    setBusy(true);
    try {
      await api("/auth/register/", {
        method: "POST",
        body: JSON.stringify({
          username: form.username.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          display_name: form.display_name.trim(),
          company_name: form.role === "company" ? form.company_name.trim() : "",
        }),
      });
      await login(form.username.trim(), form.password);
      await refreshMe();
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="with-footer">
    <div className="login-layout">
      <section className="login-hero">
        <BrandMark word={false} className="brand-hero" />
        <p className="eyebrow">Новый кабинет</p>
        <h1>Регистрация</h1>
        <p className="lede">
          Роль выбирается один раз: компания ставит запрос, ментор ведёт обучение, студент подаёт заявку.
        </p>
        <Link className="btn ghost" to="/">
          На главную
        </Link>
      </section>
      <form className="login-card" onSubmit={onSubmit}>
        <h2>Данные аккаунта</h2>
        <label className="field">
          Роль
          <select value={form.role} onChange={(e) => set("role", e.target.value)}>
            {ROLES.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Логин
          <input value={form.username} onChange={(e) => set("username", e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          Имя на платформе
          <input value={form.display_name} onChange={(e) => set("display_name", e.target.value)} />
        </label>
        {form.role === "company" && (
          <label className="field">
            Название компании
            <input value={form.company_name} onChange={(e) => set("company_name", e.target.value)} />
          </label>
        )}
        <label className="field">
          Email
          <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
        </label>
        <label className="field">
          Пароль
          <input
            type="password"
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            autoComplete="new-password"
            minLength={6}
            required
          />
        </label>
        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Даю <Link to="/legal/consent">согласие</Link> на обработку персональных данных и принимаю{" "}
            <Link to="/legal/terms">соглашение</Link>.
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Создаём…" : "Зарегистрироваться"}
        </button>
        <p className="hint">
          Уже есть кабинет? <Link to="/login">Войти</Link>
        </p>
      </form>
    </div>
    <SiteFooter />
    </div>
  );
}
