// Kleurgradiënten voor de RPE/welzijn-keuzeknoppen. We interpoleren lineair in RGB
// tussen twee kleuren en kiezen automatisch lichte of donkere tekst op basis van de
// helderheid van het resultaat, zodat het altijd leesbaar blijft.

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function scaleColor(value, min, max, fromRgb, toRgb) {
  const t = max === min ? 0 : (value - min) / (max - min);
  const rgb = [0, 1, 2].map((i) => Math.round(lerp(fromRgb[i], toRgb[i], t)));
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return {
    css: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
    text: luminance > 0.55 ? "#0B1B24" : "#EEF3F1",
  };
}

// RPE: van donker (blend met het paneel) bij lage inspanning naar merk-lime bij maximale
// inspanning.
export const RPE_COLOR_RANGE = { from: [22, 45, 48], to: [199, 242, 61] };

// Welzijn: van groen (goed - laag) naar rood (slecht - hoog), zoals een stoplicht.
export const WELLNESS_COLOR_RANGE = { from: [86, 150, 68], to: [176, 58, 58] };
