"use client";

import ButtonGroup from "@/components/ButtonGroup";
import { EXERCISE_KIND_LABELS } from "@/lib/constants";

const KIND_OPTIONS = Object.entries(EXERCISE_KIND_LABELS).map(([value, label]) => ({ value, label }));

let nextTempId = 1;
export function newExercise() {
  return {
    tempId: nextTempId++,
    name: "",
    kind: "sprint",
    sets: 3,
    targetReps: "",
    targetDistance: "",
    targetTime: "",
    targetWeight: "",
    restNote: "",
  };
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1 block text-xs text-subtext">{label}</label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime";

// Bouwer voor de optionele, gestructureerde oefeningen binnen een sessie (naast het
// vrije "Inhoud"-veld). Dit is alleen de PLANNING (afstand/gewicht, aantal, rust) - de
// atleet vult de daadwerkelijk gelopen tijden en getilde gewichten pas later zelf in,
// bij het invullen van de sessie op de RPE-pagina.
export default function ExerciseEditor({ exercises, onChange }) {
  function update(tempId, field, value) {
    onChange(exercises.map((ex) => (ex.tempId === tempId ? { ...ex, [field]: value } : ex)));
  }

  function remove(tempId) {
    onChange(exercises.filter((ex) => ex.tempId !== tempId));
  }

  function add() {
    onChange([...exercises, newExercise()]);
  }

  return (
    <div className="space-y-3">
      {exercises.length > 0 && (
        <p className="text-xs text-subtext">
          Dit is alleen de planning. De atleet vult de echt gelopen tijden / getilde gewichten zelf in bij het
          invullen van de sessie.
        </p>
      )}

      {exercises.map((ex) => (
        <div key={ex.tempId} className="space-y-3 rounded-lg border border-white/10 p-3">
          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              value={ex.name}
              onChange={(e) => update(ex.tempId, "name", e.target.value)}
              placeholder="bv. 150m of Squat"
              className={`flex-1 ${inputClass}`}
            />
            <button type="button" onClick={() => remove(ex.tempId)} className="text-sm text-red-300 underline">
              verwijderen
            </button>
          </div>

          <ButtonGroup options={KIND_OPTIONS} value={ex.kind} onChange={(v) => update(ex.tempId, "kind", v)} columns={2} />

          {ex.kind === "sprint" ? (
            <>
              <Field label="Aantal herhalingen">
                <input
                  type="number"
                  min={1}
                  value={ex.sets}
                  onChange={(e) => update(ex.tempId, "sets", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Afstand (m)">
                <input
                  type="number"
                  step="0.1"
                  placeholder="bv. 150"
                  value={ex.targetDistance}
                  onChange={(e) => update(ex.tempId, "targetDistance", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Richttijd per herhaling (s, optioneel)">
                <input
                  type="number"
                  step="0.01"
                  placeholder="bv. 21.5"
                  value={ex.targetTime}
                  onChange={(e) => update(ex.tempId, "targetTime", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Rust (optioneel, vrije tekst)">
                <input
                  type="text"
                  value={ex.restNote}
                  onChange={(e) => update(ex.tempId, "restNote", e.target.value)}
                  placeholder="bv. r=4min, R=8min"
                  className={inputClass}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="Aantal sets">
                <input
                  type="number"
                  min={1}
                  value={ex.sets}
                  onChange={(e) => update(ex.tempId, "sets", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Reps per set">
                <input
                  type="number"
                  min={1}
                  value={ex.targetReps}
                  onChange={(e) => update(ex.tempId, "targetReps", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Richtgewicht (kg, optioneel)">
                <input
                  type="number"
                  step="0.5"
                  value={ex.targetWeight}
                  onChange={(e) => update(ex.tempId, "targetWeight", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Rust (optioneel, vrije tekst)">
                <input
                  type="text"
                  value={ex.restNote}
                  onChange={(e) => update(ex.tempId, "restNote", e.target.value)}
                  placeholder="bv. r=90s"
                  className={inputClass}
                />
              </Field>
            </>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="w-full rounded-lg border border-dashed border-white/20 py-2 text-sm text-subtext hover:border-lime/50 hover:text-lime"
      >
        + Oefening toevoegen
      </button>
    </div>
  );
}
