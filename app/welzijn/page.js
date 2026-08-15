"use client";

import { useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ScalePicker from "@/components/ScalePicker";
import ConfirmDialog from "@/components/ConfirmDialog";
import { ATHLETE_PIN, WELLNESS_LABELS } from "@/lib/constants";
import { WELLNESS_COLOR_RANGE, scaleColor } from "@/lib/colors";
import { SLEEP_MIN, SLEEP_MAX, SLEEP_STEP, sleepLabel } from "@/lib/sleep";
import {
  fetchWellnessEntriesByInitials,
  createWellnessEntry,
  updateWellnessEntry,
  deleteWellnessEntry,
} from "@/lib/api";
import { todayStr, addDays, formatDateNL } from "@/lib/date";

const DAYS_BACK = 13; // toont de laatste 14 dagen (incl. vandaag)
const SCORE_VALUES = [1, 2, 3, 4, 5];

function buildDayList() {
  return Array.from({ length: DAYS_BACK + 1 }, (_, i) => addDays(todayStr(), -i));
}

function ScoreField({ label, value, onChange }) {
  return (
    <div>
      <label className="mb-2 block text-sm text-subtext">{label}</label>
      <ScalePicker
        values={SCORE_VALUES}
        labels={WELLNESS_LABELS}
        min={1}
        max={5}
        colorFrom={WELLNESS_COLOR_RANGE.from}
        colorTo={WELLNESS_COLOR_RANGE.to}
        value={value}
        onChange={onChange}
        direction="row"
      />
    </div>
  );
}

// Slaap-schuifbalk (5u of minder t/m 10u of meer). Kleur loopt van rood (weinig slaap)
// naar groen (veel slaap) - het omgekeerde van de WELLNESS_COLOR_RANGE-richting, want
// bij slaap is een hoge waarde juist goed.
function SleepField({ value, onChange }) {
  const { css } = value != null ? scaleColor(value, SLEEP_MIN, SLEEP_MAX, WELLNESS_COLOR_RANGE.to, WELLNESS_COLOR_RANGE.from) : {};
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm text-subtext">
        <span>Slaap</span>
        <span className="font-semibold text-fg">{value == null ? "Nog niet ingesteld" : sleepLabel(value)}</span>
      </div>
      <input
        type="range"
        min={SLEEP_MIN}
        max={SLEEP_MAX}
        step={SLEEP_STEP}
        value={value ?? (SLEEP_MIN + SLEEP_MAX) / 2}
        onChange={(e) => onChange(Number(e.target.value))}
        style={value != null ? { accentColor: css } : undefined}
        className="w-full accent-subtext"
      />
      <div className="mt-1 flex justify-between text-xs text-subtext">
        <span>5-</span>
        <span>10+</span>
      </div>
    </div>
  );
}

function WellnessFormContent() {
  const [initials, setInitials] = useState("");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [openDate, setOpenDate] = useState(null);
  const [soreness, setSoreness] = useState(null);
  const [stress, setStress] = useState(null);
  const [fatigue, setFatigue] = useState(null);
  const [sleepHours, setSleepHours] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const days = useMemo(buildDayList, []);

  useEffect(() => {
    if (!initials) {
      setEntries([]);
      return;
    }
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const data = await fetchWellnessEntriesByInitials(initials);
        if (!cancelled) setEntries(data);
      } catch (err) {
        if (!cancelled) setLoadError("Kon welzijnsdata niet laden: " + err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [initials, refreshTick]);

  const entryByDate = useMemo(() => {
    const map = new Map();
    entries.forEach((e) => map.set(e.date, e));
    return map;
  }, [entries]);

  function toggleDay(date) {
    if (openDate === date) {
      setOpenDate(null);
      return;
    }
    setOpenDate(date);
    const entry = entryByDate.get(date);
    setSoreness(entry ? entry.soreness : null);
    setStress(entry ? entry.stress : null);
    setFatigue(entry ? entry.fatigue : null);
    setSleepHours(entry ? entry.sleep_hours : null);
    setSaveError("");
  }

  async function handleSave(date) {
    if (!soreness || !stress || !fatigue || sleepHours == null) {
      setSaveError("Vul alle scores in (incl. slaap).");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const entry = entryByDate.get(date);
      if (entry) {
        await updateWellnessEntry(entry.id, { soreness, stress, fatigue, sleep_hours: sleepHours });
      } else {
        await createWellnessEntry({ initials, date, soreness, stress, fatigue, sleep_hours: sleepHours });
      }
      setOpenDate(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSaveError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteWellnessEntry(toDelete.id);
      if (openDate === toDelete.date) setOpenDate(null);
      setToDelete(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSaveError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">Welzijn invullen</h1>
        <p className="text-sm text-subtext">Kies hieronder een dag om je welzijn in te vullen.</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      {!initials ? (
        <p className="text-sm text-subtext">Vul je initialen in om je dagen te zien.</p>
      ) : loading ? (
        <p className="text-sm text-subtext">Laden...</p>
      ) : loadError ? (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{loadError}</p>
      ) : (
        <div className="space-y-2">
          {days.map((date) => {
            const entry = entryByDate.get(date);
            const done = !!entry;
            const open = openDate === date;
            return (
              <div key={date}>
                <button
                  type="button"
                  onClick={() => toggleDay(date)}
                  className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                    done ? "border-green-500/40 bg-green-500/10" : "border-red-500/40 bg-red-500/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-fg">{formatDateNL(date)}</p>
                    <span className={`shrink-0 text-xs font-semibold ${done ? "text-green-300" : "text-red-300"}`}>
                      {done
                        ? `Ingevuld (${entry.soreness}/${entry.stress}/${entry.fatigue}, slaap ${sleepLabel(entry.sleep_hours)})`
                        : "Nog invullen"}
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="mt-2 space-y-4 rounded-lg bg-panel p-4">
                    <ScoreField label="Spierpijn" value={soreness} onChange={setSoreness} />
                    <ScoreField label="Stress" value={stress} onChange={setStress} />
                    <ScoreField label="Vermoeidheid" value={fatigue} onChange={setFatigue} />
                    <SleepField value={sleepHours} onChange={setSleepHours} />
                    {saveError && (
                      <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{saveError}</p>
                    )}
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => handleSave(date)}
                        disabled={saving}
                        className="flex-1 rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
                      >
                        {saving ? "Bezig..." : done ? "Wijzigingen opslaan" : "Opslaan"}
                      </button>
                      {done && (
                        <button
                          type="button"
                          onClick={() => setToDelete(entry)}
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

      <ConfirmDialog
        open={!!toDelete}
        title="Welzijn verwijderen"
        message="Weet je zeker dat je de welzijnsinvulling van deze dag wilt verwijderen?"
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function WelzijnPage() {
  return (
    <PinGate role="athlete" pin={ATHLETE_PIN}>
      <WellnessFormContent />
    </PinGate>
  );
}
