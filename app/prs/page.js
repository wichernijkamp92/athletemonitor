"use client";

import { useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ConfirmDialog from "@/components/ConfirmDialog";
import ButtonGroup from "@/components/ButtonGroup";
import {
  ATHLETE_PIN,
  RECORD_TYPE_LABELS,
  TEST_TYPES,
  WEDSTRIJD_EVENTS,
  SEASON_LABELS,
  START_TYPE_LABELS,
  JUMP_TYPES,
  PR_CATEGORY_LABELS,
} from "@/lib/constants";
import { fetchRecords, createRecord, updateRecord, deleteRecord } from "@/lib/api";
import { todayStr, formatDateNL } from "@/lib/date";
import {
  recordSpeedMs,
  msToKmh,
  computeWedstrijdPBs,
  computeSprintPBs,
  computeAllJumpPBs,
  computeMAS,
} from "@/lib/calculations";

const CATEGORY_OPTIONS = Object.entries(PR_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
const SEASON_OPTIONS = Object.entries(SEASON_LABELS).map(([value, label]) => ({ value, label }));
const TEST_TYPE_OPTIONS = Object.entries(TEST_TYPES).map(([value, label]) => ({ value, label }));
const START_TYPE_OPTIONS = Object.entries(START_TYPE_LABELS).map(([value, label]) => ({ value, label }));

const EMPTY_FORM = {
  category: "wedstrijd",
  type: "wedstrijd",
  date: todayStr(),
  season: "outdoor",
  event: WEDSTRIJD_EVENTS.outdoor[0],
  distance: "",
  startType: "staand",
  height: "",
  boxHeight: "",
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
  if (r.type === "dj") {
    return `${r.box_height != null ? `box ${r.box_height}cm - ` : ""}${r.height} cm`;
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

function PbCard({ label, value, sub }) {
  return (
    <div className="rounded-lg border border-white/10 bg-bg px-3 py-2">
      <p className="text-xs text-subtext">{label}</p>
      <p className="text-sm font-semibold text-fg">{value}</p>
      {sub && <p className="text-xs text-subtext">{sub}</p>}
    </div>
  );
}

function RecordFormContent() {
  const [initials, setInitials] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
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
      if (field === "category") {
        if (value === "wedstrijd") {
          next.type = "wedstrijd";
          next.season = "outdoor";
          next.event = WEDSTRIJD_EVENTS.outdoor[0];
        } else {
          next.type = "sprint";
        }
      }
      if (field === "season") {
        next.event = WEDSTRIJD_EVENTS[value][0];
      }
      return next;
    });
  }

  function startEdit(r) {
    setEditingId(r.id);
    setForm({
      category: r.type === "wedstrijd" ? "wedstrijd" : "test",
      type: r.type,
      date: r.date,
      season: r.season || "outdoor",
      event: r.event || WEDSTRIJD_EVENTS[r.season || "outdoor"][0],
      distance: r.distance ?? "",
      startType: r.start_type || "staand",
      height: r.height ?? "",
      boxHeight: r.box_height ?? "",
      duration: r.duration ?? "",
    });
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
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
    if (form.type === "dj") {
      if (!form.height || !form.boxHeight) throw new Error("Vul boxhoogte en spronghoogte in.");
      return { ...base, box_height: Number(form.boxHeight), height: Number(form.height) };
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
      if (editingId) {
        await updateRecord(editingId, payload);
        setSuccess("Record bijgewerkt.");
        setEditingId(null);
        setForm(EMPTY_FORM);
      } else {
        await createRecord(payload);
        setSuccess("Record opgeslagen.");
        setForm((f) => ({ ...EMPTY_FORM, category: f.category, type: f.type, date: f.date }));
      }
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
      if (editingId === toDelete.id) cancelEdit();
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
        {editingId && (
          <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">Je bewerkt een bestaand record.</p>
        )}

        <div>
          <ButtonGroup options={CATEGORY_OPTIONS} value={form.category} onChange={(v) => update("category", v)} columns={2} />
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

        {form.category === "wedstrijd" && (
          <>
            <div>
              <label className="mb-2 block text-sm text-subtext">Seizoen</label>
              <ButtonGroup options={SEASON_OPTIONS} value={form.season} onChange={(v) => update("season", v)} columns={2} />
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Onderdeel</label>
              <ButtonGroup
                options={WEDSTRIJD_EVENTS[form.season].map((ev) => ({ value: ev, label: ev }))}
                value={form.event}
                onChange={(v) => update("event", v)}
                columns={3}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-subtext">Tijd (seconden)</label>
              <input
                type="number"
                step="0.01"
                placeholder="bv. 7.89"
                value={form.duration}
                onChange={(e) => update("duration", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
              />
            </div>
          </>
        )}

        {form.category === "test" && (
          <>
            <div>
              <label className="mb-2 block text-sm text-subtext">Type</label>
              <ButtonGroup options={TEST_TYPE_OPTIONS} value={form.type} onChange={(v) => update("type", v)} columns={2} />
            </div>

            {form.type === "sprint" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-2 block text-sm text-subtext">Afstand (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="bv. 30"
                      value={form.distance}
                      onChange={(e) => update("distance", e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-subtext">Tijd (s)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="bv. 4.12"
                      value={form.duration}
                      onChange={(e) => update("duration", e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm text-subtext">Starttype</label>
                  <ButtonGroup
                    options={START_TYPE_OPTIONS}
                    value={form.startType}
                    onChange={(v) => update("startType", v)}
                    columns={2}
                  />
                </div>
              </>
            )}

            {form.type === "mas" && (
              <div className="grid grid-cols-2 gap-3">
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
                  <label className="mb-2 block text-sm text-subtext">Tijd (s)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.duration}
                    onChange={(e) => update("duration", e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                  />
                </div>
              </div>
            )}

            {(form.type === "sj" || form.type === "cmj") && (
              <div>
                <label className="mb-2 block text-sm text-subtext">Spronghoogte (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.height}
                  onChange={(e) => update("height", e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                />
              </div>
            )}

            {form.type === "dj" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-2 block text-sm text-subtext">Boxhoogte (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="vanaf welke hoogte"
                    value={form.boxHeight}
                    onChange={(e) => update("boxHeight", e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm text-subtext">Spronghoogte (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.height}
                    onChange={(e) => update("height", e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
                  />
                </div>
              </div>
            )}
          </>
        )}

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">{success}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
          >
            {saving ? "Bezig..." : editingId ? "Wijzigingen opslaan" : "Opslaan"}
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
              <PbCard
                label="Drop Jump"
                value={jumpPBs.dj ? `${jumpPBs.dj.height} cm` : "—"}
                sub={jumpPBs.dj?.box_height != null ? `vanaf box ${jumpPBs.dj.box_height} cm` : null}
              />
            </div>
            {sprintPBs.length === 0 && <p className="mt-2 text-xs text-subtext">Nog geen sprintresultaten.</p>}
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
                <div className="flex shrink-0 gap-3">
                  <button type="button" onClick={() => startEdit(r)} className="text-sm text-lime underline">
                    bewerken
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(r)}
                    className="text-sm text-red-300 underline"
                  >
                    verwijderen
                  </button>
                </div>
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
