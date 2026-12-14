import { Link } from "react-router-dom";

const LINKS = [
  { to: "/legal/privacy", label: "Политика ПДн" },
  { to: "/legal/consent", label: "Согласие" },
  { to: "/legal/terms", label: "Соглашение" },
  { to: "/legal/rkn", label: "Сведения для РКН" },
];

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <strong>MentorHire</strong>
          <p>Учебный проект. Персональные данные обрабатываются по политике на сайте.</p>
        </div>
        <nav aria-label="Документы">
          {LINKS.map((item) => (
            <Link key={item.to} to={item.to}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
