/**
 * 20/12 — o mapa do corpo (frente e costas) com os músculos do exercício acesos: os primários cheios,
 * os secundários pela metade, na cor do tema (`currentColor`). Desenhado aqui, sem imagem de fora;
 * acompanha a imagem do exercício (ou fica no lugar dela, quando não há). Puro.
 */

export type Musculo =
  | "peito" | "ombros" | "biceps" | "triceps" | "antebraco" | "abdomen" | "costas" | "trapezio" | "lombar"
  | "gluteos" | "quadriceps" | "posteriores" | "adutores" | "panturrilhas";

export const NOME_DO_MUSCULO: Record<Musculo, string> = {
  peito: "peito", ombros: "ombros", biceps: "bíceps", triceps: "tríceps", antebraco: "antebraço", abdomen: "abdômen",
  costas: "costas (dorsais)", trapezio: "trapézio", lombar: "lombar", gluteos: "glúteos", quadriceps: "quadríceps",
  posteriores: "posteriores da coxa", adutores: "adutores", panturrilhas: "panturrilhas",
};

// ── o mapa dos músculos ─────────────────────────────────────────────────────

type Forma = { m: Musculo | null; d: string };
const el = (cx: number, cy: number, rx: number, ry: number, rot = 0) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ""}`;
/** Uma forma dos dois lados do corpo (x espelhado em torno de `meio`). */
const par = (m: Musculo | null, meio: number, dx: number, cy: number, rx: number, ry: number, rot = 0): Forma[] => [
  { m, d: el(meio - dx, cy, rx, ry, -rot) }, { m, d: el(meio + dx, cy, rx, ry, rot) },
];

function formasDaFrente(c: number): Forma[] {
  return [
    { m: null, d: `<circle cx="${c}" cy="11" r="8"` },
    { m: null, d: `<rect x="${c - 4}" y="18" width="8" height="6" rx="2"` },
    ...par("ombros", c, 17, 30, 6, 6.5),
    ...par("peito", c, 7.5, 34, 8, 6),
    { m: "abdomen", d: `<rect x="${c - 8}" y="41" width="16" height="25" rx="5"` },
    ...par("biceps", c, 21, 44, 4.2, 9, 8),
    ...par("antebraco", c, 25, 63, 3.6, 9, 10),
    ...par(null, c, 27.5, 76, 3, 4),
    { m: null, d: `<rect x="${c - 11}" y="66" width="22" height="9" rx="4"` },
    ...par("quadriceps", c, 7.5, 89, 6.2, 15, -4),
    ...par("adutores", c, 2.6, 85, 2.4, 9),
    ...par(null, c, 7.5, 108, 4, 3.5),
    ...par("panturrilhas", c, 7.8, 122, 3.6, 11),
    ...par(null, c, 8.5, 136, 4, 2.5),
  ];
}

function formasDasCostas(c: number): Forma[] {
  return [
    { m: null, d: `<circle cx="${c}" cy="11" r="8"` },
    { m: "trapezio", d: `<polygon points="${c},19 ${c + 12},27 ${c},46 ${c - 12},27"` },
    ...par("ombros", c, 17, 30, 6, 6.5),
    ...par("costas", c, 8.5, 42, 6.5, 11, -8),
    { m: "lombar", d: `<rect x="${c - 6}" y="53" width="12" height="12" rx="4"` },
    ...par("triceps", c, 21, 44, 4.2, 9, 8),
    ...par("antebraco", c, 25, 63, 3.6, 9, 10),
    ...par(null, c, 27.5, 76, 3, 4),
    ...par("gluteos", c, 6, 72, 6.5, 6.5),
    ...par("posteriores", c, 7.5, 93, 6, 13, -4),
    ...par(null, c, 7.5, 108, 4, 3.5),
    ...par("panturrilhas", c, 7.8, 120, 4.4, 10),
    ...par(null, c, 8.5, 136, 4, 2.5),
  ];
}

/** O corpo de frente e de costas, com os primários acesos e os secundários pela metade. Pura. */
export function mapaDosMusculos(primarios: readonly Musculo[], secundarios: readonly Musculo[]): string {
  const cor = (m: Musculo | null) => (m && primarios.includes(m) ? `fill="currentColor"` : m && secundarios.includes(m) ? `fill="currentColor" fill-opacity=".45"` : `fill="currentColor" fill-opacity=".16"`);
  const desenhar = (fs: Forma[]) => fs.map((f) => `${f.d} ${cor(f.m)}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 145" width="150" height="145">${desenhar(formasDaFrente(37))}${desenhar(formasDasCostas(113))}</svg>`;
}
