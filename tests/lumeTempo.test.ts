import { appendFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maosDe, rodarNaTela, type Cabeca, type Tela } from "../src/services/lume/provasCiclo";
import { gabarito } from "../src/services/lume/provasFalsas";
import { PROVAS } from "../src/services/lume/provasLista";
import { msDoCursor } from "../src/services/lume/regras";
import { abrirPagina } from "./apoio/paginaFalsa";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/**
 * Quanto do pedido é espera nossa, com um cérebro que leva sempre 2 s e as mãos no tempo medido de maos.exe
 * (25/12, tela 4K). O relógio é adiantado, então o número é sempre o mesmo. O que ele vê acontecendo
 * (o cursor andando, o texto saindo) não entra na conta: é para ser visto.
 */
const CEREBRO = 2000, VELOCIDADE = msDoCursor(45);
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function medir(nome: string) {
  const p = PROVAS.find((x) => x[0] === nome)!, tela = maosDe(abrirPagina(p[1]), async () => ({ jpg: "", mini: "", w: 1280, h: 720 })), gasto: Record<string, number> = {};
  let fila = Promise.resolve();
  // maos.exe atende uma ordem por vez.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const custo = (cmd: string, d: any): number => ({ foto: 195, janela: 70, area: 50, focado: 20, ponto: 5, endereco: 30, tecla: 20, assentar: 480, clicar: d.ms + 295, arrastar: d.ms + 600, escrever: String(d.texto).length * (d.ritmo ?? 0) } as Record<string, number>)[cmd] ?? 5;
  const lenta: Tela = { js: tela.js, pedir: <T>(cmd: string, d: Record<string, unknown> = {}) => {
    const r = fila.then(async () => { const ms = custo(cmd, d); gasto[cmd] = (gasto[cmd] ?? 0) + ms; await dormir(ms); return cmd === "assentar" ? ({} as T) : tela.pedir<T>(cmd, d); });
    fila = r.then(() => {}, () => {}); return r;
  } };
  const g = gabarito(p); let pensou = 0;
  const cabeca: Cabeca = { ...g, pensar: async (d, s, ler) => { pensou += CEREBRO; await dormir(CEREBRO); return g.pensar(d, s, ler); } };
  const t = Date.now(); let fim = 0, ok = false;
  void rodarNaTela(p, lenta, { cabeca, ms: VELOCIDADE }).then((r) => { fim = Date.now(); ok = r.ok; });
  while (!fim) await vi.advanceTimersByTimeAsync(20);
  const aVista = (gasto.clicar ?? 0) + (gasto.arrastar ?? 0) + (gasto.escrever ?? 0);
  return { ok, total: fim - t, pensou, nosso: fim - t - pensou - aVista, gasto };
}

describe("Lume: a espera que é nossa", () => {
  it.each([["aba", 1400], ["aba direto", 1150], ["enviar", 3700], ["formulário", 4400], ["ficha", 7000], ["várias partes", 3550], ["cinco coisas", 12300], ["três programas", 350], ["aba do jogo", 1400]])("%s: no máximo %i ms", async (nome, teto) => {
    const m = await medir(nome);
    // MEDIR=arquivo guarda a conta inteira, para comparar antes e depois de um corte.
    if (process.env.MEDIR) appendFileSync(process.env.MEDIR, `${nome.padEnd(16)} total ${m.total} cérebro ${m.pensou} nosso ${m.nosso} ${JSON.stringify(m.gasto)}\n`);
    expect(m.ok).toBe(true); expect(m.nosso).toBeLessThanOrEqual(teto);
  });
});
