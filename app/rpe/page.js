"use client";

import { useEffect, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ButtonGroup from "@/components/ButtonGroup";
import { ATHLETE_PIN, SESSION_TYPE_LABELS, TRAINING_FOCUS_LABELS } from "@/lib/constants";
import {
  fetchSessionsByDate,
  fetchSessionsInRange,
  fetchRpeEntriesByInitials,
  createRpeEntry,
} from "@/lib/api";
import { todayStr, addDays, formatDateNL } from "@/lib/date";

const RPE_SCALE = Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const OVERVIEW_DAYS_BACK = 13; // toont de laatste 14 dagen (incl. vandaag)

function sessionLabel(s) {
  const typeLabel = SESSION_TYPE_LABELS[s.type] || s.type;
  const focus = s.type === "training" && s.training_focus ? ` - ${TRAINING_FOCUS_LABELS[s.training_focus] || s.training_focus}` : "";
  return `${s.label ? `${s.label} - ` : ""}${typeLabel}${focus} (${s.duration} min)`;
}

function RpeFormContent() {
  const [initials, setInitials] = useState("");
  const [date, setDate] = useState(todayStr());
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState("");
  const [pendingSessionId, setPendingSessionId] = useState(null);
  const [rpe, setRpe] = useState(5);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Overzicht: welke sessies in de laatste 14 dagen heeft de atleet al wel/niet ingevuld.
  const [windowSessions, setWindowSessions] = useState([]);
  const [ownEntries, setOwnEntries] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoadingSessions(true);
      setError("");
      setSuccess("");
      try {
        const data = await fetchSessionsByDate(date);
        if (cancelled) return;
        setSessions(data);
        if (pendingSessionId && data.some((s) => s.id === pendingSessionId)) {
          setSessionId(pendingSessionId);
        } else {
          setSessionId(data.length === 1 ? data[0].id : "");
        }
        setPendingSessionId(null);
      } catch (err) {
        if (!cancelled) setError("Kon sessies niet laden: " + err.message);
      } finally {
        if (!cancelled) setLoadingSessions(false);
      }
    }

    if (date) load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, pendingSessionId]);

  useEffect(() => {
    if (!initials) {
      setWindowSessions([]);
      setOwnEntries([]);
      return;
    }
    let cancelled = false;

    async function loadOverview() {
      setOverviewLoading(true);
      setOverviewError("");
      try {
        const [sessionsData, entriesData] = await Promise.all([
          fetchSessionsInRange(addDays(todayStr(), -OVERVIEW_DAYS_BACK), todayStr()),
          fetchRpeEntriesByInitials(initials),
        ]);
        if (cancelled) return;
        setWindowSessions(sessionsData);
        setOwnEntries(entriesData);
      } catch (err) {
        if (!cancelled) setOverviewError("Kon overzicht niet laden: " + err.message);
      } finally {
        if (!cancelled) setOverviewLoading(false);
      }
    }

    loadOverview();
    return () => {
      cancelled = true;
    };
  }, [initials, refreshTick]);

  function fillFromOverview(session) {
    setPendingSessionId(session.id);
    setDate(session.date);
    setSuccess("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!initials) {
      setError("Vul eerst je initialen in en klik op 'Vastzetten'.");
      return;
    }
    if (!sessionId) {
      setError("Kies een sessie.");
      return;
    }

    setSaving(true);
    try {
      await createRpeEntry({ initials, date, rpe: Number(rpe), session_id: sessionId });
      setSuccess("RPE opgeslagen.");
      setRpe(5);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  const filledSessionIds = new Set(ownEntries.map((e) => e.session_id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">RPE invullen</h1>
        <p className="text-sm text-subtext">Geef aan hoe zwaar de training aanvoelde.</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      {initials && (
        <div className="rounded-xl bg-panel p-4">
          <h2 className="mb-3 font-semibold text-fg">Mijn sessies (laatste 14 dagen)</h2>
          {overviewError && (
            <p className="mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{overviewError}</p>
          )}
          {overviewLoading ? (
            <p className="text-sm text-subtext">Laden...</p>
          ) : windowSessions.length === 0 ? (
            <p className="text-sm text-subtext">Geen sessies in de afgelopen 14 dagen.</p>
          ) : (
            <div className="space-y-2">
              {windowSessions.map((s) => {
                const done = filledSessionIds.has(s.id);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm text-fg">
                        {formatDateNL(s.date)} - {sessionLabel(s)}
                      </p>
                    </div>
                    {done ? (
                      <span className="rounded-lg bg-lime/10 px-2 py-1 text-xs font-medium text-lime">
                        Ingevuld
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fillFromOverview(s)}
                        className="rounded-lg bg-lime px-3 py-1 text-xs font-semibold text-bg"
                      >
                        Invullen
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-panel p-4">
        <div>
          <label className="mb-2 block text-sm text-subtext">Datum</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">Sessie</label>
          {loadingSessions ? (
            <p className="text-sm text-subtext">Sessies laden...</p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-subtext">Geen sessies gevonden op deze datum.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 ${
                    sessionId === s.id ? "border-lime bg-lime/10" : "border-white/10"
                  }`}
                >
                  <span className="text-sm text-fg">{sessionLabel(s)}</span>
                  <input
                    type="radio"
                    name="session"
                    checked={sessionId === s.id}
                    onChange={() => setSessionId(s.id)}
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">RPE (1-10)</label>
          <ButtonGroup options={RPE_SCALE} value={rpe} onChange={setRpe} columns={5} />
        </div>

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">{success}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
        >
          {saving ? "Bezig..." : "Opslaan"}
        </button>
      </form>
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
