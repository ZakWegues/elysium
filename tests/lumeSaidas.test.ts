import { describe, expect, it } from "vitest";
import { Saidas } from "../src/services/lume/saidas";
import { naoAbraOutra } from "../src/services/lume/jogos/pedido";

describe("Lume: Parar sempre solta", () => {
  it("o que nunca responde não prende quem espera", async () => {
    const s = new Saidas<string>(), preso = s.com(() => new Promise<string>(() => {}));
    s.soltar("parei");
    await expect(preso).resolves.toBe("parei");
  });
  it("quem termina sozinho entrega a própria resposta, e a porta velha não vale para o próximo", async () => {
    const s = new Saidas<string>();
    await expect(s.com(async () => "feito")).resolves.toBe("feito");
    s.soltar("parei");
    await expect(s.com(async () => "outro")).resolves.toBe("outro");
  });
  it("vale para quem está dentro de outro", async () => {
    const s = new Saidas<string>(), fora = s.com(() => s.com(() => new Promise<string>(() => {})));
    s.soltar("parei");
    await expect(fora).resolves.toBe("parei");
  });
});

describe("Lume: não troca a partida dele por outra", () => {
  const agora = 10_000_000;
  it("tabuleiro de análise ou partida parada no meio: não começa outra", () => {
    expect(naoAbraOutra("xadrez", "Analysis Board - Chess.com - Google Chrome", false, null, agora)).toBe(true);
    expect(naoAbraOutra("xadrez", "Tabuleiro de Análise • lichess.org", false, null, agora)).toBe(true);
    expect(naoAbraOutra("xadrez", "Google Chrome", false, { jogo: "xadrez", em: agora - 60_000 }, agora)).toBe(true);
  });
  it("pediu uma nova, faz tempo, ou é outro jogo: pode começar", () => {
    expect(naoAbraOutra("xadrez", "Analysis Board", true, null, agora)).toBe(false);
    expect(naoAbraOutra("xadrez", "Google Chrome", false, null, agora)).toBe(false);
    expect(naoAbraOutra("xadrez", "Google Chrome", false, { jogo: "xadrez", em: agora - 3_600_000 }, agora)).toBe(false);
    expect(naoAbraOutra("xadrez", "Google Chrome", false, { jogo: "damas", em: agora }, agora)).toBe(false);
  });
});
