import fs from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (p: string) => fs.readFileSync(`src/renderer/${p}`, "utf8").replace(/\r\n/g, "\n");
const NxPalco = new Function(`${ler("dashboard/js/gerado/palco.js")}; return NxPalco;`)() as { teclaDe(i: string): { xml: string } };

describe("23/12: Central de controle colorida e planeta no Chat", () => {
  const raio = NxPalco.teclaDe("zap").xml;
  it("cada painel do PC tem tecla, e cada tecla tem desenho próprio", () => {
    const pc = ler("dashboard/js/pc.js");
    const paineis = JSON.parse(pc.match(/ORDEM_PAINEIS_PC = (\[.*?\])/)![1]) as string[];
    const mapa = Object.fromEntries([...pc.match(/TECLA_DO_PAINEL = \{(.*?)\}/)![1].matchAll(/(\w+): "([\w-]+)"/g)].map((m) => [m[1], m[2]]));
    expect(Object.keys(mapa).sort()).toEqual([...paineis].sort());
    for (const i of Object.values(mapa)) if (i !== "zap") expect(NxPalco.teclaDe(i).xml, i).not.toBe(raio);
  });
  it("as teclas rápidas e os apps conhecidos também", () => {
    const central = ler("dashboard/js/central.js");
    const icones = [...central.matchAll(/icone: "([\w-]+)", nome:/g), ...central.matchAll(/\/i, "([\w-]+)"\]/g)].map((m) => m[1]);
    expect(icones.length).toBeGreaterThan(12);
    for (const i of icones) expect(NxPalco.teclaDe(i).xml, i).not.toBe(raio);
  });
  it("o planeta carrega antes de quem desenha com ele, nas duas janelas", () => {
    for (const [html, quem] of [["dashboard.html", "esfera.js"], ["flutuante.html", "flutuante.js"]]) {
      const t = ler(html), em = (s: string) => t.indexOf(`dashboard/js/${s}"`);
      expect(em("gerado/planeta.js")).toBeGreaterThan(0);
      expect(em("planeta-tela.js")).toBeGreaterThan(em("gerado/planeta.js"));
      expect(em(quem)).toBeGreaterThan(em("planeta-tela.js"));
    }
  });
});
