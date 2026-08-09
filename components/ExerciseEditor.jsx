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
    targets: [],
    // Scratch-velden, alleen gebruikt om targets te genereren - worden niet zelf opgeslagen.
    pattern: "",
    rounds: "1",
    defaultRest: "",
    defaultTime: "",
    defaultIntensity: "",
  };
}

function newTarget(overrides = {}) {
  return {
    tempId: nextTempId++,
    targetDistance: "",
    targetTime: "",
    intensityPct: "",
    targetReps: "",
    targetWeight: "",
    restNote: "",
    ...overrides,
  };
}

// "50,60,70,90" -> [50, 60, 70, 90]
function parseSprintPattern(input) {
  return input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => Number(s))
    .filter((n) => !Number.isNaN(n) && n > 0);
}

// "10x40,8x50,6x60,4x70" -> [{reps:10, weight:40}, ...]. "x" is optioneel (bv. enkel "8,8,8").
function parseStrengthPattern(input) {
  return input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [repsPart, weightPart] = pair.toLowerCase().split("x");
      return {
        reps: Number(repsPart?.trim()),
        weight: weightPart ? Number(weightPart.trim()) : null,
      };
    })
    .filter((p) => !Number.isNaN(p.reps) && p.reps > 0);
}

function generateTargets(ex) {
  const rounds = Math.max(1, Number(ex.rounds) || 1);
  const rows = [];

  if (ex.kind === "sprint") {
    const distances = parseSprintPattern(ex.pattern);
    for (let r = 0; r < rounds; r++) {
      distances.forEach((d) => {
        rows.push(
          newTarget({
            targetDistance: d,
            targetTime: ex.defaultTime || "",
            intensityPct: ex.defaultIntensity || "",
            restNote: ex.defaultRest || "",
          })
        );
      });
    }
  } else {
    const pairs = parseStrengthPattern(ex.pattern);
    for (let r = 0; r < rounds; r++) {
      pairs.forEach((p) => {
        rows.push(
          newTarget({
            targetReps: p.reps,
            targetWeight: p.weight ?? "",
            restNote: ex.defaultRest || "",
          })
        );
      });
    }
  }

  return rows;
}

const inputClass =
  "w-full rounded-lg border border-white/10 bg-bg px-2 py-1.5 text-sm text-fg outline-none focus:border-lime";

function Field({ label, children, className }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs text-subtext">{label}</label>
      {children}
    </div>
  );
}

// Bouwer voor de optionele, gestructureerde oefeningen binnen een sessie (naast het
// vrije "Inhoud"-veld). Dit is alleen de PLANNING - de atleet vult de echt gelopen
// tijden / getilde gewichten pas later zelf in. Elke oefening bestaat uit een lijst
// losse rijen ("targets"), zodat een ladder (50-60-70-90m) of piramide (10x40, 8x50, ...)
// per rij een eigen doelwaarde kan hebben. Voor gewone rechte sets (bv. "3x8 @ 60kg")
// typ je gewoon één waarde in het patroon met het aantal rondes op 3 (of 1x en het
// patroon "8x60,8x60,8x60").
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

  function handleGenerate(ex) {
    update(ex.tempId, "targets", generateTargets(ex));
  }

  function updateTarget(ex, targetTempId, field, value) {
    update(
      ex.tempId,
      "targets",
      ex.targets.map((t) => (t.tempId === targetTempId ? { ...t, [field]: value } : t))
    );
  }

  function removeTarget(ex, targetTempId) {
    update(
      ex.tempId,
      "targets",
      ex.targets.filter((t) => t.tempId !== targetTempId)
    );
  }

  function addTarget(ex) {
    update(ex.tempId, "targets", [...ex.targets, newTarget()]);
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

          {/* Patroon-generator */}
          <div className="space-y-2 rounded-lg bg-bg/50 p-2">
            <Field label={ex.kind === "sprint" ? "Afstanden (m, komma-gescheiden)" : "Reps x gewicht (komma-gescheiden)"}>
              <input
                type="text"
                value={ex.pattern}
                onChange={(e) => update(ex.tempId, "pattern", e.target.value)}
                placeholder={ex.kind === "sprint" ? "bv. 150 of 50,60,70,90" : "bv. 8x60 of 10x40,8x50,6x60,4x70"}
                className={inputClass}
              />
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Aantal rondes">
                <input
                  type="number"
                  min={1}
                  value={ex.rounds}
                  onChange={(e) => update(ex.tempId, "rounds", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Standaard rust (optioneel)">
                <input
                  type="text"
                  value={ex.defaultRest}
                  onChange={(e) => update(ex.tempId, "defaultRest", e.target.value)}
                  placeholder="bv. r=6min"
                  className={inputClass}
                />
              </Field>
            </div>

            {ex.kind === "sprint" && (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Standaard richttijd (s, optioneel)">
                  <input
                    type="number"
                    step="0.01"
                    value={ex.defaultTime}
                    onChange={(e) => update(ex.tempId, "defaultTime", e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label="Standaard intensiteit (%, optioneel)">
                  <input
                    type="number"
                    step="1"
                    value={ex.defaultIntensity}
                    onChange={(e) => update(ex.tempId, "defaultIntensity", e.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleGenerate(ex)}
              className="w-full rounded-lg bg-lime/10 py-1.5 text-xs font-semibold text-lime hover:bg-lime/20"
            >
              Genereer rijen{ex.targets.length > 0 ? " (overschrijft de rijen hieronder)" : ""}
            </button>
          </div>

          {/* Bewerkbare rijenlijst */}
          {ex.targets.length > 0 && (
            <div className="space-y-2">
              {ex.targets.map((t, i) => (
                <div key={t.tempId} className="flex items-end gap-2 rounded-lg border border-white/5 p-2">
                  <span className="w-5 shrink-0 pb-1.5 text-xs text-subtext">{i + 1}</span>
                  {ex.kind === "sprint" ? (
                    <>
                      <Field label="Afstand (m)" className="flex-1">
                        <input
                          type="number"
                          step="0.1"
                          value={t.targetDistance}
                          onChange={(e) => updateTarget(ex, t.tempId, "targetDistance", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Richttijd (s)" className="flex-1">
                        <input
                          type="number"
                          step="0.01"
                          value={t.targetTime}
                          onChange={(e) => updateTarget(ex, t.tempId, "targetTime", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Intens. (%)" className="flex-1">
                        <input
                          type="number"
                          step="1"
                          value={t.intensityPct}
                          onChange={(e) => updateTarget(ex, t.tempId, "intensityPct", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    </>
                  ) : (
                    <>
                      <Field label="Reps" className="flex-1">
                        <input
                          type="number"
                          value={t.targetReps}
                          onChange={(e) => updateTarget(ex, t.tempId, "targetReps", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Gewicht (kg)" className="flex-1">
                        <input
                          type="number"
                          step="0.5"
                          value={t.targetWeight}
                          onChange={(e) => updateTarget(ex, t.tempId, "targetWeight", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    </>
                  )}
                  <Field label="Rust" className="flex-1">
                    <input
                      type="text"
                      value={t.restNote}
                      onChange={(e) => updateTarget(ex, t.tempId, "restNote", e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <button
                    type="button"
                    onClick={() => removeTarget(ex, t.tempId)}
                    className="pb-1.5 text-xs text-red-300 underline"
                  >
                    x
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => addTarget(ex)}
            className="w-full rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
          >
            + rij toevoegen
          </button>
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
