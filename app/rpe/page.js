"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ScalePicker from "@/components/ScalePicker";
import ButtonGroup from "@/components/ButtonGroup";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  ATHLETE_PIN,
  SESSION_TYPE_LABELS,
  TRAINING_FOCUS_LABELS,
  RPE_LABELS,
  SESSION_PART_OF_DAY,
  EXERCISE_KIND_LABELS,
} from "@/lib/constants";
import { RPE_COLOR_RANGE } from "@/lib/colors";
import {
  fetchSessionsInRange,
  fetchRpeEntriesByInitials,
  createRpeEntry,
  updateRpeEntry,
  fetchSessionExercises,
  fetchSessionExerciseTargets,
  fetchExerciseLogs,
  upsertExerciseLog,
  addAdHocExercise,
  addSessionExerciseTarget,
  createSession,
  updateSession,
  deleteSession,
  deleteRpeEntry,
  fetchSessionAttendanceByInitials,
  markSessionNotAttended,
  clearSessionAttendance,
} from "@/lib/api";
import { todayStr, addDays, formatDateNL } from "@/lib/date";

const OVERVIEW_DAYS_BACK = 20; // toont sessies van de laatste 21 dagen (incl. vandaag)
const RPE_VALUES = Array.from({ length: 10 }, (_, i) => i + 1);
const TYPE_OPTIONS = Object.entries(SESSION_TYPE_LABELS).map(([value, label]) => ({ value, label }));
const PART_OF_DAY_OPTIONS = SESSION_PART_OF_DAY.map((v) => ({ value: v, label: v }));
const TRAINING_FOCUS_OPTIONS = Object.entries(TRAINING_FOCUS_LABELS).map(([value, label]) => ({ value, label }));
const KIND_OPTIONS = Object.entries(EXERCISE_KIND_LABELS).map(([value, label]) => ({ value, label }));

const OWN_SESSION_EMPTY = {
  date: todayStr(),
  label: "",
  duration: "60",
  type: "training",
  trainingFocus: "",
  content: "",
};

function sessionTypeLabel(session) {
  const base = SESSION_TYPE_LABELS[session.type] || session.type;
  if (session.type === "training" && session.training_focus) {
    return `${base} - ${TRAINING_FOCUS_LABELS[session.training_focus] || session.training_focus}`;
  }
  return base;
}

function logKey(exerciseId, setNumber) {
  return `${exerciseId}_${setNumber}`;
}

// Groepeert de doelwaarden van een oefening per serie (round_number), in de volgorde
// waarin ze voorkomen - zo wordt "2x 3x70m" getoond als serie 1 (3 rijen) en serie 2
// (3 rijen), i.p.v. alle 6 rijen zonder onderscheid op een hoop.
function groupTargetsByRound(targets) {
  const order = [];
  const groups = new Map();
  targets.forEach((t) => {
    const round = t.round_number || 1;
    if (!groups.has(round)) {
      groups.set(round, []);
      order.push(round);
    }
    groups.get(round).push(t);
  });
  return order.map((round) => ({ round, rows: groups.get(round) }));
}

