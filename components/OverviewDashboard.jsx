"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  fetchRpeEntries,
  fetchWellnessEntries,
  fetchRecords,
  fetchAllExerciseLogs,
  fetchAllSessionExerciseTargets,
} from "@/lib/api";
import { formatDateNL } from "@/lib/date";
import {
  withLoad,
  computeLoadStats,
  computeMSS,
  computeMAS,
  computeASR,
  computeWedstrijdPBs,
  computeSprintPBs,
  computeAllJumpPBs,
  recordSpeedMs,
  msToKmh,
} from "@/lib/calculations";
import {
  RECORD_TYPE_LABELS,
  SEASON_LABELS,
  START_TYPE_LABELS,
  SESSION_TYPE_LABELS,
  TRAINING_FOCUS_LABELS,
} from "@/lib/constants";

function sessionTypeLabel(session) {
  if (!session) return "";
  const base = SESSION_TYPE_LABELS[session.type] || session.type;
  if (session.type === "training" && session.training_focus) {
    return `${base} - ${TRAINING_FOCUS_LABELS[session.training_focus] || session.training_focus}`;
  }
  return base;
}

const STATUS_STYLES = {
  hoog: "bg-red-500/10 text-red-300",
  laag: "bg-amber-500/10 text-amber-300",
  oke: "bg-lime/10 text-lime",
};

function Card({ label, value, sub, statusClass }) {
  return (
    <div className={`rounded-xl bg-panel p-4 ${statusClass || ""}`}>
      <p className="text-xs uppercase tracking-wide text-subtext">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-fg">{value}</p>
      {sub && <p className="mt-1 text-xs text-subtext">{sub}</p>}
    </div>
  );
}

function speedLabel(record) {
  const speed = recordSpeedMs(record);
  if (speed == null) return "-";
  return `${speed.toFixed(2)} m/s (${msToKmh(speed).toFixed(1)} km/u)`;
}

