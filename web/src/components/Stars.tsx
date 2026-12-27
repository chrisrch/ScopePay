type StarsProps = {
  value: number;
  size?: number;
  /** When provided, renders clickable stars for picking a rating. */
  onChange?: (value: number) => void;
};

function Star({ size, filled }: { size: number; filled: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8L12 3.6Z" />
    </svg>
  );
}

/** Five-star rating. Read-only by default; pass onChange for an input. */
export default function Stars({ value, size = 16, onChange }: StarsProps) {
  if (!onChange) {
    const rounded = Math.round(value);
    return (
      <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span className={n <= rounded ? "star is-filled" : "star"} key={n}>
            <Star size={size} filled={n <= rounded} />
          </span>
        ))}
      </span>
    );
  }

  return (
    <span className="stars stars-input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={n <= value ? "star is-filled" : "star"}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
          onClick={() => onChange(n)}
        >
          <Star size={size} filled={n <= value} />
        </button>
      ))}
    </span>
  );
}
