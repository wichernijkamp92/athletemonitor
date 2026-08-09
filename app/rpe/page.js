"use client";

import { useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ScalePicker from "@/components/ScalePicker";
import { ATHLETE_PIN, SESSION_TYPE_LABELS, TRAINING_FOCUS_LABELS, RPE_LABELS } from "@/lib/constants";
import { RPE_COLOR_RANGE } from "@/lib/colors";
import { fetchSessionsInRange, fetchRpeEntriesByInitials, createRpeEntry } from "@/lib/api";
import { todayStr, addDays, formatDateNL } from "@/lib/date";

const OVERVIEW_DAYS_BACK = 20; // toont sessies van de laatste 21 dagen (incl. vandaag)
const RPE_VALUES = Array.from({ length: 10 }, (_, i) => i + 1);

function sessionTypeLabel(session) {
  const base = SESSION_TYPE_LABELS[session.type] || session.type;
  if (session.type === "training" && session.training_focus) {
    return `${base} - ${TRAINING_FOCUS_LABELS[session.training_focus] || session.training_focus}`;
  }
  return base;
}

function RpeFormContent() {
  const [initials, setInitials] = useState("");
  const [sessions, setSessions] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [openSessionId, setOpenSessionId] = useState(null);
  const [rpeValue, setRpeValue] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!initials) {
      setSessions([]);
      setEntries([]);
      return;
    }
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const [sessionsData, entriesData] = await Promise.all([
          fetchSessionsInRange(addDays(todayStr(), -OVERVIEW_DAYS_BACK), todayStr()),
          fetchRpeEntriesByInitials(initials),
        ]);
        if (cancelled) return;
        setSessions(sessionsData);
        setEntries(entriesData);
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

  const entryBySession = useMemo(() => {
    const map = new Map();
    entries.forEach((e) => map.set(e.session_id, e));
    return map;
  }, [entries]);

  function toggleSession(session) {
    if (openSessionId === session.id) {
      setOpenSessionId(null);
      return;
    }
    setOpenSessionId(session.id);
    setRpeValue(null);
    setSaveError("");
  }

  async function handleSave(session) {
    if (!rpeValue) {
      setSaveError("Kies een RPE-waarde.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await createRpeEntry({ initials, date: session.date, rpe: rpeValue, session_id: session.id });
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
        <p className="text-sm text-subtext">Kies hieronder een sessie om de RPE in te vullen.</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      {!initials ? (
        <p className="text-sm text-subtext">Vul je initialen in om je sessies te zien.</p>
      ) : loading ? (
        <p className="text-sm text-subtext">Laden...</p>
      ) : loadError ? (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{loadError}</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-subtext">Geen sessies in de afgelopen {OVERVIEW_DAYS_BACK + 1} dagen.</p>
      ) : (
        <div className="space-y-2">
          {sessions.map((session) => {
            const entry = entryBySession.get(session.id);
            const done = !!entry;
            const open = openSessionId === session.id;
            return (
              <div key={session.id}>
                <button
                  type="button"
                  onClick={() => toggleSession(session)}
                  className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                    done ? "border-green-500/40 bg-green-500/10" : "border-red-500/40 bg-red-500/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-fg">
                        {formatDateNL(session.date)}
                        {session.label ? ` - ${session.label}` : ""}
                      </p>
                      <p className="text-xs text-subtext">
                        {sessionTypeLabel(session)} ({session.duration} min)
                      </p>
                    </div>
                    <span className={`shrink-0 text-xs font-semibold ${done ? "text-green-300" : "text-red-300"}`}>
                      {done ? `Ingevuld (RPE ${entry.rpe})` : "Nog invullen"}
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="mt-2 space-y-3 rounded-lg bg-panel p-4">
                    {done ? (
                      <p className="text-sm text-subtext">
                        Je hebt voor deze sessie al RPE {entry.rpe} ingevuld.
                      </p>
                    ) : (
                      <>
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
                        {saveError && (
                          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{saveError}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSave(session)}
                          disabled={saving}
                          className="w-full rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
                        >
                          {saving ? "Bezig..." : "Opslaan"}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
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
