"use client";

import { useEffect, useState } from "react";

// Vergrendelt children achter een pincode. Eén keer ontgrendeld per tabblad-rol
// (coach/atleet) per sessie/device (sessionStorage) - hoeft niet in de database.
export default function PinGate({ role, pin, children }) {
  const storageKey = `mp_pin_${role}`;
  const [checked, setChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(storageKey) === "ok") {
        setUnlocked(true);
      }
    } catch {
      // sessionStorage niet beschikbaar - gewoon om pincode blijven vragen
    }
    setChecked(true);
  }, [storageKey]);

  function handleSubmit(e) {
    e.preventDefault();
    if (input === pin) {
      try {
        sessionStorage.setItem(storageKey, "ok");
      } catch {
        // negeren - blijft dan ontgrendeld voor deze render, maar niet blijvend
      }
      setUnlocked(true);
      setError("");
    } else {
      setError("Onjuiste pincode.");
      setInput("");
    }
  }

  if (!checked) return null;

  if (!unlocked) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-xs space-y-4 rounded-xl bg-panel p-6"
        >
          <h2 className="text-lg font-semibold text-fg">Voer pincode in</h2>
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            placeholder="Pincode"
          />
          {error && <p className="text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-lime py-2 font-semibold text-bg"
          >
            Ontgrendelen
          </button>
        </form>
      </div>
    );
  }

  return children;
}
