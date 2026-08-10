"use client";

import { Fragment } from "react";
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
    roundNumber: 1,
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

// Genereert een platte lijst rijen, met een serienummer per ronde (bv. "2 rondes van
// 50,60,70" -> serie 1 = rijen 50/60/70, serie 2 = rijen 50/60/70), zodat de tabel
// straks een zichtbare knip tussen series kan tonen.
function generateTargets(ex) {
  const rounds = Math.max(1, Number(ex.rounds) || 1);
  const rows = [];

  if (ex.kind === "sprint") {
    const distances = parseSprintPattern(ex.pattern);
    for (let r = 0; r < rounds; r++) {
      distances.forEach((d) => {
        rows.push(
          newTarget({
            roundNumber: r + 1,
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
            roundNumber: r + 1,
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

// Groepeert de rijen op roundNumber, in de volgorde waarin ze voorkomen (niet
// gesorteerd), zodat "Serie 1", "Serie 2", ... boven de bijbehorende rijen getoond kan
// worden.
function groupByRound(targets) {
  const order = [];
  const groups = new Map();
  targets.forEach((t) => {
    const round = t.roundNumber || 1;
    if (!groups.has(round)) {
      groups.set(round, []);
      order.push(round);
    }
    groups.get(round).push(t);
  });
  return order.map((round) => ({ round, rows: groups.get(round) }));
}

const cellInputClass =
  "w-full rounded-lg border border-white/10 bg-bg px-2 py-1.5 text-sm text-fg outline-none focus:border-lime";
const inputClass = cellInputClass;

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
// tijden / getilde gewichten pas later zelf in. Elke oefening is een platte tabel:
// één rij per herhaling/set, gegroepeerd in series (bv. "2x 3x70m" = 2 series van 3
// rijen). Voor snel invullen: typ het patroon + aantal rondes en klik "Genereer rijen" -
// daarna is elke rij nog los aanpasbaar (bv. als de ene herhaling harder moet dan de
// andere).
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

  // Voegt een rij toe aan de laatste serie (kopieert de waarden van de laatste rij als
  // startpunt, zodat je alleen nog hoeft aan te passen wat anders is).
  function addRowToLastSeries(ex) {
    const last = ex.targets[ex.targets.length - 1];
    const { tempId, ...lastValues } = last || {};
    update(ex.tempId, "targets", [...ex.targets, newTarget(lastValues)]);
  }

  // Start een nieuwe serie: één nieuwe (grotendeels lege) rij met een hoger serienummer.
  function addSeries(ex) {
    const maxRound = ex.targets.reduce((max, t) => Math.max(max, t.roundNumber || 1), 0);
    const last = ex.targets[ex.targets.length - 1];
    update(ex.tempId, "targets", [
      ...ex.targets,
      newTarget({
        roundNumber: maxRound + 1,
        targetDistance: last?.targetDistance ?? "",
        targetReps: last?.targetReps ?? "",
        restNote: last?.restNote ?? "",
      }),
    ]);
  }

  return (
    <div className="space-y-3">
      {exercises.length > 0 && (
        <p className="text-xs text-subtext">
          Dit is alleen de planning. De atleet vult de echt gelopen tijden / getilde gewichten zelf in bij het
          invullen van de sessie.
        </p>
      )}

      {exercises.map((ex) => {
        const groups = groupByRound(ex.targets);
        return (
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
                <Field label="Aantal series">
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
                Genereer rijen{ex.targets.length > 0 ? " (overschrijft de tabel hieronder)" : ""}
              </button>
            </div>

            {/* Platte tabel, gegroepeerd per serie */}
            {ex.targets.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-subtext">
                      <th className="w-6"></th>
                      {ex.kind === "sprint" ? (
                        <>
                          <th className="px-1 pb-1">Afstand (m)</th>
                          <th className="px-1 pb-1">Richttijd (s)</th>
                          <th className="px-1 pb-1">Intens. (%)</th>
                        </>
                      ) : (
                        <>
                          <th className="px-1 pb-1">Reps</th>
                          <th className="px-1 pb-1">Gewicht (kg)</th>
                        </>
                      )}
                      <th className="px-1 pb-1">Rust</th>
                      <th className="w-6"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map(({ round, rows }) => (
                      <Fragment key={round}>
                        {groups.length > 1 && (
                          <tr key={`series-${round}`}>
                            <td colSpan={ex.kind === "sprint" ? 6 : 5} className="pb-1 pt-2 text-xs font-semibold text-lime">
                              Serie {round}
                            </td>
                          </tr>
                        )}
                        {rows.map((t, i) => (
                          <tr key={t.tempId}>
                            <td className="pr-1 py-1 text-xs text-subtext">{i + 1}</td>
                            {ex.kind === "sprint" ? (
                              <>
                                <td className="px-1 py-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={t.targetDistance}
                                    onChange={(e) => updateTarget(ex, t.tempId, "targetDistance", e.target.value)}
                                    className={cellInputClass}
                                  />
                                </td>
                                <td className="px-1 py-1">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={t.targetTime}
                                    onChange={(e) => updateTarget(ex, t.tempId, "targetTime", e.target.value)}
                                    className={cellInputClass}
                                  />
                                </td>
                                <td className="px-1 py-1">
                                  <input
                                    type="number"
                                    step="1"
                                    value={t.intensityPct}
                                    onChange={(e) => updateTarget(ex, t.tempId, "intensityPct", e.target.value)}
                                    className={cellInputClass}
                                  />
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-1 py-1">
                                  <input
                                    type="number"
                                    value={t.targetReps}
                                    onChange={(e) => updateTarget(ex, t.tempId, "targetReps", e.target.value)}
                                    className={cellInputClass}
                                  />
                                </td>
                                <td className="px-1 py-1">
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={t.targetWeight}
                                    onChange={(e) => updateTarget(ex, t.tempId, "targetWeight", e.target.value)}
                                    className={cellInputClass}
                                  />
                                </td>
                              </>
                            )}
                            <td className="px-1 py-1">
                              <input
                                type="text"
                                value={t.restNote}
                                onChange={(e) => updateTarget(ex, t.tempId, "restNote", e.target.value)}
                                className={cellInputClass}
                              />
                            </td>
                            <td className="py-1 text-center">
                              <button
                                type="button"
                                onClick={() => removeTarget(ex, t.tempId)}
                                className="text-xs text-red-300 underline"
                              >
                                x
                              </button>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => addRowToLastSeries(ex)}
                className="flex-1 rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
              >
                + regel toevoegen
              </button>
              <button
                type="button"
                onClick={() => addSeries(ex)}
                className="flex-1 rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
              >
                + nieuwe serie
              </button>
            </div>
          </div>
        );
      })}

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
