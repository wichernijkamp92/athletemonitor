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

export async function createSession({ date, label, duration, type, content, training_focus }) {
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
