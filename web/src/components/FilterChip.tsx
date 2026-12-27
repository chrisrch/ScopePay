type FilterChipProps = {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
};

export default function FilterChip({ label, count, active, onClick }: FilterChipProps) {
  return (
    <button
      className={`filter-chip${active ? " is-active" : ""}`}
      onClick={onClick}
      type="button"
      aria-pressed={active}
    >
      {label}
      <span className="filter-count">{count}</span>
    </button>
  );
}
