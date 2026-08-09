"use client";

import { useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  ATHLETE_PIN,
  RECORD_TYPE_LABELS,
  RECORD_TYPES,
  WEDSTRIJD_EVENTS,
  SEASON_LABELS,
  START_TYPE_LABELS,
  JUMP_TYPES,
} from "@/lib/constants";
import { fetchRecords, createRecord, deleteRecord } from "@/lib/api";
import { todayStr, formatDateNL } from "@/lib/date";
import {
  recordSpeedMs,
  msToKmh,
  computeWedstrijdPBs,
  computeSprintPBs,
  computeAllJumpPBs,
  computeMAS,
} from "@/lib/calculations";

function PbCard({ label, value, sub }) {
  return (
    <div className="rounded-lg border border-white/10 bg-bg px-3 py-2">
      <p className="text-xs text-subtext">{label}</p>
      <p className="text-sm font-semibold text-fg">{value}</p>
      {sub && <p className="text-xs text-subtext">{sub}</p>}
    </div>
  );
}

const EMPTY_FORM = {
  type: "sprint",
  date: todayStr(),
  season: "outdoor",
  event: WEDSTRIJD_EVENTS.outdoor[0],
  distance: "",
  startType: "staand",
  height: "",
  duration: "",
};

function describeRecord(r) {
  if (r.type === "wedstrijd") {
    return `${SEASON_LABELS[r.season] || r.season} - ${r.event}`;
  }
  if (r.type === "sprint") {
    return `${r.distance}m (${START_TYPE_LABELS[r.start_type] || r.start_type})`;
  }
  if (r.type === "mas") {
    return `${r.distance}m`;
  }
  if (JUMP_TYPES.includes(r.type)) {
    return `${r.height} cm`;
  }
  return "";
}

function recordResult(r) {
  if (JUMP_TYPES.includes(r.type)) return `${r.height} cm`;
  if (r.duration == null) return "-";
  const speed = recordSpeedMs(r);
  const kmh = msToKmh(speed);
  const speedStr = speed != null ? ` (${speed.toFixed(2)} m/s / ${kmh.toFixed(1)} km/u)` : "";
  return `${r.duration}s${speedStr}`;
}

