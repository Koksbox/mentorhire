import { Link } from "react-router-dom";

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function StatGrid({ items }) {
  return (
    <section className="stats">
      {items.map((item) => {
        const body = (
          <>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </>
        );
        return item.to ? (
          <Link key={item.label} to={item.to}>
            {body}
          </Link>
        ) : (
          <div key={item.label}>{body}</div>
        );
      })}
    </section>
  );
}

export function Panel({ title, subtitle, accent, children, actions }) {
  return (
    <section className={`panel ${accent ? "accent" : ""}`}>
      {(title || actions) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="hint">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function StatusPill({ children, tone = "neutral" }) {
  return <span className={`status-pill ${tone}`}>{children}</span>;
}

export function Banner({ children }) {
  if (!children) return null;
  return <p className="banner">{children}</p>;
}

export function LoadingBlock({ label = "Загрузка…" }) {
  return <div className="loading-block">{label}</div>;
}

export function ErrorText({ children, onRetry }) {
  if (!children) return null;
  return (
    <div className="error-row">
      <p className="error">{children}</p>
      {onRetry ? (
        <button type="button" className="btn ghost" onClick={onRetry}>
          Повторить
        </button>
      ) : null}
    </div>
  );
}

export function FilterChips({ value, onChange, options }) {
  return (
    <div className="chips" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={`chip ${value === option.value ? "on" : ""}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost" onClick={onClose}>
            Закрыть
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
