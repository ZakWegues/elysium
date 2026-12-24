import { beforeEach, describe, expect, it, vi } from "vitest";
let limpo: string | null = null, ligado = true, chamadas = 0;
vi.mock("../src/main/config", async (o) => ({ ...(await o<object>()), getConfig: () => ({ ditadoLimpo: ligado }) }));
vi.mock("../src/services/stt", () => ({ transcreverLimpo: async () => { chamadas++; return limpo; } }));
vi.mock("../src/services/gostos", () => ({ nomesParaOuvir: () => [] }));
import { ditadoDoPedido, limparHesitacao, limpezaConfiavel, melhorarDitado } from "../src/services/ditado";
import { terminaComDitado } from "../src/services/escreverNoCursor";

const som = new Uint8Array(2000);
beforeEach(() => { limpo = null; ligado = true; chamadas = 0; });

describe("ditado limpo (21/12)", () => {
  it("reconhece só o ditado: sem programa citado e sem nada para compor", () => {
    expect(ditadoDoPedido("Ely, digita bom dia a todos")).toEqual({ texto: "bom dia a todos", literal: false });
    expect(ditadoDoPedido("escreve aqui: a mensagem chegou atrasada ontem")?.texto).toBe("a mensagem chegou atrasada ontem");
    expect(ditadoDoPedido("digita literal: é, tipo assim")).toEqual({ texto: "é, tipo assim", literal: true });
    expect(ditadoDoPedido("digita oi no chrome")).toBeNull();
    expect(ditadoDoPedido("digita uma mensagem pedindo desculpa pelo atraso")).toBeNull();
    expect(ditadoDoPedido("escreve um poema sobre o mar")).toBeNull();
  });
  it("a limpeza local tira hesitação e gagueira, sem mexer no resto", () => {
    expect(limparHesitacao("ééé, oi, hmm, eu eu vou amanhã")).toBe("Oi, eu vou amanhã");
    expect(limparHesitacao("é tipo muito muito bom, né")).toBe("É tipo muito muito bom, né");
  });
  it("usa o texto limpo pelo modelo e volta para a limpeza local se ele inventar ou falhar", async () => {
    const falado = "Digita, ééé, eu vou entregar o trabalho na quinta, não, na sexta-feira";
    limpo = "Eu vou entregar o trabalho na sexta-feira.";
    expect(await melhorarDitado(falado, som)).toBe("Digita Eu vou entregar o trabalho na sexta-feira.");
    limpo = "Digita: Entrego o trabalho na sexta.";
    expect(await melhorarDitado(falado, som)).toBe("Digita Entrego o trabalho na sexta.");
    limpo = "Ok.";
    expect(await melhorarDitado(falado, som)).toContain("na quinta, não, na sexta-feira");
    limpo = null;
    expect(await melhorarDitado(falado, som)).toContain("na quinta, não, na sexta-feira");
    expect(limpezaConfiavel("a".repeat(100), "b".repeat(400))).toBe(false);
  });
  it("não gasta cota à toa: frase curta, literal, desligado e o que não é ditado", async () => {
    expect(await melhorarDitado("digita bom dia", som)).toBe("Digita Bom dia");
    expect(await melhorarDitado("digita literal ééé vamos ver o que dá", som)).toBe("Digita ééé vamos ver o que dá");
    expect(await melhorarDitado("que horas são em Tóquio agora mesmo?", som)).toBe("que horas são em Tóquio agora mesmo?");
    ligado = false;
    expect(await melhorarDitado("digita ééé vamos ver o que dá", som)).toBe("Digita ééé vamos ver o que dá");
    expect(chamadas).toBe(0);
  });
  it("desfazer só apaga se o campo ainda termina com o ditado", () => {
    expect(terminaComDitado("Oi. Entrego na\nsexta. ", "Entrego na sexta.")).toBe(true);
    expect(terminaComDitado("Entrego na sexta. Beijo", "Entrego na sexta.")).toBe(false);
    expect(terminaComDitado("", "")).toBe(false);
  });
});
