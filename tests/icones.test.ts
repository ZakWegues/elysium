import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const R = path.join(__dirname, "../src/renderer");
const ler = (a: string) => fs.readFileSync(path.join(R, a), "utf8");
const sprite = ler("dashboard/js/gerado/icones.js");
const tem = new Set([...sprite.matchAll(/<symbol id="i-([a-z0-9-]+)"/g)].map((m) => m[1]!));

describe("família de ícones (24/12)", () => {
  it("todo ícone pedido na tela existe no sprite", () => {
    const js = fs.readdirSync(path.join(R, "dashboard/js")).filter((f) => f.endsWith(".js")).map((f) => ler(`dashboard/js/${f}`)).join("\n") + ler("dashboard.html");
    const pedidos = [...js.matchAll(/#i-([a-z0-9-]+)"|\bico\("([a-z0-9-]+)"|\bicone: "([a-z0-9-]+)"/g)].map((m) => (m[1] ?? m[2] ?? m[3])!);
    expect(pedidos.length).toBeGreaterThan(80);
    expect([...new Set(pedidos)].filter((n) => !tem.has(n))).toEqual([]);
  });
  it("o sprite entra antes de quem usa, e cada símbolo de cor traz as duas peles", () => {
    const html = ler("dashboard.html");
    expect(html.indexOf("gerado/icones.js")).toBeGreaterThan(html.indexOf('id="ico-sprite"'));
    expect(html.indexOf("gerado/icones.js")).toBeLessThan(html.indexOf("js/nucleo.js"));
    expect(/<symbol id="i-home".*?<\/symbol>/.exec(sprite)![0]).toMatch(/var\(--ib,inline\).*var\(--ix,none\)/);
    expect(/<symbol id="i-x".*?<\/symbol>/.exec(sprite)![0]).not.toContain("--ix");
  });
  it("dentro de uma área, ícone e quadradinho usam a cor dela", () => {
    const areas = ler("dashboard/css/gerado/areas.css"), nomes = [...areas.matchAll(/--area-([a-z]+):/g)].map((m) => m[1]!);
    expect(new Set(nomes).size).toBeGreaterThan(7);
    for (const n of new Set(nomes)) expect(areas).toMatch(new RegExp(`\\[style\\*="--area-${n}\\)"\\] \\{ --ig: url\\(#ig-`));
    expect(areas).toMatch(/--cheia-azul: linear-gradient/);
    expect(sprite).toContain("fill:var(--ig,url(#ig-");
  });
});
