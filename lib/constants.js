export const COACH_PIN = "2901";
export const ATHLETE_PIN = "5678";

// Interne type-waarde blijft "mas" (Time Trial is alleen het label dat we tonen -
// het is de gemeten tijdrit waaruit MAS wordt berekend).
export const TEST_TYPES = {
  sprint: "Sprint",
  mas: "Time Trial",
  sj: "Squat Jump",
  cmj: "Countermovement Jump",
  dj: "Drop Jump",
};

export const RECORD_TYPE_LABELS = {
  wedstrijd: "Wedstrijd",
  ...TEST_TYPES,
};

export const RECORD_TYPES = Object.keys(RECORD_TYPE_LABELS);

export const JUMP_TYPES = ["sj", "cmj", "dj"];

export const WEDSTRIJD_EVENTS = {
  indoor: ["60m", "60mH", "200m", "400m"],
  outdoor: ["100m", "100mH", "110mH", "200m", "400m"],
};

export const SEASON_LABELS = {
  indoor: "Indoor",
  outdoor: "Outdoor",
};

export const START_TYPE_LABELS = {
  staand: "Staand",
  vliegend: "Vliegend",
};

export const SESSION_TYPE_LABELS = {
  training: "Training",
  wedstrijd: "Wedstrijd",
};

// Dagdeel-label bij een sessie (bv. voor 2x per dag trainen). Optioneel - een sessie
// hoeft geen dagdeel te hebben.
export const SESSION_PART_OF_DAY = ["Ochtend", "Middag", "Avond"];

// Trainingsfocus - alleen relevant bij type "training", niet bij "wedstrijd".
export const TRAINING_FOCUS_LABELS = {
  acceleratie: "Acceleratie",
  speed: "Speed",
  speed_endurance: "Speed Endurance",
  ext_tempos: "Ext. tempo's",
  aeroob: "Aeroob",
};
