"use client";

import { useState } from "react";
import PinGate from "@/components/PinGate";
import InitialsLock from "@/components/InitialsLock";
import { ATHLETE_PIN } from "@/lib/constants";
import { createWellnessEntry } from "@/lib/api";
import { todayStr } from "@/lib/date";

function Slider({ label, value, onChange }) {
  return (
    <div>
      <label className="mb-2 block text-sm text-subtext">
        {label} (1-5): <span className="font-semibold text-fg">{value}</span>
      </label>
      <input
        type="range"
        min={1}
        max={5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-lime"
      />
    </div>
  );
}

function WellnessFormContent() {
  const [initials, setInitials] = useState("");
  const [date, setDate] = useState(todayStr());
  const [soreness, setSoreness] = useState(3);
  const [stress, setStress] = useState(3);
  const [fatigue, setFatigue] = useState(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      await createWellnessEntry({ initials, date, soreness, stress, fatigue });
      setSuccess("Welzijn opgeslagen.");
    } catch (err) {
      setError("Opslaan mislukt: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">Welzijn invullen</h1>
        <p className="text-sm text-subtext">Hoe voel je je vandaag?</p>
      </div>

      <div className="rounded-xl bg-panel p-4">
        <label className="mb-2 block text-sm text-subtext">Initialen</label>
        <InitialsLock onChange={setInitials} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl bg-panel p-4">
        <div>
          <label className="mb-2 block text-sm text-subtext">Datum</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
          />
        </div>

        <Slider label="Spierpijn" value={soreness} onChange={setSoreness} />
        <Slider label="Stress" value={stress} onChange={setStress} />
        <Slider label="Vermoeidheid" value={fatigue} onChange={setFatigue} />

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

export default function WelzijnPage() {
  return (
    <PinGate role="athlete" pin={ATHLETE_PIN}>
      <WellnessFormContent />
    </PinGate>
  );
}
