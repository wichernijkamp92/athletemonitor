"use client";

import { scaleColor } from "@/lib/colors";

// Gekleurde knoppenschaal (bv. RPE 1-10 of welzijn 1-5). `direction="col"` stapelt
// de knoppen verticaal (hoogste waarde bovenaan, zoals een RPE-lijst), `direction="row"`
// zet ze naast elkaar (zoals de welzijn-scores).
export default function ScalePicker({
  values,
  labels,
  min,
  max,
  colorFrom,
  colorTo,
  value,
  onChange,
  direction = "row",
}) {
  const ordered = direction === "col" ? [...values].reverse() : values;

  return (
    <div
      className={direction === "col" ? "space-y-2" : "grid gap-2"}
      style={direction === "row" ? { gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` } : undefined}
    >
      {ordered.map((v) => {
        const { css, text } = scaleColor(v, min, max, colorFrom, colorTo);
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            style={{ backgroundColor: css, color: text }}
            className={`rounded-lg px-3 py-3 text-left transition-transform ${
              active ? "outline outline-2 outline-offset-1 outline-lime" : ""
            } ${direction === "row" ? "text-center" : ""}`}
          >
            <div className="text-base font-bold">{v}</div>
            <div className="text-xs font-medium opacity-90">{labels[v]}</div>
          </button>
        );
      })}
    </div>
  );
}
