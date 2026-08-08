import { daysAgo } from "./date";

// ============================================================
// Training load & ACWR
// ============================================================

// entries: array van rpe_entries met daaraan gekoppeld session.duration, bv.
// { date, rpe, duration }
export function withLoad(entries) {
  return entries.map((e) => ({ ...e, load: e.rpe * e.duration }));
}

// Geeft { acute, chronic, acwr, status, hasFullWindow } terug voor één atleet.
// - acute = som van load in de laatste 7 dagen (vandaag inclusief)
// - chronic = gemiddelde load per week over de laatste 4 weken (28 dagen)
// - acwr = acute / chronic, maar alleen als er minstens 4 weken (28 dagen) aan
//   historie is - anders null ("niet genoeg data")
export function computeLoadStats(entriesWithLoad) {
  let acute = 0;
  let chronicSum = 0;
  let maxDaysAgo = -Infinity;

  for (const e of entriesWithLoad) {
    const da = daysAgo(e.date);
    if (da < 0) continue; // toekomstige datums negeren
    if (da < 7) acute += e.load;
    if (da < 28) chronicSum += e.load;
    if (da > maxDaysAgo) maxDaysAgo = da;
  }

  const chronic = chronicSum / 4;
  const hasFullWindow = maxDaysAgo >= 27;

  let acwr = null;
  let status = null;
  if (hasFullWindow && chronic > 0) {
    acwr = acute / chronic;
    if (acwr > 1.5) status = "hoog";
    else if (acwr < 0.8) status = "laag";
    else status = "oke";
  }

  return { acute, chronic, acwr, status, hasFullWindow };
}

// ============================================================
// Snelheid uit een record
// ============================================================

// Snelheid in m/s, of null als niet te berekenen.
export function recordSpeedMs(record) {
  if (!record.duration || record.duration <= 0) return null;

  if (record.type === "wedstrijd") {
    if (!record.event) return null;
    const match = String(record.event).match(/^(\d+(\.\d+)?)/);
    if (!match) return null;
    const distance = parseFloat(match[1]);
    return distance / record.duration;
  }

  if (record.distance) {
    return record.distance / record.duration;
  }

  return null;
}

export function msToKmh(ms) {
  if (ms == null) return null;
  return ms * 3.6;
}

// ============================================================
// MSS / MAS / ASR
// ============================================================

// MSS = hoogste snelheid uit sprint-records met vliegende start.
export function computeMSS(records) {
  let best = null;
  for (const r of records) {
    if (r.type !== "sprint" || r.start_type !== "vliegend") continue;
    const speed = recordSpeedMs(r);
    if (speed != null && (best === null || speed > best)) best = speed;
  }
  return best;
}

// MAS = snelheid van de meest recente "mas" (Time Trial) meting.
export function computeMAS(records) {
  const masRecords = records.filter((r) => r.type === "mas");
  if (masRecords.length === 0) return null;
  const sorted = [...masRecords].sort((a, b) => new Date(b.date) - new Date(a.date));
  return recordSpeedMs(sorted[0]);
}

export function computeASR(mss, mas) {
  if (mss == null || mas == null) return null;
  return mss - mas;
}

// ============================================================
// Persoonlijke records (PB's)
// ============================================================

// Laagste duration per unieke combinatie van distance + start_type.
export function computeSprintPBs(records) {
  const sprints = records.filter((r) => r.type === "sprint" && r.duration);
  const map = new Map();
  for (const r of sprints) {
    const key = `${r.distance}_${r.start_type}`;
    const current = map.get(key);
    if (!current || r.duration < current.duration) map.set(key, r);
  }
  return [...map.values()].sort((a, b) => (a.distance || 0) - (b.distance || 0));
}

// Laagste duration per unieke combinatie van season + event.
export function computeWedstrijdPBs(records) {
  const wedstrijden = records.filter((r) => r.type === "wedstrijd" && r.duration);
  const map = new Map();
  for (const r of wedstrijden) {
    const key = `${r.season}_${r.event}`;
    const current = map.get(key);
    if (!current || r.duration < current.duration) map.set(key, r);
  }
  return [...map.values()];
}

// Hoogste height voor een sprongtype (sj / cmj / dj).
export function computeJumpPB(records, type) {
  let best = null;
  for (const r of records) {
    if (r.type !== type || r.height == null) continue;
    if (!best || r.height > best.height) best = r;
  }
  return best;
}

export function computeAllJumpPBs(records) {
  return {
    sj: computeJumpPB(records, "sj"),
    cmj: computeJumpPB(records, "cmj"),
    dj: computeJumpPB(records, "dj"),
  };
}