function RecordFormContent() {
  const [initials, setInitials] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadRecords();
  }, []);

  async function loadRecords() {
    setLoading(true);
    try {
      const data = await fetchRecords();
      setRecords(data);
    } catch (err) {
      setError("Kon records niet laden: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  const ownRecords = useMemo(
    () => records.filter((r) => r.initials === initials).sort((a, b) => new Date(b.date) - new Date(a.date)),
    [records, initials]
  );

  const wedstrijdPBs = useMemo(() => computeWedstrijdPBs(ownRecords), [ownRecords]);
  const sprintPBs = useMemo(() => computeSprintPBs(ownRecords), [ownRecords]);
  const jumpPBs = useMemo(() => computeAllJumpPBs(ownRecords), [ownRecords]);
  const mas = useMemo(() => computeMAS(ownRecords), [ownRecords]);

  function update(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === "type") {
        if (value === "wedstrijd") {
          next.season = "outdoor";
          next.event = WEDSTRIJD_EVENTS.outdoor[0];
        }
      }
      if (field === "season") {
        next.event = WEDSTRIJD_EVENTS[value][0];
      }
      return next;
    });
  }

  function buildPayload() {
    const base = { initials, date: form.date, type: form.type };
    if (form.type === "wedstrijd") {
      if (!form.duration) throw new Error("Vul een tijd (seconden) in.");
      return { ...base, season: form.season, event: form.event, duration: Number(form.duration) };
    }
    if (form.type === "sprint") {
      if (!form.distance || !form.duration) throw new Error("Vul afstand en tijd in.");
      return {
        ...base,
        distance: Number(form.distance),
        start_type: form.startType,
        duration: Number(form.duration),
      };
    }
    if (form.type === "mas") {
      if (!form.distance || !form.duration) throw new Error("Vul afstand en tijd in.");
      return { ...base, distance: Number(form.distance), duration: Number(form.duration) };
    }
    if (JUMP_TYPES.includes(form.type)) {
      if (!form.height) throw new Error("Vul een hoogte (cm) in.");
      return { ...base, height: Number(form.height) };
    }
    throw new Error("Onbekend type.");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!initials) {
      setError("Vul eerst je initialen in en klik op 'Vastzetten'.");
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload();
      await createRecord(payload);
      setSuccess("Record opgeslagen.");
      setForm((f) => ({ ...EMPTY_FORM, type: f.type, date: f.date }));
      await loadRecords();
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
      await deleteRecord(toDelete.id);
      setToDelete(null);
      await loadRecords();
    } catch (err) {
      setError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">Persoonlijke records</h1>
        <p className="text-sm text-subtext">Leg wedstrijd- en testresultaten vast.</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-panel p-4">
        <div>
          <label className="mb-2 block text-sm text-subtext">Type</label>
          <select
            value={form.type}
            onChange={(e) => update("type", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
          >
            {RECORD_TYPES.map((t) => (
              <option key={t} value={t}>
                {RECORD_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">Datum</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
          />
        </div>

        {form.type === "wedstrijd" && (
          <>
            <div>
              <label className="mb-2 block text-sm text-subtext">Seizoen</label>
              <select
                value={form.season}
                onChange={(e) => update("season", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              >
                {Object.entries(SEASON_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Onderdeel</label>
              <select
                value={form.event}
                onChange={(e) => update("event", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              >
                {WEDSTRIJD_EVENTS[form.season].map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Tijd (seconden)</label>
              <input
                type="number"
                step="0.01"
                value={form.duration}
                onChange={(e) => update("duration", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
          </>
        )}

        {form.type === "sprint" && (
          <>
            <div>
              <label className="mb-2 block text-sm text-subtext">Afstand (m)</label>
              <input
                type="number"
                step="0.1"
                value={form.distance}
                onChange={(e) => update("distance", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Startsoort</label>
              <select
                value={form.startType}
                onChange={(e) => update("startType", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              >
                {Object.entries(START_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Tijd (seconden)</label>
              <input
                type="number"
                step="0.01"
                value={form.duration}
                onChange={(e) => update("duration", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
          </>
        )}

        {form.type === "mas" && (
          <>
            <div>
              <label className="mb-2 block text-sm text-subtext">Afstand (m)</label>
              <input
                type="number"
                step="0.1"
                value={form.distance}
                onChange={(e) => update("distance", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Tijd (seconden)</label>
              <input
                type="number"
                step="0.01"
                value={form.duration}
                onChange={(e) => update("duration", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
          </>
        )}

        {JUMP_TYPES.includes(form.type) && (
          <div>
            <label className="mb-2 block text-sm text-subtext">Hoogte (cm)</label>
            <input
              type="number"
              step="0.1"
              value={form.height}
              onChange={(e) => update("height", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
        )}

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

      {initials && (
        <>
          <div className="rounded-xl bg-panel p-4">
            <h2 className="mb-3 font-semibold text-fg">Mijn wedstrijd-PR&apos;s</h2>
            {wedstrijdPBs.length === 0 ? (
              <p className="text-sm text-subtext">Nog geen wedstrijdresultaten.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {wedstrijdPBs.map((r) => {
                  const speed = recordSpeedMs(r);
                  return (
                    <PbCard
                      key={`${r.season}-${r.event}`}
                      label={`${SEASON_LABELS[r.season] || r.season} - ${r.event}`}
                      value={`${r.duration}s`}
                      sub={speed != null ? `${speed.toFixed(2)} m/s` : null}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-panel p-4">
            <h2 className="mb-3 font-semibold text-fg">Mijn test-PR&apos;s</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {sprintPBs.map((r) => {
                const speed = recordSpeedMs(r);
                return (
                  <PbCard
                    key={`${r.distance}-${r.start_type}`}
                    label={`${r.distance}m (${START_TYPE_LABELS[r.start_type] || r.start_type})`}
                    value={`${r.duration}s`}
                    sub={speed != null ? `${speed.toFixed(2)} m/s` : null}
                  />
                );
              })}
              <PbCard label="Time Trial (MAS)" value={mas != null ? `${mas.toFixed(2)} m/s` : "—"} />
              <PbCard label="Squat Jump" value={jumpPBs.sj ? `${jumpPBs.sj.height} cm` : "—"} />
              <PbCard label="Countermovement Jump" value={jumpPBs.cmj ? `${jumpPBs.cmj.height} cm` : "—"} />
              <PbCard label="Drop Jump" value={jumpPBs.dj ? `${jumpPBs.dj.height} cm` : "—"} />
            </div>
            {sprintPBs.length === 0 && (
              <p className="mt-2 text-xs text-subtext">Nog geen sprintresultaten.</p>
            )}
          </div>
        </>
      )}

      <div className="rounded-xl bg-panel p-4">
        <h2 className="mb-3 font-semibold text-fg">Mijn records</h2>
        {loading ? (
          <p className="text-sm text-subtext">Laden...</p>
        ) : !initials ? (
          <p className="text-sm text-subtext">Vul je initialen in om je records te zien.</p>
        ) : ownRecords.length === 0 ? (
          <p className="text-sm text-subtext">Nog geen records.</p>
        ) : (
          <div className="space-y-2">
            {ownRecords.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2">
                <div>
                  <p className="text-sm text-fg">
                    {RECORD_TYPE_LABELS[r.type]} - {describeRecord(r)}
                  </p>
                  <p className="text-xs text-subtext">
                    {formatDateNL(r.date)} - {recordResult(r)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setToDelete(r)}
                  className="text-sm text-red-300 underline"
                >
                  verwijderen
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Record verwijderen"
        message="Weet je zeker dat je dit record wilt verwijderen?"
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function PrsPage() {
  return (
    <PinGate role="athlete" pin={ATHLETE_PIN}>
      <RecordFormContent />
    </PinGate>
  );
}