export default function OverviewDashboard() {
  const [rpeEntries, setRpeEntries] = useState([]);
  const [wellnessEntries, setWellnessEntries] = useState([]);
  const [records, setRecords] = useState([]);
  const [exerciseLogs, setExerciseLogs] = useState([]);
  const [exerciseTargets, setExerciseTargets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [athlete, setAthlete] = useState("");
  const [expandedRows, setExpandedRows] = useState(new Set());

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [rpe, wellness, recs, exLogs, exTargets] = await Promise.all([
        fetchRpeEntries(),
        fetchWellnessEntries(),
        fetchRecords(),
        fetchAllExerciseLogs(),
        fetchAllSessionExerciseTargets(),
      ]);
      setRpeEntries(rpe);
      setWellnessEntries(wellness);
      setRecords(recs);
      setExerciseLogs(exLogs);
      setExerciseTargets(exTargets);
    } catch (err) {
      setError("Kon overzicht niet laden: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  const athletes = useMemo(() => {
    const set = new Set();
    rpeEntries.forEach((e) => set.add(e.initials));
    wellnessEntries.forEach((e) => set.add(e.initials));
    records.forEach((e) => set.add(e.initials));
    exerciseLogs.forEach((e) => set.add(e.initials));
    return [...set].sort();
  }, [rpeEntries, wellnessEntries, records, exerciseLogs]);

  useEffect(() => {
    if (!athlete && athletes.length > 0) setAthlete(athletes[0]);
  }, [athletes, athlete]);

  const athleteRpe = useMemo(
    () =>
      rpeEntries
        .filter((e) => e.initials === athlete && e.session)
        .map((e) => ({
          ...e,
          duration: e.session.duration,
          load: e.rpe * e.session.duration,
        })),
    [rpeEntries, athlete]
  );

  const loadStats = useMemo(() => computeLoadStats(withLoad(athleteRpe)), [athleteRpe]);

  const rpeChartData = useMemo(
    () =>
      [...athleteRpe]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map((e) => ({ date: formatDateNL(e.date), load: e.load, rpe: e.rpe })),
    [athleteRpe]
  );

  const athleteWellness = useMemo(
    () => wellnessEntries.filter((e) => e.initials === athlete),
    [wellnessEntries, athlete]
  );

  const wellnessChartData = useMemo(
    () =>
      [...athleteWellness]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map((e) => ({
          date: formatDateNL(e.date),
          Spierpijn: e.soreness,
          Stress: e.stress,
          Vermoeidheid: e.fatigue,
        })),
    [athleteWellness]
  );

  const latestWellness = useMemo(
    () => [...athleteWellness].sort((a, b) => new Date(b.date) - new Date(a.date))[0],
    [athleteWellness]
  );

  const athleteRecords = useMemo(() => records.filter((r) => r.initials === athlete), [records, athlete]);

  const wedstrijdPBs = useMemo(() => computeWedstrijdPBs(athleteRecords), [athleteRecords]);
  const sprintPBs = useMemo(() => computeSprintPBs(athleteRecords), [athleteRecords]);
  const jumpPBs = useMemo(() => computeAllJumpPBs(athleteRecords), [athleteRecords]);
  const mss = useMemo(() => computeMSS(athleteRecords), [athleteRecords]);
  const mas = useMemo(() => computeMAS(athleteRecords), [athleteRecords]);
  const asr = useMemo(() => computeASR(mss, mas), [mss, mas]);

  const rpeBySessionId = useMemo(() => {
    const map = new Map();
    athleteRpe.forEach((e) => map.set(e.session_id, e.rpe));
    return map;
  }, [athleteRpe]);

  const athleteExerciseLogs = useMemo(
    () => exerciseLogs.filter((l) => l.initials === athlete && l.exercise?.session),
    [exerciseLogs, athlete]
  );

  // Doelwaarde (afstand/reps/etc.) per (session_exercise_id, positie), voor context bij
  // elke gelogde herhaling/set.
  const targetByKey = useMemo(() => {
    const map = new Map();
    exerciseTargets.forEach((t) => map.set(`${t.session_exercise_id}_${t.position}`, t));
    return map;
  }, [exerciseTargets]);

  // Groepeert alle loggegevens per oefening (op naam+soort+afstand voor sprint, of
  // naam+soort+reps voor kracht). Dat laatste is belangrijk: bij een ladder (50-60-70-90m)
  // of piramide (10x40, 8x50, ...) heeft elke herhaling/set een eigen doelwaarde, en een
  // 50m-tijd mag nooit naast een 90m-tijd beland als "trager/sneller" (appels/peren).
  // Het "afwijking"-signaal vergelijkt de sessie van de laatste dag met het gemiddelde
  // van eerdere sessiedagen (niet losse sets binnen dezelfde dag met elkaar).
  const exercisePerformance = useMemo(() => {
    const groups = new Map();
    athleteExerciseLogs.forEach((log) => {
      const ex = log.exercise;
      const value = ex.kind === "sprint" ? log.value_time : log.value_weight;
      if (value == null) return;
      const target = targetByKey.get(`${ex.id}_${log.set_number}`);
      const distinguisher = ex.kind === "sprint" ? target?.target_distance ?? "?" : target?.target_reps ?? "?";
      const unitLabel = ex.kind === "sprint" ? `${distinguisher}m` : `${distinguisher} reps`;
      const key = `${ex.name}__${ex.kind}__${distinguisher}`;
      if (!groups.has(key)) {
        groups.set(key, { name: ex.name, kind: ex.kind, label: `${ex.name} (${unitLabel})`, entries: [] });
      }
      groups.get(key).entries.push({
        date: ex.session.date,
        value,
        setNumber: log.set_number,
        repsCompleted: log.reps_completed,
        rpe: rpeBySessionId.get(ex.session_id),
      });
    });

    return [...groups.values()]
      .map((g) => {
        const sorted = [...g.entries].sort((a, b) => new Date(a.date) - new Date(b.date));

        // Gemiddelde waarde per unieke sessiedag, in chronologische volgorde.
        const perDay = new Map();
        sorted.forEach((e) => {
          if (!perDay.has(e.date)) perDay.set(e.date, []);
          perDay.get(e.date).push(e.value);
        });
        const dayAverages = [...perDay.entries()]
          .sort((a, b) => new Date(a[0]) - new Date(b[0]))
          .map(([date, values]) => values.reduce((sum, v) => sum + v, 0) / values.length);

        let flag = null;
        if (dayAverages.length >= 2) {
          const latest = dayAverages[dayAverages.length - 1];
          const prior = dayAverages.slice(0, -1);
          const avg = prior.reduce((sum, v) => sum + v, 0) / prior.length;
          const diffRatio = avg === 0 ? 0 : (latest - avg) / avg;
          if (g.kind === "sprint") {
            if (diffRatio > 0.05) flag = { label: "Trager dan gebruikelijk", tone: "amber" };
            else if (diffRatio < -0.05) flag = { label: "Sneller dan gebruikelijk", tone: "good" };
          } else if (diffRatio > 0.05) {
            flag = { label: "Zwaarder dan gebruikelijk", tone: "good" };
          } else if (diffRatio < -0.05) {
            flag = { label: "Lichter dan gebruikelijk", tone: "amber" };
          }
        }
        return { ...g, entries: sorted, flag };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [athleteExerciseLogs, rpeBySessionId, targetByKey]);

  const allMeasurements = useMemo(() => {
    const rows = [];
    athleteRpe.forEach((e) =>
      rows.push({
        id: `rpe-${e.id}`,
        date: e.date,
        type: "RPE",
        detail: `RPE ${e.rpe} - ${e.session?.label ? e.session.label + " - " : ""}${sessionTypeLabel(
          e.session
        )} (${e.duration} min, load ${e.load})`,
      })
    );
    athleteWellness.forEach((e) =>
      rows.push({
        id: `wellness-${e.id}`,
        date: e.date,
        type: "Welzijn",
        detail: `Spierpijn ${e.soreness}, stress ${e.stress}, vermoeidheid ${e.fatigue}`,
      })
    );
    athleteRecords.forEach((r) => {
      let detail = RECORD_TYPE_LABELS[r.type];
      if (r.type === "wedstrijd") detail += ` - ${SEASON_LABELS[r.season] || r.season} ${r.event}: ${r.duration}s`;
      else if (r.type === "sprint")
        detail += ` - ${r.distance}m (${START_TYPE_LABELS[r.start_type] || r.start_type}): ${r.duration}s`;
      else if (r.type === "mas") detail += ` - ${r.distance}m: ${r.duration}s`;
      else detail += ` - ${r.height} cm`;
      rows.push({ id: `record-${r.id}`, date: r.date, type: detail.split(" - ")[0], detail });
    });
    athleteExerciseLogs.forEach((log) => {
      const ex = log.exercise;
      const target = targetByKey.get(`${ex.id}_${log.set_number}`);
      const value = ex.kind === "sprint" ? `${log.value_time}s` : `${log.value_weight}kg${log.reps_completed != null ? ` x ${log.reps_completed} reps` : ""}`;
      const goal =
        ex.kind === "sprint" && target?.target_distance != null
          ? ` (${target.target_distance}m)`
          : ex.kind === "strength" && target?.target_reps != null
          ? ` (doel ${target.target_reps} reps)`
          : "";
      rows.push({
        id: `exercise-${log.id}`,
        date: ex.session.date,
        type: ex.name,
        detail: `${ex.kind === "sprint" ? "Herhaling" : "Set"} ${log.set_number}${goal}: ${value}`,
      });
    });
    return rows.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [athleteRpe, athleteWellness, athleteRecords, athleteExerciseLogs, targetByKey]);

  function toggleRow(id) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (loading) return <p className="text-sm text-subtext">Laden...</p>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-fg">Overzicht</h1>
        <p className="text-sm text-subtext">Voortgang per atleet.</p>
      </div>

      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

      {athletes.length === 0 ? (
        <p className="text-sm text-subtext">Nog geen data van atleten.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {athletes.map((a) => (
              <button
                key={a}
                onClick={() => setAthlete(a)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  athlete === a ? "bg-lime text-bg" : "bg-panel text-subtext"
                }`}
              >
                {a}
              </button>
            ))}
          </div>

          {/* RPE / load */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">RPE &amp; trainingsbelasting</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Card label="Acute load (7d)" value={loadStats.acute} />
              <Card label="Chronic load (4w gem.)" value={loadStats.chronic.toFixed(0)} />
              <Card
                label="ACWR"
                value={loadStats.acwr != null ? loadStats.acwr.toFixed(2) : "—"}
                sub={
                  loadStats.acwr == null
                    ? "Nog niet genoeg data (4 weken nodig)"
                    : loadStats.status === "hoog"
                    ? "Risico: hoog"
                    : loadStats.status === "laag"
                    ? "Laag"
                    : "Oké"
                }
                statusClass={loadStats.acwr != null ? STATUS_STYLES[loadStats.status] : ""}
              />
            </div>

            {rpeChartData.length > 0 && (
              <div className="h-64 rounded-xl bg-panel p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rpeChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff1a" />
                    <XAxis dataKey="date" stroke="#7E9296" fontSize={12} />
                    <YAxis stroke="#7E9296" fontSize={12} />
                    <Tooltip contentStyle={{ background: "#10333A", border: "none", color: "#EEF3F1" }} />
                    <Bar dataKey="load" name="Load (RPE x duur)" fill="#C7F23D" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="overflow-hidden rounded-xl bg-panel">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-subtext">
                    <th className="px-4 py-2">Datum</th>
                    <th className="px-4 py-2">Sessie</th>
                    <th className="px-4 py-2">RPE</th>
                    <th className="px-4 py-2">Load</th>
                  </tr>
                </thead>
                <tbody>
                  {[...athleteRpe]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((e) => (
                      <Fragment key={e.id}>
                        <tr
                          onClick={() => toggleRow(e.id)}
                          className="cursor-pointer border-t border-white/5 text-fg hover:bg-white/5"
                        >
                          <td className="px-4 py-2">{formatDateNL(e.date)}</td>
                          <td className="px-4 py-2">
                            {e.session?.label ? `${e.session.label} - ` : ""}
                            {sessionTypeLabel(e.session)} ({e.duration} min)
                          </td>
                          <td className="px-4 py-2">{e.rpe}</td>
                          <td className="px-4 py-2">{e.load}</td>
                        </tr>
                        {expandedRows.has(e.id) && (
                          <tr className="border-t border-white/5 bg-white/5">
                            <td colSpan={4} className="px-4 py-2 text-xs text-subtext">
                              {e.session?.content || "Geen sessie-inhoud vastgelegd."}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  {athleteRpe.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-sm text-subtext">
                        Nog geen RPE-scores.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Welzijn */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">Welzijn</h2>
            <div className="grid grid-cols-3 gap-3">
              <Card label="Spierpijn" value={latestWellness ? latestWellness.soreness : "—"} />
              <Card label="Stress" value={latestWellness ? latestWellness.stress : "—"} />
              <Card label="Vermoeidheid" value={latestWellness ? latestWellness.fatigue : "—"} />
            </div>
            {wellnessChartData.length > 0 && (
              <div className="h-64 rounded-xl bg-panel p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={wellnessChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff1a" />
                    <XAxis dataKey="date" stroke="#7E9296" fontSize={12} />
                    <YAxis domain={[1, 5]} stroke="#7E9296" fontSize={12} />
                    <Tooltip contentStyle={{ background: "#10333A", border: "none", color: "#EEF3F1" }} />
                    <Legend />
                    <Line type="monotone" dataKey="Spierpijn" stroke="#C7F23D" strokeWidth={2} />
                    <Line type="monotone" dataKey="Stress" stroke="#FF8A65" strokeWidth={2} />
                    <Line type="monotone" dataKey="Vermoeidheid" stroke="#4FC3F7" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            {wellnessChartData.length === 0 && <p className="text-sm text-subtext">Nog geen welzijnsdata.</p>}
          </section>

          {/* Prestaties per oefening (sprinttijden / krachtgewichten uit sessies) */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">Prestaties per oefening</h2>
            {exercisePerformance.length === 0 ? (
              <p className="text-sm text-subtext">Nog geen gelogde tijden of gewichten uit sessies.</p>
            ) : (
              <div className="space-y-4">
                {exercisePerformance.map((g) => {
                  const unit = g.kind === "sprint" ? "s" : "kg";
                  const chartData = g.entries.map((e) => ({
                    date: formatDateNL(e.date),
                    value: e.value,
                  }));
                  return (
                    <div key={g.label} className="rounded-xl bg-panel p-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="font-medium text-fg">
                          {g.label} <span className="text-xs text-subtext">({g.kind === "sprint" ? "sprint" : "kracht"})</span>
                        </p>
                        {g.flag && (
                          <span
                            className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${
                              g.flag.tone === "good" ? "bg-lime/10 text-lime" : "bg-amber-500/10 text-amber-300"
                            }`}
                          >
                            {g.flag.label}
                          </span>
                        )}
                      </div>

                      {chartData.length > 1 && (
                        <div className="mb-3 h-40">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff1a" />
                              <XAxis dataKey="date" stroke="#7E9296" fontSize={11} />
                              <YAxis stroke="#7E9296" fontSize={11} domain={["auto", "auto"]} />
                              <Tooltip contentStyle={{ background: "#0B1B24", border: "none", color: "#EEF3F1" }} />
                              <Line type="monotone" dataKey="value" stroke="#C7F23D" strokeWidth={2} dot />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      {g.kind === "sprint" && <p className="mb-2 text-xs text-subtext">Lager = sneller.</p>}

                      <div className="overflow-hidden rounded-lg border border-white/5">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="text-subtext">
                              <th className="px-3 py-1.5">Datum</th>
                              <th className="px-3 py-1.5">{g.kind === "sprint" ? "Herh." : "Set"}</th>
                              <th className="px-3 py-1.5">Waarde</th>
                              {g.kind === "strength" && <th className="px-3 py-1.5">Reps</th>}
                              <th className="px-3 py-1.5">RPE die dag</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...g.entries]
                              .sort((a, b) => new Date(b.date) - new Date(a.date))
                              .map((e, i) => (
                                <tr key={i} className="border-t border-white/5 text-fg">
                                  <td className="px-3 py-1.5">{formatDateNL(e.date)}</td>
                                  <td className="px-3 py-1.5">{e.setNumber}</td>
                                  <td className="px-3 py-1.5">
                                    {e.value}
                                    {unit}
                                  </td>
                                  {g.kind === "strength" && <td className="px-3 py-1.5">{e.repsCompleted ?? "—"}</td>}
                                  <td className="px-3 py-1.5 text-subtext">{e.rpe ?? "—"}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Wedstrijd PR's */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">Wedstrijd-PR&apos;s</h2>
            {wedstrijdPBs.length === 0 ? (
              <p className="text-sm text-subtext">Nog geen wedstrijdresultaten.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {wedstrijdPBs.map((r) => (
                  <Card
                    key={`${r.season}-${r.event}`}
                    label={`${SEASON_LABELS[r.season] || r.season} - ${r.event}`}
                    value={`${r.duration}s`}
                    sub={speedLabel(r)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Testresultaten */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">Testresultaten</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Card label="MSS" value={mss != null ? `${mss.toFixed(2)} m/s` : "—"} sub={mss != null ? `${msToKmh(mss).toFixed(1)} km/u` : "Geen vliegende sprint"} />
              <Card label="MAS" value={mas != null ? `${mas.toFixed(2)} m/s` : "—"} sub={mas != null ? `${msToKmh(mas).toFixed(1)} km/u` : "Geen Time Trial"} />
              <Card label="ASR" value={asr != null ? `${asr.toFixed(2)} m/s` : "—"} sub="MSS - MAS" />
            </div>

            <h3 className="text-sm font-medium text-subtext">Sprint-PB&apos;s</h3>
            {sprintPBs.length === 0 ? (
              <p className="text-sm text-subtext">Nog geen sprintresultaten.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {sprintPBs.map((r) => (
                  <Card
                    key={`${r.distance}-${r.start_type}`}
                    label={`${r.distance}m (${START_TYPE_LABELS[r.start_type] || r.start_type})`}
                    value={`${r.duration}s`}
                    sub={speedLabel(r)}
                  />
                ))}
              </div>
            )}

            <h3 className="text-sm font-medium text-subtext">Sprong-PB&apos;s</h3>
            <div className="grid grid-cols-3 gap-3">
              <Card label="Squat Jump" value={jumpPBs.sj ? `${jumpPBs.sj.height} cm` : "—"} />
              <Card label="Countermovement Jump" value={jumpPBs.cmj ? `${jumpPBs.cmj.height} cm` : "—"} />
              <Card
                label="Drop Jump"
                value={jumpPBs.dj ? `${jumpPBs.dj.height} cm` : "—"}
                sub={jumpPBs.dj?.box_height != null ? `vanaf box ${jumpPBs.dj.box_height} cm` : null}
              />
            </div>
          </section>

          {/* Alle metingen */}
          <section className="space-y-3">
            <h2 className="font-semibold text-fg">Alle metingen</h2>
            <div className="overflow-hidden rounded-xl bg-panel">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-subtext">
                    <th className="px-4 py-2">Datum</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {allMeasurements.map((row) => (
                    <tr key={row.id} className="border-t border-white/5 text-fg">
                      <td className="px-4 py-2">{formatDateNL(row.date)}</td>
                      <td className="px-4 py-2">{row.type}</td>
                      <td className="px-4 py-2 text-subtext">{row.detail}</td>
                    </tr>
                  ))}
                  {allMeasurements.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-sm text-subtext">
                        Nog geen metingen.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
