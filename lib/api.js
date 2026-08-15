import { supabase } from "./supabaseClient";

// Alle functies gooien een Error bij falen - de aanroepende component vangt dit af
// in een try/catch en toont een duidelijke foutmelding in de UI.

// ============================================================
// Sessions (coach)
// ============================================================

export async function fetchSessions() {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchSessionsByDate(date) {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("date", date)
    .order("label", { ascending: true });
  if (error) throw error;
  return data;
}

export async function fetchSessionsInRange(fromDate, toDate) {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .gte("date", fromDate)
    .lte("date", toDate)
    .order("date", { ascending: false });
  if (error) throw error;
  return data;
}

export async function createSession({
  date,
  label,
  duration,
  type,
  content,
  training_focus,
  created_by,
  owner_initials,
}) {
  const { data, error } = await supabase
    .from("sessions")
    .insert([
      {
        date,
        label: label || null,
        duration,
        type,
        content: content || null,
        training_focus: type === "training" ? training_focus || null : null,
        created_by: created_by || "coach",
        owner_initials: created_by === "athlete" ? owner_initials : null,
      },
    ])
    .select();
  if (error) throw error;
  return data[0];
}

export async function updateSession(id, { date, label, duration, type, content, training_focus }) {
  const { data, error } = await supabase
    .from("sessions")
    .update({
      date,
      label: label || null,
      duration,
      type,
      content: content || null,
      training_focus: type === "training" ? training_focus || null : null,
    })
    .eq("id", id)
    .select();
  if (error) throw error;
  return data[0];
}

export async function deleteSession(id) {
  const { error } = await supabase.from("sessions").delete().eq("id", id);
  if (error) throw error;
}

// ============================================================
// Session exercises (door de coach gedefinieerde oefeningen binnen een sessie)
// ============================================================

export async function fetchSessionExercises(sessionIds) {
  if (!sessionIds || sessionIds.length === 0) return [];
  const { data, error } = await supabase
    .from("session_exercises")
    .select("*")
    .in("session_id", sessionIds)
    .order("position", { ascending: true });
  if (error) throw error;
  return data;
}

// Doelwaarden per herhaling/set (ladder/piramide-rijen) voor een set oefeningen.
export async function fetchSessionExerciseTargets(sessionExerciseIds) {
  if (!sessionExerciseIds || sessionExerciseIds.length === 0) return [];
  const { data, error } = await supabase
    .from("session_exercise_targets")
    .select("*")
    .in("session_exercise_id", sessionExerciseIds)
    .order("position", { ascending: true });
  if (error) throw error;
  return data;
}

// Voor het coach-overzicht: alle doelwaarden in één keer, zodat de betekenis van elke
// gelogde herhaling/set (afstand/reps) bekend is zonder per atleet opnieuw te laden.
export async function fetchAllSessionExerciseTargets() {
  const { data, error } = await supabase.from("session_exercise_targets").select("*");
  if (error) throw error;
  return data;
}

// Vervangt alle oefeningen (en hun doelwaarden per herhaling/set) van een sessie door
// de gegeven lijst. Elke oefening heeft nu een `targets`-array: één rij per te loggen
// herhaling/set, met een eigen afstand/tijd/intensiteit (sprint) of reps/gewicht
// (kracht) - zo kan een ladder (50-60-70-90m) of piramide (10x40, 8x50, ...) per rij
// een andere doelwaarde hebben. Let op: dit verwijdert (cascade) ook al gelogde
// resultaten voor oefeningen die niet meer in de nieuwe lijst voorkomen.
export async function replaceSessionExercises(sessionId, exercises) {
  const { error: deleteError } = await supabase.from("session_exercises").delete().eq("session_id", sessionId);
  if (deleteError) throw deleteError;

  if (!exercises || exercises.length === 0) return [];

  const created = [];
  for (let index = 0; index < exercises.length; index++) {
    const ex = exercises[index];
    const { data, error } = await supabase
      .from("session_exercises")
      .insert([
        {
          session_id: sessionId,
          position: index,
          name: ex.name,
          kind: ex.kind,
          sets: ex.targets.length,
        },
      ])
      .select();
    if (error) throw error;
    const sessionExercise = data[0];
    created.push(sessionExercise);

    const targetRows = ex.targets.map((t, i) => ({
      session_exercise_id: sessionExercise.id,
      position: i + 1,
      round_number: t.round_number ?? 1,
      target_distance: t.target_distance ?? null,
      target_time: t.target_time ?? null,
      intensity_pct: t.intensity_pct ?? null,
      target_reps: t.target_reps ?? null,
      target_weight: t.target_weight ?? null,
      rest_note: t.rest_note || null,
    }));
    if (targetRows.length > 0) {
      const { error: targetError } = await supabase.from("session_exercise_targets").insert(targetRows);
      if (targetError) throw targetError;
    }
  }
  return created;
}

// Voegt één extra rij (herhaling/set) toe aan een bestaande oefening - bv. een atleet
// die een ongeplande extra herhaling heeft gelopen, of een coach die tijdens het
// bewerken snel een regel wil toevoegen. Werkt los van replaceSessionExercises, zodat
// bestaande gelogde resultaten van andere rijen niet worden aangeraakt.
export async function addSessionExerciseTarget(sessionExerciseId, { position, round_number, sets, ...target }) {
  const { data, error } = await supabase
    .from("session_exercise_targets")
    .insert([
      {
        session_exercise_id: sessionExerciseId,
        position,
        round_number: round_number ?? 1,
        target_distance: target.target_distance ?? null,
        target_time: target.target_time ?? null,
        intensity_pct: target.intensity_pct ?? null,
        target_reps: target.target_reps ?? null,
        target_weight: target.target_weight ?? null,
        rest_note: target.rest_note || null,
      },
    ])
    .select();
  if (error) throw error;

  if (sets != null) {
    const { error: updateError } = await supabase.from("session_exercises").update({ sets }).eq("id", sessionExerciseId);
    if (updateError) throw updateError;
  }

  return data[0];
}

// ============================================================
// Exercise logs (wat de atleet daadwerkelijk heeft gelogd)
// ============================================================

export async function fetchExerciseLogs(sessionExerciseIds, initials) {
  if (!sessionExerciseIds || sessionExerciseIds.length === 0) return [];
  const { data, error } = await supabase
    .from("exercise_logs")
    .select("*")
    .in("session_exercise_id", sessionExerciseIds)
    .eq("initials", initials);
  if (error) throw error;
  return data;
}

export async function fetchExerciseLogsForAthlete(initials) {
  const { data, error } = await supabase
    .from("exercise_logs")
    .select("*, exercise:session_exercises(*, session:sessions(*))")
    .eq("initials", initials);
  if (error) throw error;
  return data;
}

// Voor het coach-overzicht: alle gelogde resultaten van alle atleten in één keer op,
// zodat er niet opnieuw geladen hoeft te worden bij het wisselen van atleet.
export async function fetchAllExerciseLogs() {
  const { data, error } = await supabase
    .from("exercise_logs")
    .select("*, exercise:session_exercises(*, session:sessions(*))")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function upsertExerciseLog(log) {
  const { data, error } = await supabase
    .from("exercise_logs")
    .upsert([log], { onConflict: "session_exercise_id,initials,set_number" })
    .select();
  if (error) throw error;
  return data[0];
}

// Laat een atleet zelf, ter plekke, een resultaat toevoegen aan een sessie - ook als de
// coach daar geen oefening voor heeft klaargezet (of bij een eigen/zelfstandige sessie).
// Maakt in één keer een oefening + één of meerdere doelwaarden (voor context) + de
// gelogde resultaten aan, zodat het meteen als "gedaan" telt (geen aparte plan-dan-log-
// stap nodig). `rows` is een lijst van { round_number, distance, time, reps, weight,
// reps_completed } - zo kan een atleet in één keer bv. "2x 60m" of "3x8 squats" loggen.
export async function addAdHocExercise({ sessionId, initials, name, kind, position, rows }) {
  const { data: exData, error: exError } = await supabase
    .from("session_exercises")
    .insert([{ session_id: sessionId, position, name, kind, sets: rows.length }])
    .select();
  if (exError) throw exError;
  const exercise = exData[0];

  const targetRows = rows.map((r, i) => ({
    session_exercise_id: exercise.id,
    position: i + 1,
    round_number: r.round_number || 1,
    target_distance: kind === "sprint" ? r.distance ?? null : null,
    target_reps: kind === "strength" ? r.reps ?? null : null,
  }));
  const { data: targetsData, error: targetError } = await supabase
    .from("session_exercise_targets")
    .insert(targetRows)
    .select();
  if (targetError) throw targetError;

  const logRows = rows.map((r, i) => ({
    session_exercise_id: exercise.id,
    initials,
    set_number: i + 1,
    value_time: kind === "sprint" ? r.time ?? null : null,
    value_weight: kind === "strength" ? r.weight ?? null : null,
    reps_completed: kind === "strength" ? r.reps_completed ?? null : null,
  }));
  const { data: logsData, error: logError } = await supabase.from("exercise_logs").insert(logRows).select();
  if (logError) throw logError;

  return { exercise, targets: targetsData, logs: logsData };
}

// ============================================================
// RPE
// ============================================================

export async function fetchRpeEntries() {
  const { data, error } = await supabase
    .from("rpe_entries")
    .select("*, session:sessions(*)")
    .order("date", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchRpeEntriesByInitials(initials) {
  const { data, error } = await supabase.from("rpe_entries").select("*").eq("initials", initials);
  if (error) throw error;
  return data;
}

export async function createRpeEntry({ initials, date, rpe, session_id, athlete_note }) {
  const { data, error } = await supabase
    .from("rpe_entries")
    .insert([{ initials, date, rpe, session_id, athlete_note: athlete_note || null }])
    .select();
  if (error) throw error;
  return data[0];
}

export async function updateRpeEntry(id, rpe, athlete_note) {
  const { data, error } = await supabase
    .from("rpe_entries")
    .update({ rpe, athlete_note: athlete_note || null })
    .eq("id", id)
    .select();
  if (error) throw error;
  return data[0];
}

export async function deleteRpeEntry(id) {
  const { error } = await supabase.from("rpe_entries").delete().eq("id", id);
  if (error) throw error;
}

// ============================================================
// Welzijn
// ============================================================

export async function fetchWellnessEntries() {
  const { data, error } = await supabase
    .from("wellness_entries")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchWellnessEntriesByInitials(initials) {
  const { data, error } = await supabase.from("wellness_entries").select("*").eq("initials", initials);
  if (error) throw error;
  return data;
}

export async function createWellnessEntry({ initials, date, soreness, stress, fatigue, sleep_hours }) {
  const { data, error } = await supabase
    .from("wellness_entries")
    .insert([{ initials, date, soreness, stress, fatigue, sleep_hours: sleep_hours ?? null }])
    .select();
  if (error) throw error;
  return data[0];
}

export async function updateWellnessEntry(id, { soreness, stress, fatigue, sleep_hours }) {
  const { data, error } = await supabase
    .from("wellness_entries")
    .update({ soreness, stress, fatigue, sleep_hours: sleep_hours ?? null })
    .eq("id", id)
    .select();
  if (error) throw error;
  return data[0];
}

export async function deleteWellnessEntry(id) {
  const { error } = await supabase.from("wellness_entries").delete().eq("id", id);
  if (error) throw error;
}

// ============================================================
// Session attendance ("ik heb deze sessie niet gedaan")
// ============================================================
// Er wordt alleen een rij aangemaakt als een atleet een sessie actief als niet-gedaan
// markeert - geen rij betekent gewoon "onbekend/normaal" (huidige gedrag).

export async function fetchSessionAttendanceByInitials(initials) {
  const { data, error } = await supabase.from("session_attendance").select("*").eq("initials", initials);
  if (error) throw error;
  return data;
}

export async function markSessionNotAttended(sessionId, initials) {
  const { data, error } = await supabase
    .from("session_attendance")
    .upsert([{ session_id: sessionId, initials, attended: false }], { onConflict: "session_id,initials" })
    .select();
  if (error) throw error;
  return data[0];
}

export async function clearSessionAttendance(sessionId, initials) {
  const { error } = await supabase
    .from("session_attendance")
    .delete()
    .eq("session_id", sessionId)
    .eq("initials", initials);
  if (error) throw error;
}

// ============================================================
// Records / PR's
// ============================================================

export async function fetchRecords() {
  const { data, error } = await supabase
    .from("records")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return data;
}

export async function createRecord(record) {
  const { data, error } = await supabase.from("records").insert([record]).select();
  if (error) throw error;
  return data[0];
}

export async function updateRecord(id, record) {
  const { data, error } = await supabase.from("records").update(record).eq("id", id).select();
  if (error) throw error;
  return data[0];
}

export async function deleteRecord(id) {
  const { error } = await supabase.from("records").delete().eq("id", id);
  if (error) throw error;
}
