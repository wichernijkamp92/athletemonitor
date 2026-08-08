"use client";

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, busy, confirmLabel = "Verwijderen" }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl bg-panel p-5">
        <h3 className="font-semibold text-fg">{title}</h3>
        <p className="text-sm text-subtext">{message}</p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm text-fg disabled:opacity-60"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-bg disabled:opacity-60"
          >
            {busy ? "Bezig..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
