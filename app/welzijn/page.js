"use client";

import { useEffect, useMemo, useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import ScalePicker from "@/components/ScalePicker";
import { ATHLETE_PIN, WELLNESS_LABELS } from "@/lib/constants";
import { WELLNESS_COLOR_RANGE } from "@/lib/colors";
import { fetchWellnessEntriesByInitials, createWellnessEntry } from "@/lib/api";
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
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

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
    setSoreness(null);
    setStress(null);
    setFatigue(null);
    setSaveError("");
  }

  async function handleSave(date) {
    if (!soreness || !stress || !fatigue) {
      setSaveError("Vul alle drie de scores in.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await createWellnessEntry({ initials, date, soreness, stress, fatigue });
      setOpenDate(null);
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
                      {done ? `Ingevuld (${entry.soreness}/${entry.stress}/${entry.fatigue})` : "Nog invullen"}
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="mt-2 space-y-4 rounded-lg bg-panel p-4">
                    {done ? (
                      <p className="text-sm text-subtext">
                        Al ingevuld - spierpijn {entry.soreness}, stress {entry.stress}, vermoeidheid {entry.fatigue}.
                      </p>
                    ) : (
                      <>
                        <ScoreField label="Spierpijn" value={soreness} onChange={setSoreness} />
                        <ScoreField label="Stress" value={stress} onChange={setStress} />
                        <ScoreField label="Vermoeidheid" value={fatigue} onChange={setFatigue} />
                        {saveError && (
                          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{saveError}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSave(date)}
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

export default function WelzijnPage() {
  return (
    <PinGate role="athlete" pin={ATHLETE_PIN}>
      <WellnessFormContent />
    </PinGate>
  );
}
