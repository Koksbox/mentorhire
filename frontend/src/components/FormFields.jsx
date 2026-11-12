export function TextInput({ label, value, onChange, type = "text", min, max, rows, className }) {
  return (
    <label className={`field${className ? ` ${className}` : ""}`}>
      {label}
      {rows ? (
        <textarea rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          type={type}
          min={min}
          max={max}
          value={value ?? ""}
          onChange={(e) => onChange(type === "number" ? Number(e.target.value) : e.target.value)}
        />
      )}
    </label>
  );
}

export function SelectField({ label, value, onChange, options = [], allowEmpty, className }) {
  return (
    <label className={`field${className ? ` ${className}` : ""}`}>
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {allowEmpty && <option value="">—</option>}
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CheckboxField({ label, checked, onChange, className }) {
  return (
    <label className={`check-field${className ? ` ${className}` : ""}`}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function LevelHint({ from, to }) {
  return (
    <p className="hint level-hint">
      Уровни: {from ?? "?"} → {to ?? "?"} (1 новичок … 5 middle)
    </p>
  );
}
