"use client";

import { useEffect, useState } from "react";
import PinGate from "@/components/PinGate";
import ConfirmDialog from "@/components/ConfirmDialog";
import { COACH_PIN, SESSION_TYPE_LABELS } from "@/lib/constants";
import { fetchSessions, createSession, deleteSession } from "@/lib/api";
import { todayStr, formatDateNL } from "@/lib/date";

const EMPTY_FORM = {
  date: todayStr(),
  label: "",
  duration: "60",
  type: "training",
  content: "",
};

function SessionsManager() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await fetchSessions();
      setSessions(data);
    } catch (err) {
      setError("Kon sessies niet laden: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.date || !form.duration) {
      setError("Vul datum en duur in.");
      return;
    }

    setSaving(true);
    try {
      await createSession({
        date: form.date,
        label: form.label,
        duration: Number(form.duration),
        type: form.type,
        content: form.content,
      });
      setSuccess("Sessie aangemaakt.");
      setForm({ ...EMPTY_FORM, date: form.date });
      await load();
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
      await deleteSession(toDelete.id);
      setToDelete(null);
      await load();
    } catch (err) {
      setError("Verwijderen mislukt: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-fg">Sessies</h1>
        <p className="text-sm text-subtext">Plan trainingen en wedstrijden in.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-panel p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-2 block text-sm text-subtext">Datum</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => update("date", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm text-subtext">Label (optioneel)</label>
            <input
              type="text"
              placeholder="bv. Ochtend"
              value={form.label}
              onChange={(e) => update("label", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-2 block text-sm text-subtext">Duur (minuten)</label>
            <input
              type="number"
              min={1}
              value={form.duration}
              onChange={(e) => update("duration", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm text-subtext">Type</label>
            <select
              value={form.type}
              onChange={(e) => update("type", e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            >
              {Object.entries(SESSION_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm text-subtext">Inhoud (optioneel)</label>
          <textarea
            rows={3}
            value={form.content}
            onChange={(e) => update("content", e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-bg px-3 py-2 text-fg outline-none focus:border-lime"
            placeholder="Trainingsinhoud..."
          />
        </div>

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime">{success}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-lime py-2 font-semibold text-bg disabled:opacity-60"
        >
          {saving ? "Bezig..." : "Sessie aanmaken"}
        </button>
      </form>

      <div className="rounded-xl bg-panel p-4">
        <h2 className="mb-3 font-semibold text-fg">Alle sessies</h2>
        {loading ? (
          <p className="text-sm text-subtext">Laden...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-subtext">Nog geen sessies.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2">
                <div>
                  <p className="text-sm text-fg">
                    {formatDateNL(s.date)}
                    {s.label ? ` - ${s.label}` : ""} - {SESSION_TYPE_LABELS[s.type] || s.type} ({s.duration} min)
                  </p>
                  {s.content && <p className="mt-1 text-xs text-subtext">{s.content}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setToDelete(s)}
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
        title="Sessie verwijderen"
        message="Weet je zeker dat je deze sessie wilt verwijderen? Gekoppelde RPE-scores worden ook verwijderd."
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function SessiesPage() {
  return (
    <PinGate role="coach" pin={COACH_PIN}>
      <SessionsManager />
    </PinGate>
  );
}
