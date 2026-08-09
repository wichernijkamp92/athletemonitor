"use client";

// Herbruikbare knoppenrij i.p.v. een schuifbalk of dropdown. `options` is een array
// van { value, label }. Zet `toggle` op true om een geselecteerde knop opnieuw te
// kunnen deselecteren (waarde wordt dan "").
export default function ButtonGroup({ options, value, onChange, columns = 5, toggle = false }) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(toggle && active ? "" : opt.value)}
            className={`rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
              active ? "bg-lime text-bg" : "border border-white/10 bg-bg text-fg hover:border-lime/50"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
