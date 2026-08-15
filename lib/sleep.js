// Slaap-schuifbalk op de Welzijn-pagina: 5u of minder t/m 10u of meer, stappen van 0,5u.
// De uiteinden zijn open ("5-" / "10+") zodat een atleet die 4u of 11u sliep niet buiten
// de schaal valt - opgeslagen wordt gewoon het grensgetal (5 of 10).

export const SLEEP_MIN = 5;
export const SLEEP_MAX = 10;
export const SLEEP_STEP = 0.5;

export function sleepLabel(value) {
  if (value == null) return "—";
  if (value <= SLEEP_MIN) return "5-";
  if (value >= SLEEP_MAX) return "10+";
  return `${value}u`;
}
