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

// Vervangt alle oefeningen van een sessie door de gegeven lijst (simpel model: geen
// losse update/diff-logica). Let op: dit verwijdert (cascade) ook al gelogde
// resultaten voor oefeningen die niet meer in de nieuwe lijst voorkomen.
export async function replaceSessionExercises(sessionId, exercises) {
  const { error: deleteError } = await supabase.from("session_exercises").delete().eq("session_id", sessionId);
  if (deleteError) throw deleteError;

  if (!exercises || exercises.length === 0) return [];

  const rows = exercises.map((ex, index) => ({
    session_id: sessionId,
    position: index,
    name: ex.name,
    kind: ex.kind,
    sets: ex.sets,
    target_reps: ex.target_reps ?? null,
    target_distance: ex.target_distance ?? null,
    target_time: ex.target_time ?? null,
    target_weight: ex.target_weight ?? null,
    rest_note: ex.rest_note || null,
  }));

  const { data, error } = await supabase.from("session_exercises").insert(rows).select();
  if (error) throw error;
  return data;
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

export async function createRpeEntry({ initials, date, rpe, session_id }) {
  const { data, error } = await supabase
    .from("rpe_entries")
    .insert([{ initials, date, rpe, session_id }])
    .select();
  if (error) throw error;
  return data[0];
}

export async function updateRpeEntry(id, rpe) {
  const { data, error } = await supabase.from("rpe_entries").update({ rpe }).eq("id", id).select();
  if (error) throw error;
  return data[0];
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

export async function createWellnessEntry({ initials, date, soreness, stress, fatigue }) {
  const { data, error } = await supabase
    .from("wellness_entries")
    .insert([{ initials, date, soreness, stress, fatigue }])
    .select();
  if (error) throw error;
  return data[0];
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

export async function deleteRecord(id) {
  const { error } = await supabase.from("records").delete().eq("id", id);
  if (error) throw error;
}
