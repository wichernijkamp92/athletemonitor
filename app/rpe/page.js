"use client";

import { useEffect, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import { ATHLETE_PIN, SESSION_TYPE_LABELS } from "@/lib/constants";
import { fetchSessionsByDate, createRpeEntry } from "@/lib/api";
import { todayStr } from "@/lib/date";

function RpeFormContent() {
  const [initials, setInitials] = useState("");
  const [date, setDate] = useState(todayStr());
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState("");
  const [rpe, setRpe] = useState(5);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
        setSessionId(data.length === 1 ? data[0].id : "");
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
  }, [date]);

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
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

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
                  <span className="text-sm text-fg">
                    {s.label ? `${s.label} - ` : ""}
                    {SESSION_TYPE_LABELS[s.type] || s.type} ({s.duration} min)
                  </span>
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
          <label className="mb-2 block text-sm text-subtext">
            RPE (1-10): <span className="font-semibold text-fg">{rpe}</span>
          </label>
          <input
            type="range"
            min={1}
            max={10}
            value={rpe}
            onChange={(e) => setRpe(e.target.value)}
            className="w-full accent-lime"
          />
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
