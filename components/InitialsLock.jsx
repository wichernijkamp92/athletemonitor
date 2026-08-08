"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "mp_athlete_initials";

// Herbruikbaar in RPE-, Welzijn- en PR-formulieren. Atleet typt initialen éénmalig,
// klikt "Vastzetten" -> daarna vergrendeld tekstveld met "niet jij?"-link om te
// ontgrendelen. Onthouden per device via localStorage (geen persoonsgegevens, max 4
// tekens).
export default function InitialsLock({ onChange }) {
  const [locked, setLocked] = useState(false);
  const [value, setValue] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setValue(stored);
        setLocked(true);
        onChange?.(stored);
      }
    } catch {
      // localStorage niet beschikbaar - gewoon leeg starten
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLock() {
    const v = value.trim().toUpperCase().slice(0, 4);
    if (!v) return;
    try {
      localStorage.setItem(STORAGE_KEY, v);
    } catch {
      // negeren
    }
    setValue(v);
    setLocked(true);
    onChange?.(v);
  }

  function handleUnlock() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // negeren
    }
    setLocked(false);
    onChange?.("");
  }

  if (!ready) return null;

  if (locked) {
    return (
      <div className="flex items-center gap-3">
        <input
          value={value}
          disabled
          className="w-24 rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg opacity-70"
        />
        <button type="button" onClick={handleUnlock} className="text-sm text-subtext underline">
          niet jij?
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <input
        value={value}
        maxLength={4}
        onChange={(e) => setValue(e.target.value.toUpperCase())}
        placeholder="Init."
        className="w-24 rounded-lg border border-white/10 bg-bg px-3 py-2 uppercase text-fg outline-none focus:border-lime"
      />
      <button
        type="button"
        onClick={handleLock}
        className="rounded-lg bg-lime px-3 py-2 text-sm font-semibold text-bg"
      >
        Vastzetten
      </button>
    </div>
  );
}
