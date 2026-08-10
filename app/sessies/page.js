"use client";

import { useEffect, useState } from "react";
import PinGate from "@/components/PinGate";
import ConfirmDialog from "@/components/ConfirmDialog";
import ButtonGroup from "@/components/ButtonGroup";
import ExerciseEditor from "@/components/ExerciseEditor";
import {
  COACH_PIN,
  SESSION_TYPE_LABELS,
  SESSION_PART_OF_DAY,
  TRAINING_FOCUS_LABELS,
  EXERCISE_KIND_LABELS,
} from "@/lib/constants";
import {
  fetchSessions,
  createSession,
  updateSession,
  deleteSession,
  fetchSessionExercises,
  fetchSessionExerciseTargets,
  replaceSessionExercises,
} from "@/lib/api";
import { todayStr, formatDateNL } from "@/lib/date";

const EMPTY_FORM = {
  date: todayStr(),
  label: "",
  duration: "60",
  type: "training",
  trainingFocus: "",
  content: "",
};

const TYPE_OPTIONS = Object.entries(SESSION_TYPE_LABELS).map(([value, label]) => ({ value, label }));
const PART_OF_DAY_OPTIONS = SESSION_PART_OF_DAY.map((v) => ({ value: v, label: v }));
const TRAINING_FOCUS_OPTIONS = Object.entries(TRAINING_FOCUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

function sessionSummary(s) {
  const parts = [formatDateNL(s.date)];
  if (s.label) parts.push(s.label);
  parts.push(SESSION_TYPE_LABELS[s.type] || s.type);
  if (s.training_focus) parts.push(TRAINING_FOCUS_LABELS[s.training_focus] || s.training_focus);
  return `${parts.join(" - ")} (${s.duration} min)`;
}

// Groepeert een platte rijenlijst op het serienummer, in volgorde van voorkomen.
function groupRoundsGeneric(targets, roundKey) {
  const groups = new Map();
  const order = [];
  targets.forEach((t) => {
    const r = t[roundKey] || 1;
    if (!groups.has(r)) {
      groups.set(r, []);
      order.push(r);
    }
    groups.get(r).push(t);
  });
  return order.map((r) => groups.get(r));
}

// Vat de doelwaarden van een oefening samen tot leesbare tekst. Zijn alle rijen
// identiek (rechte sets), dan "Nx 150m" (of "2x 3x70m" bij meerdere gelijke series);
// verschillen ze (ladder/piramide), dan wordt de hele reeks uitgeschreven (bv.
// "50m-60m-70m-90m").
function summarizeTargets(ex, targets) {
  if (!targets || targets.length === 0) return ex.name;
  const first = targets[0];
  const rounds = groupRoundsGeneric(targets, "round_number");
  const evenRounds = rounds.length > 1 && rounds.every((r) => r.length === rounds[0].length);

  if (ex.kind === "sprint") {
    const allSame = targets.every((t) => t.target_distance === first.target_distance && t.target_time === first.target_time);
    if (allSame) {
      const dist = first.target_distance ? ` ${first.target_distance}m` : "";
      const time = first.target_time ? ` in ${first.target_time}s` : "";
      const rest = first.rest_note ? `, ${first.rest_note}` : "";
      const count = evenRounds ? `${rounds.length}x ${rounds[0].length}x` : `${targets.length}x`;
      return `${ex.name}: ${count}${dist}${time}${rest}`;
    }
    const list = targets.map((t) => (t.target_distance != null ? `${t.target_distance}m` : "?")).join("-");
    return `${ex.name}: ${list}`;
  }

  const allSame = targets.every((t) => t.target_reps === first.target_reps && t.target_weight === first.target_weight);
  if (allSame) {
    const weight = first.target_weight ? ` @ ${first.target_weight}kg` : "";
    const rest = first.rest_note ? `, ${first.rest_note}` : "";
    const count = evenRounds ? `${rounds.length}x ${rounds[0].length}x` : `${targets.length}x`;
    return `${ex.name}: ${count}${first.target_reps || "?"}${weight}${rest}`;
  }
  const list = targets.map((t) => `${t.target_reps ?? "?"}x${t.target_weight ?? "?"}kg`).join(", ");
  return `${ex.name}: ${list}`;
}

// Bouwt een leesbare tekstsamenvatting van de oefeningen uit de lokale bewerk-state,
// zodat die met één klik in het vrije "Inhoud"-veld gezet kan worden.
function buildContentFromExercises(exercises) {
  return exercises
    .filter((ex) => ex.name.trim() && ex.targets.length > 0)
    .map((ex) => {
      const first = ex.targets[0];
      const rounds = groupRoundsGeneric(ex.targets, "roundNumber");
      const evenRounds = rounds.length > 1 && rounds.every((r) => r.length === rounds[0].length);

      if (ex.kind === "sprint") {
        const allSame = ex.targets.every(
          (t) => t.targetDistance === first.targetDistance && t.targetTime === first.targetTime
        );
        if (allSame) {
          const dist = first.targetDistance ? ` ${first.targetDistance}m` : "";
          const time = first.targetTime ? ` in ${first.targetTime}s` : "";
          const rest = first.restNote ? `, ${first.restNote}` : "";
          const count = evenRounds ? `${rounds.length}x ${rounds[0].length}x` : `${ex.targets.length}x`;
          return `${count}${dist}${time}${rest}`;
        }
        const list = ex.targets.map((t) => (t.targetDistance ? `${t.targetDistance}m` : "?")).join("-");
        const rest = first.restNote ? `, ${first.restNote}` : "";
        return `${ex.name}: ${list}${rest}`;
      }
      const allSame = ex.targets.every(
        (t) => t.targetReps === first.targetReps && t.targetWeight === first.targetWeight
      );
      if (allSame) {
        const weight = first.targetWeight ? ` @ ${first.targetWeight}kg` : "";
        const rest = first.restNote ? `, ${first.restNote}` : "";
        const count = evenRounds ? `${rounds.length}x ${rounds[0].length}x` : `${ex.targets.length}x`;
        return `${ex.name} ${count}${first.targetReps || "?"}${weight}${rest}`;
      }
      const list = ex.targets.map((t) => `${t.targetReps ?? "?"}x${t.targetWeight ?? "?"}kg`).join(", ");
      return `${ex.name}: ${list}`;
    })
    .join("\n");
}

function SessionsManager() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [exercises, setExercises] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [exercisesBySession, setExercisesBySession] = useState({});
  const [targetsByExercise, setTargetsByExercise] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await fetchSessions();
      setSessions(data);

      const allExercises = await fetchSessionExercises(data.map((s) => s.id));
      const groupedExercises = {};
      allExercises.forEach((ex) => {
        if (!groupedExercises[ex.session_id]) groupedExercises[ex.session_id] = [];
        groupedExercises[ex.session_id].push(ex);
      });
      setExercisesBySession(groupedExercises);

      const allTargets = await fetchSessionExerciseTargets(allExercises.map((ex) => ex.id));
      const groupedTargets = {};
      allTargets.forEach((t) => {
        if (!groupedTargets[t.session_exercise_id]) groupedTargets[t.session_exercise_id] = [];
        groupedTargets[t.session_exercise_id].push(t);
      });
      setTargetsByExercise(groupedTargets);
    } catch (err) {
      setError("Kon sessies niet laden: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  function update(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === "type" && value === "wedstrijd") next.trainingFocus = "";
      return next;
    });
  }

  function startEdit(s) {
    setEditingId(s.id);
    setForm({
      date: s.date,
      label: s.label || "",
      duration: String(s.duration),
      type: s.type,
      trainingFocus: s.training_focus || "",
      content: s.content || "",
    });
    const existing = exercisesBySession[s.id] || [];
    setExercises(
      existing.map((ex) => ({
        tempId: ex.id,
        name: ex.name,
        kind: ex.kind,
        pattern: "",
        rounds: "1",
        defaultRest: "",
        defaultTime: "",
        defaultIntensity: "",
        targets: (targetsByExercise[ex.id] || []).map((t) => ({
          tempId: t.id,
          roundNumber: t.round_number || 1,
          targetDistance: t.target_distance ?? "",
          targetTime: t.target_time ?? "",
          intensityPct: t.intensity_pct ?? "",
          targetReps: t.target_reps ?? "",
          targetWeight: t.target_weight ?? "",
          restNote: t.rest_note || "",
        })),
      }))
    );
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setExercises([]);
    setError("");
  }

  function buildExercisePayload() {
    return exercises
      .filter((ex) => ex.name.trim() && ex.targets.length > 0)
      .map((ex) => ({
        name: ex.name.trim(),
        kind: ex.kind,
        targets: ex.targets.map((t) => ({
          round_number: t.roundNumber || 1,
          target_distance: ex.kind === "sprint" && t.targetDistance !== "" ? Number(t.targetDistance) : null,
          target_time: ex.kind === "sprint" && t.targetTime !== "" ? Number(t.targetTime) : null,
          intensity_pct: ex.kind === "sprint" && t.intensityPct !== "" ? Number(t.intensityPct) : null,
          target_reps: ex.kind === "strength" && t.targetReps !== "" ? Number(t.targetReps) : null,
          target_weight: ex.kind === "strength" && t.targetWeight !== "" ? Number(t.targetWeight) : null,
          rest_note: t.restNote || null,
        })),
      }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.date || !form.duration) {
      setError("Vul datum en duur in.");
      return;
    }

    const payload = {
      date: form.date,
      label: form.label,
      duration: Number(form.duration),
      type: form.type,
      training_focus: form.trainingFocus,
      content: form.content,
    };

    setSaving(true);
    try {
      let sessionId = editingId;
      if (editingId) {
        await updateSession(editingId, payload);
        setSuccess("Sessie bijgewerkt.");
      } else {
        const created = await createSession(payload);
        sessionId = created.id;
        setSuccess("Sessie aangemaakt.");
      }
      await replaceSessionExercises(sessionId, buildExercisePayload());
      setEditingId(null);
      setForm({ ...EMPTY_FORM, date: form.date });
      setExercises([]);
      await load();
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteSession(toDelete.id);
      if (editingId === toDelete.id) cancelEdit();
      setToDelete(null);
      await load();
    } catch (err) {
      setError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">Sessies</h1>
        <p className="text-sm text-subtext">Plan trainingen en wedstrijden in.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-panel p-4">
        {editingId && (
          <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">Je bewerkt een bestaande sessie.</p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-2 block text-sm text-subtext">Datum</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => update("date", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm text-subtext">Duur (minuten)</label>
            <input
              type="number"
              min={1}
              value={form.duration}
              onChange={(e) => update("duration", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">Dagdeel (optioneel, bij 2x per dag)</label>
          <ButtonGroup options={PART_OF_DAY_OPTIONS} value={form.label} onChange={(v) => update("label", v)} columns={3} toggle />
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">Type</label>
          <ButtonGroup options={TYPE_OPTIONS} value={form.type} onChange={(v) => update("type", v)} columns={2} />
        </div>

        {form.type === "training" && (
          <div>
            <label className="mb-2 block text-sm text-subtext">Trainingsfocus (optioneel)</label>
            <ButtonGroup
              options={TRAINING_FOCUS_OPTIONS}
              value={form.trainingFocus}
              onChange={(v) => update("trainingFocus", v)}
              columns={3}
              toggle
            />
          </div>
        )}

        <div>
          <label className="mb-2 block text-sm text-subtext">
            Oefeningen (optioneel - laat de atleet tijden of gewichten loggen)
          </label>
          <ExerciseEditor exercises={exercises} onChange={setExercises} />
          {editingId && exercises.length > 0 && (
            <p className="mt-2 text-xs text-subtext">
              Let op: oefeningen aanpassen/verwijderen wist ook de al gelogde resultaten daarvan.
            </p>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="block text-sm text-subtext">Inhoud (optioneel)</label>
            {exercises.some((ex) => ex.name.trim() && ex.targets.length > 0) && (
              <button
                type="button"
                onClick={() => update("content", buildContentFromExercises(exercises))}
                className="text-xs text-lime underline"
              >
                Vul aan uit oefeningen
              </button>
            )}
          </div>
          <textarea
            rows={4}
            value={form.content}
            onChange={(e) => update("content", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            placeholder="Trainingsinhoud - het volledige schema in één keer, zodat atleten in één oogopslag zien wat ze moeten doen."
          />
        </div>

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">{success}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
          >
            {saving ? "Bezig..." : editingId ? "Wijzigingen opslaan" : "Sessie aanmaken"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-fg"
            >
              Annuleren
            </button>
          )}
        </div>
      </form>

      <div className="rounded-xl bg-panel p-4">
        <h2 className="mb-3 font-semibold text-fg">Alle sessies</h2>
        {loading ? (
          <p className="text-sm text-subtext">Laden...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-subtext">Nog geen sessies.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="rounded-lg border border-white/10 px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-fg">
                      {sessionSummary(s)}
                      {s.created_by === "athlete" && (
                        <span className="ml-2 rounded bg-lime/10 px-2 py-0.5 text-xs text-lime">
                          Atleet: {s.owner_initials}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-3">
                    <button type="button" onClick={() => startEdit(s)} className="text-sm text-lime underline">
                      bewerken
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(s)}
                      className="text-sm text-red-300 underline"
                    >
                      verwijderen
                    </button>
                  </div>
                </div>
                {s.content && <p className="mt-1 text-xs text-subtext">{s.content}</p>}
                {(exercisesBySession[s.id] || []).length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {exercisesBySession[s.id].map((ex) => (
                      <li key={ex.id} className="text-xs text-subtext">
                        • {summarizeTargets(ex, targetsByExercise[ex.id])} ({EXERCISE_KIND_LABELS[ex.kind]})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Sessie verwijderen"
        message="Weet je zeker dat je deze sessie wilt verwijderen? Gekoppelde RPE-scores en gelogde resultaten worden ook verwijderd."
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function SessiesPage() {
  return (
    <PinGate role="coach" pin={COACH_PIN}>
      <SessionsManager />
    </PinGate>
  );
}