function AddOwnSession({ initials, onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(OWN_SESSION_EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === "type" && value === "wedstrijd") next.trainingFocus = "";
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.date || !form.duration) {
      setError("Vul datum en duur in.");
      return;
    }
    setSaving(true);
    try {
      await createSession({
        date: form.date,
        label: form.label,
        duration: Number(form.duration),
        type: form.type,
        training_focus: form.trainingFocus,
        content: form.content,
        created_by: "athlete",
        owner_initials: initials,
      });
      setForm(OWN_SESSION_EMPTY);
      setOpen(false);
      onCreated();
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-lg border border-dashed border-white/20 py-2 text-sm text-subtext hover:border-lime/50 hover:text-lime"
      >
        + Eigen sessie toevoegen
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg bg-panel p-4">
      <p className="text-sm font-medium text-fg">Eigen sessie loggen</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-subtext">Datum</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-subtext">Duur (minuten)</label>
          <input
            type="number"
            min={1}
            value={form.duration}
            onChange={(e) => update("duration", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs text-subtext">Dagdeel (optioneel)</label>
        <ButtonGroup options={PART_OF_DAY_OPTIONS} value={form.label} onChange={(v) => update("label", v)} columns={3} toggle />
      </div>
      <div>
        <label className="mb-1 block text-xs text-subtext">Type</label>
        <ButtonGroup options={TYPE_OPTIONS} value={form.type} onChange={(v) => update("type", v)} columns={2} />
      </div>
      {form.type === "training" && (
        <div>
          <label className="mb-1 block text-xs text-subtext">Trainingsfocus (optioneel)</label>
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
        <label className="mb-1 block text-xs text-subtext">Wat heb je gedaan? (optioneel)</label>
        <textarea
          rows={2}
          value={form.content}
          onChange={(e) => update("content", e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
        />
      </div>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-lg bg-lime py-2 text-sm font-semibold text-bg disabled:opacity-60"
        >
          {saving ? "Bezig..." : "Sessie toevoegen"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-fg"
        >
          Annuleren
        </button>
      </div>
    </form>
  );
}

function EditOwnSession({ session, onSaved, onCancel }) {
  const [form, setForm] = useState({
    date: session.date,
    label: session.label || "",
    duration: String(session.duration),
    type: session.type,
    trainingFocus: session.training_focus || "",
    content: session.content || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === "type" && value === "wedstrijd") next.trainingFocus = "";
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    e.stopPropagation();
    setError("");
    if (!form.date || !form.duration) {
      setError("Vul datum en duur in.");
      return;
    }
    setSaving(true);
    try {
      const updated = await updateSession(session.id, {
        date: form.date,
        label: form.label,
        duration: Number(form.duration),
        type: form.type,
        training_focus: form.trainingFocus,
        content: form.content,
      });
      onSaved(updated);
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div onClick={(e) => e.stopPropagation()} className="space-y-3 rounded-lg border border-white/10 p-3">
      <p className="text-sm font-medium text-fg">Eigen sessie bewerken</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-subtext">Datum</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-subtext">Duur (minuten)</label>
          <input
            type="number"
            min={1}
            value={form.duration}
            onChange={(e) => update("duration", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs text-subtext">Dagdeel (optioneel)</label>
        <ButtonGroup options={PART_OF_DAY_OPTIONS} value={form.label} onChange={(v) => update("label", v)} columns={3} toggle />
      </div>
      <div>
        <label className="mb-1 block text-xs text-subtext">Type</label>
        <ButtonGroup options={TYPE_OPTIONS} value={form.type} onChange={(v) => update("type", v)} columns={2} />
      </div>
      {form.type === "training" && (
        <div>
          <label className="mb-1 block text-xs text-subtext">Trainingsfocus (optioneel)</label>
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
        <label className="mb-1 block text-xs text-subtext">Wat heb je gedaan? (optioneel)</label>
        <textarea
          rows={2}
          value={form.content}
          onChange={(e) => update("content", e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
        />
      </div>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 rounded-lg bg-lime py-2 text-sm font-semibold text-bg disabled:opacity-60"
        >
          {saving ? "Bezig..." : "Wijzigingen opslaan"}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCancel();
          }}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-fg"
        >
          Annuleren
        </button>
      </div>
    </div>
  );
}

let adHocRowTempId = 1;
function newAdHocRow(overrides = {}) {
  return { tempId: adHocRowTempId++, roundNumber: 1, distance: "", time: "", reps: "", weight: "", repsCompleted: "", ...overrides };
}

// Groepeert de rijen op serienummer, in volgorde van voorkomen - zelfde patroon als bij
// het plannen (coach) en bij bestaande oefeningen, zodat "+ herhaling" / "+ set" ook hier
// een zichtbare knip tussen series geeft.
function groupAdHocRows(rows) {
  const order = [];
  const groups = new Map();
  rows.forEach((r) => {
    if (!groups.has(r.roundNumber)) {
      groups.set(r.roundNumber, []);
      order.push(r.roundNumber);
    }
    groups.get(r.roundNumber).push(r);
  });
  return order.map((round) => ({ round, rows: groups.get(round) }));
}

function AddAdHocResult({ sessionId, initials, existingCount, onAdded }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("sprint");
  const [rows, setRows] = useState([newAdHocRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateRow(tempId, field, value) {
    setRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, [field]: value } : r)));
  }

  function removeRow(tempId) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.tempId !== tempId) : prev));
  }

  // "+ herhaling": nog een keer hetzelfde in dezelfde serie (kopieert de afstand/reps).
  function addRep() {
    const last = rows[rows.length - 1];
    setRows((prev) => [
      ...prev,
      newAdHocRow({ roundNumber: last.roundNumber, distance: last.distance, reps: last.reps, weight: last.weight }),
    ]);
  }

  // "+ set": nieuwe serie - afstand/reps staan weer los, want die zijn vaak anders.
  function addSet() {
    const maxRound = rows.reduce((max, r) => Math.max(max, r.roundNumber), 0);
    setRows((prev) => [...prev, newAdHocRow({ roundNumber: maxRound + 1 })]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    e.stopPropagation();
    setError("");

    if (kind === "strength" && !name.trim()) {
      setError("Vul een naam in (bv. Squat).");
      return;
    }

    const filledRows = rows.filter((r) => (kind === "sprint" ? r.time !== "" : r.weight !== ""));
    if (filledRows.length === 0) {
      setError(kind === "sprint" ? "Vul minstens één tijd in." : "Vul minstens één gewicht in.");
      return;
    }
    if (kind === "sprint" && filledRows.some((r) => r.distance === "")) {
      setError("Vul bij elke ingevulde tijd ook de afstand in.");
      return;
    }
    if (kind === "strength" && filledRows.some((r) => r.reps === "")) {
      setError("Vul bij elk ingevuld gewicht ook de reps in.");
      return;
    }

    setSaving(true);
    try {
      const result = await addAdHocExercise({
        sessionId,
        initials,
        name: kind === "sprint" ? name.trim() || "Sprint" : name.trim(),
        kind,
        position: existingCount,
        rows: filledRows.map((r) => ({
          round_number: r.roundNumber,
          distance: r.distance !== "" ? Number(r.distance) : null,
          time: r.time !== "" ? Number(r.time) : null,
          reps: r.reps !== "" ? Number(r.reps) : null,
          weight: r.weight !== "" ? Number(r.weight) : null,
          reps_completed: r.repsCompleted !== "" ? Number(r.repsCompleted) : r.reps !== "" ? Number(r.reps) : null,
        })),
      });
      setName("");
      setRows([newAdHocRow()]);
      setOpen(false);
      onAdded(result);
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="w-full rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
      >
        + eigen resultaat toevoegen
      </button>
    );
  }

  const groups = groupAdHocRows(rows);

  return (
    <div onClick={(e) => e.stopPropagation()} className="space-y-2 rounded-lg border border-white/10 p-3">
      <ButtonGroup options={KIND_OPTIONS} value={kind} onChange={setKind} columns={2} />

      {kind === "strength" && (
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="bv. Squat"
          className="w-full rounded-lg border border-white/10 bg-bg px-2 py-1.5 text-sm text-fg outline-none focus:border-lime"
        />
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-subtext">
              <th className="w-6"></th>
              {kind === "sprint" ? (
                <>
                  <th className="px-1 pb-1">Afstand (m)</th>
                  <th className="px-1 pb-1">Tijd (s)</th>
                </>
              ) : (
                <>
                  <th className="px-1 pb-1">Reps</th>
                  <th className="px-1 pb-1">Gewicht (kg)</th>
                </>
              )}
              <th className="w-6"></th>
            </tr>
          </thead>
          <tbody>
            {groups.map(({ round, rows: groupRows }) => (
              <Fragment key={round}>
                {groups.length > 1 && (
                  <tr>
                    <td colSpan={4} className="pb-1 pt-2 text-xs font-semibold text-lime">
                      Set {round}
                    </td>
                  </tr>
                )}
                {groupRows.map((r, i) => (
                  <tr key={r.tempId}>
                    <td className="pr-1 py-1 text-xs text-subtext">{i + 1}</td>
                    {kind === "sprint" ? (
                      <>
                        <td className="px-1 py-1">
                          <input
                            type="number"
                            step="0.1"
                            value={r.distance}
                            onChange={(e) => updateRow(r.tempId, "distance", e.target.value)}
                            className="w-20 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                          />
                        </td>
                        <td className="px-1 py-1">
                          <input
                            type="number"
                            step="0.01"
                            value={r.time}
                            onChange={(e) => updateRow(r.tempId, "time", e.target.value)}
                            className="w-20 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                          />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-1 py-1">
                          <input
                            type="number"
                            value={r.reps}
                            onChange={(e) => updateRow(r.tempId, "reps", e.target.value)}
                            className="w-16 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                          />
                        </td>
                        <td className="px-1 py-1">
                          <input
                            type="number"
                            step="0.5"
                            value={r.weight}
                            onChange={(e) => updateRow(r.tempId, "weight", e.target.value)}
                            className="w-16 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                          />
                        </td>
                      </>
                    )}
                    <td className="py-1 text-center">
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(r.tempId)}
                          className="text-xs text-red-300 underline"
                        >
                          x
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={addRep}
          className="flex-1 rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
        >
          + herhaling
        </button>
        <button
          type="button"
          onClick={addSet}
          className="flex-1 rounded-lg border border-dashed border-white/20 py-1.5 text-xs text-subtext hover:border-lime/50 hover:text-lime"
        >
          + set
        </button>
      </div>

      {error && <p className="rounded-lg bg-red-500/10 px-2 py-1 text-xs text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 rounded-lg bg-lime py-1.5 text-xs font-semibold text-bg disabled:opacity-60"
        >
          {saving ? "Bezig..." : "Toevoegen"}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-fg"
        >
          Annuleren
        </button>
      </div>
    </div>
  );
}

function RpeFormContent() {
  const [initials, setInitials] = useState("");
  const [sessions, setSessions] = useState([]);
  const [rpeEntries, setRpeEntries] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [targets, setTargets] = useState([]);
  const [logs, setLogs] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [openSessionId, setOpenSessionId] = useState(null);
  const [rpeValue, setRpeValue] = useState(null);
  const [noteValue, setNoteValue] = useState("");
  const [notAttended, setNotAttended] = useState(false);
  const [logInputs, setLogInputs] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [addingRowFor, setAddingRowFor] = useState(null);

  const [editingSessionId, setEditingSessionId] = useState(null);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [deletingSession, setDeletingSession] = useState(false);
  const [sessionActionError, setSessionActionError] = useState("");

  const [entryToDelete, setEntryToDelete] = useState(null);
  const [deletingEntry, setDeletingEntry] = useState(false);

  useEffect(() => {
    if (!initials) {
      setSessions([]);
      setRpeEntries([]);
      setExercises([]);
      setTargets([]);
      setLogs([]);
      setAttendance([]);
      return;
    }
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const [sessionsData, rpeData, attendanceData] = await Promise.all([
          fetchSessionsInRange(addDays(todayStr(), -OVERVIEW_DAYS_BACK), todayStr()),
          fetchRpeEntriesByInitials(initials),
          fetchSessionAttendanceByInitials(initials),
        ]);
        if (cancelled) return;
        setAttendance(attendanceData);
        const visible = sessionsData.filter((s) => s.created_by !== "athlete" || s.owner_initials === initials);
        setSessions(visible);
        setRpeEntries(rpeData);

        const exercisesData = await fetchSessionExercises(visible.map((s) => s.id));
        if (cancelled) return;
        setExercises(exercisesData);

        const [targetsData, logsData] = await Promise.all([
          fetchSessionExerciseTargets(exercisesData.map((e) => e.id)),
          fetchExerciseLogs(exercisesData.map((e) => e.id), initials),
        ]);
        if (cancelled) return;
        setTargets(targetsData);
        setLogs(logsData);
      } catch (err) {
        if (!cancelled) setLoadError("Kon sessies niet laden: " + err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [initials, refreshTick]);

  const rpeBySession = useMemo(() => {
    const map = new Map();
    rpeEntries.forEach((e) => map.set(e.session_id, e));
    return map;
  }, [rpeEntries]);

  const attendanceBySession = useMemo(() => {
    const map = new Map();
    attendance.forEach((a) => map.set(a.session_id, a));
    return map;
  }, [attendance]);

  const exercisesBySession = useMemo(() => {
    const map = new Map();
    exercises.forEach((ex) => {
      if (!map.has(ex.session_id)) map.set(ex.session_id, []);
      map.get(ex.session_id).push(ex);
    });
    return map;
  }, [exercises]);

  const targetsByExercise = useMemo(() => {
    const map = new Map();
    targets.forEach((t) => {
      if (!map.has(t.session_exercise_id)) map.set(t.session_exercise_id, []);
      map.get(t.session_exercise_id).push(t);
    });
    return map;
  }, [targets]);

  const logsByKey = useMemo(() => {
    const map = new Map();
    logs.forEach((l) => map.set(logKey(l.session_exercise_id, l.set_number), l));
    return map;
  }, [logs]);

  function openSession(session) {
    if (openSessionId === session.id) {
      setOpenSessionId(null);
      return;
    }
    setOpenSessionId(session.id);
    const entry = rpeBySession.get(session.id);
    setRpeValue(entry ? entry.rpe : null);
    setNoteValue(entry?.athlete_note || "");
    setNotAttended(attendanceBySession.has(session.id));
    setSaveError("");

    const sessionExercises = exercisesBySession.get(session.id) || [];
    const inputs = {};
    sessionExercises.forEach((ex) => {
      const exTargets = targetsByExercise.get(ex.id) || [];
      exTargets.forEach((t) => {
        const existing = logsByKey.get(logKey(ex.id, t.position));
        inputs[logKey(ex.id, t.position)] = {
          value_time: existing?.value_time ?? "",
          value_weight: existing?.value_weight ?? "",
          reps_completed: existing?.reps_completed ?? (t.target_reps || ""),
        };
      });
    });
    setLogInputs(inputs);
  }

  function updateLogInput(exerciseId, set, field, value) {
    const key = logKey(exerciseId, set);
    setLogInputs((prev) => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
  }

  // Voegt een ad-hoc gelogd resultaat direct toe aan de lokale state (geen volledige
  // herlaad-cyclus), zodat eventuele nog niet opgeslagen invoer elders in het paneel
  // niet verloren gaat.
  function handleAdHocAdded({ exercise, targets: newTargets, logs: newLogs }) {
    setExercises((prev) => [...prev, exercise]);
    setTargets((prev) => [...prev, ...newTargets]);
    setLogs((prev) => [...prev, ...newLogs]);
    setLogInputs((prev) => {
      const next = { ...prev };
      newLogs.forEach((log) => {
        next[logKey(exercise.id, log.set_number)] = {
          value_time: log.value_time ?? "",
          value_weight: log.value_weight ?? "",
          reps_completed: log.reps_completed ?? "",
        };
      });
      return next;
    });
  }

  // Voegt een losse extra herhaling/set toe aan een bestaande oefening (bv. een atleet
  // die er ongepland nog eentje bij heeft gedaan) - komt in dezelfde serie als de
  // laatste rij terecht, met dezelfde afstand/reps als startpunt.
  async function handleAddRow(ex) {
    const exTargets = targetsByExercise.get(ex.id) || [];
    const last = exTargets[exTargets.length - 1];
    const nextPosition = exTargets.reduce((max, t) => Math.max(max, t.position), 0) + 1;
    setAddingRowFor(ex.id);
    setSaveError("");
    try {
      const newTarget = await addSessionExerciseTarget(ex.id, {
        position: nextPosition,
        round_number: last?.round_number || 1,
        sets: exTargets.length + 1,
        target_distance: ex.kind === "sprint" ? last?.target_distance ?? null : null,
        target_time: ex.kind === "sprint" ? last?.target_time ?? null : null,
        intensity_pct: ex.kind === "sprint" ? last?.intensity_pct ?? null : null,
        target_reps: ex.kind === "strength" ? last?.target_reps ?? null : null,
        target_weight: ex.kind === "strength" ? last?.target_weight ?? null : null,
        rest_note: last?.rest_note ?? null,
      });
      setTargets((prev) => [...prev, newTarget]);
      setLogInputs((prev) => ({
        ...prev,
        [logKey(ex.id, newTarget.position)]: {
          value_time: "",
          value_weight: "",
          reps_completed: newTarget.target_reps || "",
        },
      }));
    } catch (err) {
      setSaveError("Regel toevoegen mislukt: " + err.message);
    } finally {
      setAddingRowFor(null);
    }
  }

  function handleSessionSaved(updatedSession) {
    setSessions((prev) => prev.map((s) => (s.id === updatedSession.id ? updatedSession : s)));
    setEditingSessionId(null);
  }

  async function handleDeleteSession() {
    if (!sessionToDelete) return;
    setDeletingSession(true);
    setSessionActionError("");
    try {
      await deleteSession(sessionToDelete.id);
      if (openSessionId === sessionToDelete.id) setOpenSessionId(null);
      if (editingSessionId === sessionToDelete.id) setEditingSessionId(null);
      setSessionToDelete(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSessionActionError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeletingSession(false);
    }
  }

  // Verwijdert alleen de eigen RPE-invulling (niet de hele sessie) - handig om per
  // ongeluk of test-invoer weer weg te halen zonder de sessie of andermans data te raken.
  async function handleDeleteEntry() {
    if (!entryToDelete) return;
    setDeletingEntry(true);
    setSaveError("");
    try {
      await deleteRpeEntry(entryToDelete.id);
      setEntryToDelete(null);
      setOpenSessionId(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSaveError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeletingEntry(false);
    }
  }

  async function handleSave(session) {
    if (notAttended) {
      setSaving(true);
      setSaveError("");
      try {
        await markSessionNotAttended(session.id, initials);
        setOpenSessionId(null);
        setRefreshTick((t) => t + 1);
      } catch (err) {
        setSaveError("Opslaan mislukt: " + err.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!rpeValue) {
      setSaveError("Kies een RPE-waarde.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      if (attendanceBySession.has(session.id)) {
        await clearSessionAttendance(session.id, initials);
      }
      const entry = rpeBySession.get(session.id);
      if (entry) {
        await updateRpeEntry(entry.id, rpeValue, noteValue);
      } else {
        await createRpeEntry({
          initials,
          date: session.date,
          rpe: rpeValue,
          session_id: session.id,
          athlete_note: noteValue,
        });
      }

      const sessionExercises = exercisesBySession.get(session.id) || [];
      const logPromises = [];
      sessionExercises.forEach((ex) => {
        const exTargets = targetsByExercise.get(ex.id) || [];
        exTargets.forEach((t) => {
          const input = logInputs[logKey(ex.id, t.position)];
          if (!input) return;
          const hasValue = ex.kind === "sprint" ? input.value_time !== "" : input.value_weight !== "";
          if (!hasValue) return;
          logPromises.push(
            upsertExerciseLog({
              session_exercise_id: ex.id,
              initials,
              set_number: t.position,
              value_time: ex.kind === "sprint" && input.value_time !== "" ? Number(input.value_time) : null,
              value_weight: ex.kind === "strength" && input.value_weight !== "" ? Number(input.value_weight) : null,
              reps_completed:
                ex.kind === "strength" && input.reps_completed !== "" ? Number(input.reps_completed) : null,
            })
          );
        });
      });
      await Promise.all(logPromises);

      setOpenSessionId(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSaveError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">RPE invullen</h1>
        <p className="text-sm text-subtext">Kies hieronder een sessie om de RPE (en eventuele resultaten) in te vullen.</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      {!initials ? (
        <p className="text-sm text-subtext">Vul je initialen in om je sessies te zien.</p>
      ) : (
        <>
          <AddOwnSession initials={initials} onCreated={() => setRefreshTick((t) => t + 1)} />

          {loading ? (
            <p className="text-sm text-subtext">Laden...</p>
          ) : loadError ? (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{loadError}</p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-subtext">Geen sessies in de afgelopen {OVERVIEW_DAYS_BACK + 1} dagen.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((session) => {
                const entry = rpeBySession.get(session.id);
                const done = !!entry;
                const skipped = attendanceBySession.has(session.id);
                const open = openSessionId === session.id;
                const sessionExercises = exercisesBySession.get(session.id) || [];

                return (
                  <div key={session.id}>
                    <button
                      type="button"
                      onClick={() => openSession(session)}
                      className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                        done
                          ? "border-green-500/40 bg-green-500/10"
                          : skipped
                          ? "border-white/10 bg-white/5"
                          : "border-red-500/40 bg-red-500/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-fg">
                            {formatDateNL(session.date)}
                            {session.label ? ` - ${session.label}` : ""}
                            {session.created_by === "athlete" && (
                              <span className="ml-2 rounded bg-lime/10 px-2 py-0.5 text-xs text-lime">eigen log</span>
                            )}
                          </p>
                          <p className="text-xs text-subtext">
                            {sessionTypeLabel(session)} ({session.duration} min)
                            {sessionExercises.length > 0 ? ` - ${sessionExercises.length} oefening(en)` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-xs font-semibold ${
                            done ? "text-green-300" : skipped ? "text-subtext" : "text-red-300"
                          }`}
                        >
                          {done ? `Ingevuld (RPE ${entry.rpe})` : skipped ? "Niet gedaan" : "Nog invullen"}
                        </span>
                      </div>
                    </button>

                    {open && (
                      <div className="mt-2 space-y-4 rounded-lg bg-panel p-4" onClick={(e) => e.stopPropagation()}>
                        {session.created_by === "athlete" && session.owner_initials === initials && (
                          <>
                            {editingSessionId === session.id ? (
                              <EditOwnSession
                                session={session}
                                onSaved={handleSessionSaved}
                                onCancel={() => setEditingSessionId(null)}
                              />
                            ) : (
                              <div className="flex gap-4">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingSessionId(session.id);
                                  }}
                                  className="text-sm text-lime underline"
                                >
                                  sessie bewerken
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSessionActionError("");
                                    setSessionToDelete(session);
                                  }}
                                  className="text-sm text-red-300 underline"
                                >
                                  sessie verwijderen
                                </button>
                              </div>
                            )}
                          </>
                        )}

                        {session.content && (
                          <div className="rounded-lg bg-bg/50 p-3">
                            <p className="mb-1 text-xs text-subtext">Trainingsinhoud</p>
                            <p className="whitespace-pre-wrap text-sm text-fg">{session.content}</p>
                          </div>
                        )}

                        <label className="flex items-center gap-2 text-sm text-fg">
                          <input
                            type="checkbox"
                            checked={notAttended}
                            onChange={(e) => setNotAttended(e.target.checked)}
                            className="h-4 w-4 accent-lime"
                          />
                          Ik heb deze sessie niet gedaan
                        </label>

                        {!notAttended && sessionExercises.map((ex) => {
                          const exTargets = targetsByExercise.get(ex.id) || [];
                          const groups = groupTargetsByRound(exTargets);
                          const colSpan = ex.kind === "sprint" ? 4 : 5;
                          return (
                            <div key={ex.id} className="space-y-2">
                              <p className="text-sm font-medium text-fg">{ex.name}</p>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                  <thead>
                                    <tr className="text-xs text-subtext">
                                      <th className="w-6"></th>
                                      {ex.kind === "sprint" ? (
                                        <>
                                          <th className="px-1 pb-1">Afstand</th>
                                          <th className="px-1 pb-1">Richttijd</th>
                                          <th className="px-1 pb-1">Gelopen tijd</th>
                                        </>
                                      ) : (
                                        <>
                                          <th className="px-1 pb-1">Reps</th>
                                          <th className="px-1 pb-1">Richtgewicht</th>
                                          <th className="px-1 pb-1">Gewicht</th>
                                          <th className="px-1 pb-1">Reps gehaald</th>
                                        </>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {groups.map(({ round, rows }) => (
                                      <Fragment key={round}>
                                        {groups.length > 1 && (
                                          <tr>
                                            <td colSpan={colSpan} className="pb-1 pt-2 text-xs font-semibold text-lime">
                                              Serie {round}
                                              {rows[0]?.rest_note ? ` (${rows[0].rest_note})` : ""}
                                            </td>
                                          </tr>
                                        )}
                                        {rows.map((t, i) => {
                                          const input = logInputs[logKey(ex.id, t.position)] || {};
                                          return (
                                            <tr key={t.id}>
                                              <td className="pr-1 py-1 text-xs text-subtext">{i + 1}</td>
                                              {ex.kind === "sprint" ? (
                                                <>
                                                  <td className="px-1 py-1 text-sm text-fg">
                                                    {t.target_distance != null ? `${t.target_distance}m` : "—"}
                                                  </td>
                                                  <td className="px-1 py-1 text-sm text-subtext">
                                                    {t.target_time != null ? `${t.target_time}s` : "—"}
                                                    {t.intensity_pct != null ? ` (${t.intensity_pct}%)` : ""}
                                                  </td>
                                                  <td className="px-1 py-1">
                                                    <input
                                                      type="number"
                                                      step="0.01"
                                                      placeholder="s"
                                                      value={input.value_time}
                                                      onChange={(e) =>
                                                        updateLogInput(ex.id, t.position, "value_time", e.target.value)
                                                      }
                                                      className="w-20 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                                                    />
                                                  </td>
                                                </>
                                              ) : (
                                                <>
                                                  <td className="px-1 py-1 text-sm text-fg">{t.target_reps ?? "—"}</td>
                                                  <td className="px-1 py-1 text-sm text-subtext">
                                                    {t.target_weight != null ? `${t.target_weight}kg` : "—"}
                                                  </td>
                                                  <td className="px-1 py-1">
                                                    <input
                                                      type="number"
                                                      step="0.5"
                                                      placeholder="kg"
                                                      value={input.value_weight}
                                                      onChange={(e) =>
                                                        updateLogInput(ex.id, t.position, "value_weight", e.target.value)
                                                      }
                                                      className="w-16 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                                                    />
                                                  </td>
                                                  <td className="px-1 py-1">
                                                    <input
                                                      type="number"
                                                      placeholder="reps"
                                                      value={input.reps_completed}
                                                      onChange={(e) =>
                                                        updateLogInput(ex.id, t.position, "reps_completed", e.target.value)
                                                      }
                                                      className="w-16 rounded-lg border border-white/10 bg-bg px-2 py-1 text-sm text-fg outline-none focus:border-lime"
                                                    />
                                                  </td>
                                                </>
                                              )}
                                            </tr>
                                          );
                                        })}
                                      </Fragment>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddRow(ex)}
                                disabled={addingRowFor === ex.id}
                                className="text-xs text-lime underline disabled:opacity-60"
                              >
                                {addingRowFor === ex.id ? "Bezig..." : "+ herhaling toevoegen"}
                              </button>
                            </div>
                          );
                        })}

                        {!notAttended && (
                          <AddAdHocResult
                            sessionId={session.id}
                            initials={initials}
                            existingCount={sessionExercises.length}
                            onAdded={handleAdHocAdded}
                          />
                        )}

                        {!notAttended && (
                          <div>
                            <p className="mb-2 text-sm text-subtext">RPE</p>
                            <ScalePicker
                              values={RPE_VALUES}
                              labels={RPE_LABELS}
                              min={1}
                              max={10}
                              colorFrom={RPE_COLOR_RANGE.from}
                              colorTo={RPE_COLOR_RANGE.to}
                              value={rpeValue}
                              onChange={setRpeValue}
                              direction="col"
                            />
                          </div>
                        )}

                        {!notAttended && (
                          <div>
                            <label className="mb-2 block text-sm text-subtext">
                              Notities (optioneel - bv. "maar 1x 3x70 gedaan i.p.v. 2x")
                            </label>
                            <textarea
                              rows={2}
                              value={noteValue}
                              onChange={(e) => setNoteValue(e.target.value)}
                              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-lime"
                            />
                          </div>
                        )}

                        {saveError && (
                          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{saveError}</p>
                        )}
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => handleSave(session)}
                            disabled={saving}
                            className="flex-1 rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
                          >
                            {saving ? "Bezig..." : notAttended ? "Opslaan als niet gedaan" : done ? "Wijzigingen opslaan" : "Opslaan"}
                          </button>
                          {done && !notAttended && (
                            <button
                              type="button"
                              onClick={() => setEntryToDelete(entry)}
                              className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-300"
                            >
                              Verwijderen
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {sessionActionError && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{sessionActionError}</p>
      )}

      <ConfirmDialog
        open={!!sessionToDelete}
        title="Sessie verwijderen"
        message="Weet je zeker dat je deze sessie wilt verwijderen? Je RPE en gelogde resultaten hierbij worden ook verwijderd."
        busy={deletingSession}
        onCancel={() => setSessionToDelete(null)}
        onConfirm={handleDeleteSession}
      />

      <ConfirmDialog
        open={!!entryToDelete}
        title="RPE verwijderen"
        message="Weet je zeker dat je je RPE-invulling voor deze sessie wilt verwijderen? De sessie zelf blijft bestaan."
        busy={deletingEntry}
        onCancel={() => setEntryToDelete(null)}
        onConfirm={handleDeleteEntry}
      />
    </div>
  );
}

export default function RpePage() {
  return (
    <PinGate role="athlete" pin={ATHLETE_PIN}>
      <RpeFormContent />
    </PinGate>
  );
}
