export default function BrandMark({ word = true, className = "" }) {
  return (
    <span className={`brand ${className}`.trim()}>
      <svg className="brand-mark" viewBox="0 0 78 46" aria-hidden="true">
        <g className="mark-m">
          <rect x="0" y="3" width="10" height="40" rx="2" />
          <rect x="24" y="3" width="10" height="40" rx="2" />
          <path d="M8 3 L17 34 L26 3 L20.5 3 L17 19 L13.5 3 Z" />
        </g>
        <g className="mark-h">
          <rect x="44" y="3" width="10" height="40" rx="2" />
          <rect x="68" y="3" width="10" height="40" rx="2" />
          <rect x="44" y="19" width="34" height="8" rx="2" />
        </g>
      </svg>
      {word ? <span className="brand-word">MentorHire</span> : null}
    </span>
  );
}
