import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { soltarQuandoParada, tamanhoDaUltima } from "../src/main/janelaParada";

const MIN = 60_000;
class Falsa extends EventEmitter {
  morta = false; visivel = true;
  isDestroyed() { return this.morta; }
  isVisible() { return this.visivel; }
  isMaximized() { return true; }
  getNormalBounds() { return { x: 5, y: 5, width: 900, height: 600 }; }
  destroy() { this.morta = true; }
  hide() { this.visivel = false; this.emit("hide"); }
  show() { this.visivel = true; this.emit("show"); }
}
const passar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("o painel guardado na bandeja sai da memória depois de um tempo", () => {
  let w: Falsa, usando: boolean;
  beforeEach(() => { vi.useFakeTimers(); w = new Falsa(); usando = false; soltarQuandoParada(w as never, async () => usando, 30 * MIN); });
  afterEach(() => { vi.useRealTimers(); });

  it("à vista nunca some", async () => { await passar(300 * MIN); expect(w.morta).toBe(false); });
  it("guardada: some depois do prazo, e o tamanho fica para a próxima", async () => {
    w.hide();
    await passar(29 * MIN); expect(w.morta).toBe(false);
    await passar(2 * MIN); expect(w.morta).toBe(true);
    expect(tamanhoDaUltima()).toEqual({ area: { width: 900, height: 600 }, cheia: true });
  });
  it("voltou antes: começa de novo", async () => {
    w.hide(); await passar(20 * MIN); w.show(); await passar(60 * MIN); expect(w.morta).toBe(false);
    w.hide(); await passar(20 * MIN); expect(w.morta).toBe(false);
  });
  it("em uso (conversa ao vivo, música, texto por mandar): espera acabar", async () => {
    usando = true; w.hide(); await passar(45 * MIN); expect(w.morta).toBe(false);
    usando = false; await passar(31 * MIN); expect(w.morta).toBe(true);
  });
  it("abriu enquanto perguntava se estava em uso: fica", async () => {
    let responder: (v: boolean) => void = () => {};
    const o = new Falsa(); soltarQuandoParada(o as never, () => new Promise((ok) => { responder = ok; }), 30 * MIN);
    o.hide(); await passar(30 * MIN); o.show(); responder(false); await passar(1); expect(o.morta).toBe(false);
  });
});
