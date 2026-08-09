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

function exerciseSummary(ex) {
  if (ex.kind === "sprint") {
    return `${ex.name}: ${ex.sets}x${ex.target_distance ? ` ${ex.target_distance}m` : ""}${
      ex.target_time ? ` in ${ex.target_time}s` : ""
    }${ex.rest_note ? `, ${ex.rest_note}` : ""}`;
  }
  return `${ex.name}: ${ex.sets}x${ex.target_reps || "?"}${ex.target_weight ? ` @ ${ex.target_weight}kg` : ""}${
    ex.rest_note ? `, ${ex.rest_note}` : ""
  }`;
}

// Bouwt een leesbare tekstsamenvatting van de oefeningen, zodat die met één klik in het
// vrije "Inhoud"-veld gezet kan worden - handig zodat atleten in één oogopslag het hele
// schema zien, ook zonder de gestructureerde oefeningen-blokken open te vouwen.
function buildContentFromExercises(exercises) {
  return exercises
    .filter((ex) => ex.name.trim())
    .map((ex) => {
      if (ex.kind === "sprint") {
        const dist = ex.targetDistance ? ` ${ex.targetDistance}m` : "";
        const time = ex.targetTime ? ` in ${ex.targetTime}s` : "";
        const rest = ex.restNote ? `, ${ex.restNote}` : "";
        return `${ex.sets}x${dist}${time}${rest}`;
      }
      const weight = ex.targetWeight ? ` @ ${ex.targetWeight}kg` : "";
      const rest = ex.restNote ? `, ${ex.restNote}` : "";
      return `${ex.name} ${ex.sets}x${ex.targetReps || "?"}${weight}${rest}`;
    })
    .join("\n");
}

function SessionsManager() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [exercises, setExercises] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [exercisesBySession, setExercisesBySession] = useState({});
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
      const grouped = {};
      allExercises.forEach((ex) => {
        if (!grouped[ex.session_id]) grouped[ex.session_id] = [];
        grouped[ex.session_id].push(ex);
      });
      setExercisesBySession(grouped);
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
        sets: ex.sets,
        targetReps: ex.target_reps ?? "",
        targetDistance: ex.target_distance ?? "",
        targetTime: ex.target_time ?? "",
        targetWeight: ex.target_weight ?? "",
        restNote: ex.rest_note || "",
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
      .filter((ex) => ex.name.trim())
      .map((ex) => ({
        name: ex.name.trim(),
        kind: ex.kind,
        sets: Number(ex.sets) || 1,
        target_reps: ex.kind === "strength" && ex.targetReps ? Number(ex.targetReps) : null,
        target_distance: ex.kind === "sprint" && ex.targetDistance ? Number(ex.targetDistance) : null,
        target_time: ex.kind === "sprint" && ex.targetTime ? Number(ex.targetTime) : null,
        target_weight: ex.kind === "strength" && ex.targetWeight ? Number(ex.targetWeight) : null,
        rest_note: ex.restNote || null,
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
            {exercises.some((ex) => ex.name.trim()) && (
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
                        • {exerciseSummary(ex)} ({EXERCISE_KIND_LABELS[ex.kind]})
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
