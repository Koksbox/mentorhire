import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import BrandMark from "./BrandMark";
import SiteFooter from "./SiteFooter";
import { useInbox } from "../hooks/useInbox";
import { ROLE_HOME, ROLE_NAV } from "../navConfig";
import { useTheme } from "../theme";

const ROLE_LABEL = {
  company: "Компания",
  mentor: "Ментор",
  student: "Студент",
  admin: "Админ",
};

export default function AppShell({ role }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const inbox = useInbox(role);
  const nav = ROLE_NAV[role] || { primary: [], more: [] };
  const moreActive = nav.more.some((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onDocClick(e) {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="app-frame topnav">
      <header className="top-nav">
        <div className="top-nav-inner">
          <NavLink to={ROLE_HOME[role] || "/"} className="top-brand" end>
            <BrandMark />
          </NavLink>

          <nav className="top-links" aria-label="Основная навигация">
            {nav.primary.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `top-link ${isActive ? "active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="top-actions" ref={menuRef}>
            <div className="top-user-block">
              <span className="top-user">{user?.display_name || user?.username}</span>
              <span className="top-role">{ROLE_LABEL[role] || role}</span>
            </div>

            <NavLink
              to={`/${role}/notifications`}
              className={({ isActive }) => `bell-btn ${isActive ? "active" : ""}`}
              aria-label="Уведомления"
            >
              Уведомления
              {inbox.items.length > 0 && <em>{inbox.items.length}</em>}
            </NavLink>

            <button
              type="button"
              className={`burger-btn ${menuOpen || moreActive ? "active" : ""}`}
              aria-label="Меню"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>

            {menuOpen && (
              <div className="burger-menu" role="menu">
                <p className="burger-label">Ещё</p>
                {nav.more.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    role="menuitem"
                    className={({ isActive }) => `burger-link ${isActive ? "active" : ""}`}
                  >
                    {item.label}
                  </NavLink>
                ))}
                <div className="burger-sep" />
                <button type="button" className="burger-link action" onClick={toggle}>
                  {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
                </button>
                <button type="button" className="burger-link action" onClick={logout}>
                  Выйти
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main-scroll">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
