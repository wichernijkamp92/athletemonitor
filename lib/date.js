// Datumhelpers. We werken overal met "YYYY-MM-DD" strings (zelfde formaat als
// Postgres `date` en <input type="date">), gebaseerd op de lokale tijdzone van de
// gebruiker (niet UTC), zodat "vandaag" om 23:00 lokale tijd niet per ongeluk morgen wordt.

export function todayStr() {
  const d = new Date();
  const offsetMs = d.getTimezoneOffset() * 60000;
  const local = new Date(d.getTime() - offsetMs);
  return local.toISOString().slice(0, 10);
}

// Aantal dagen geleden t.o.v. vandaag. 0 = vandaag, 1 = gisteren, negatief = toekomst.
export function daysAgo(dateStr) {
  if (!dateStr) return Infinity;
  const today = new Date(todayStr() + "T00:00:00");
  const d = new Date(dateStr + "T00:00:00");
  return Math.round((today - d) / 86400000);
}

export function formatDateNL(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

// Telt n dagen op bij een "YYYY-MM-DD" string (n mag negatief zijn).
export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
