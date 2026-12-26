import { describe, expect, it } from "vitest";
import { confereAqui, paraDeVigiar, pedeVigia, perguntaDaVigia, provou, valePerguntar, vigiar } from "../src/services/lume/vigiar";

describe("Lume: vigiar a tela", () => {
  it.each([
    ["me avisa quando o download terminar", { condicao: "o download terminar" }],
    ["Lume, me chama quando achar partida!", { condicao: "achar partida" }],
    ["avisa no celular assim que a instalação acabar", { condicao: "a instalação acabar" }],
    ["fica de olho na renderização e me avisa quando chegar em 100%", { condicao: "renderização: chegar em 100%" }],
    ["fica olhando a fila e me avisa", { condicao: "fila" }],
    ["quando o vídeo acabar me avisa", { condicao: "o vídeo acabar" }],
    ["quando aparecer o botão Pular, clica nele", { condicao: "aparecer o botão Pular", depois: "clica nele" }],
  ])("entende %s", (t, r) => expect(pedeVigia(t)).toEqual(r));
  it.each(["me avisa às 8 horas", "me avisa quando for 18:30", "me avisa quando chover", "me avisa quando o jogo entrar em promoção", "abre o YouTube", "quando foi a segunda guerra, me explica", "se der erro, tenta de novo", "me fala que horas são"])("não é vigia: %s", (t) => expect(pedeVigia(t)).toBeNull());
  it("para de vigiar", () => { expect(paraDeVigiar("para de vigiar")).toBe(true); expect(paraDeVigiar("não precisa mais avisar")).toBe(true); expect(paraDeVigiar("para a música")).toBe(false); });
  it("aparecer e sumir são vistos sem IA, e o que já estava na tela não conta", () => {
    expect(confereAqui("aparecer o botão Pular", "vídeo", "vídeo PULAR anúncio")).toBe(true);
    expect(confereAqui('aparecer "Aceitar"', "fila", "fila 2:10")).toBe(false);
    expect(confereAqui("a mensagem Conectando sumir", "Conectando...", "Lobby")).toBe(true);
    expect(confereAqui("o botão Baixar aparecer", "Baixar", "Baixar")).toBeNull();
    expect(confereAqui("o download terminar", "a", "b")).toBeNull();
  });
  it("relógio andando não gasta IA; cara de fim pergunta logo", () => {
    expect(valePerguntar("Baixando 10% 12:00", "Baixando 45% 12:03", 60_000)).toBe(false);
    expect(valePerguntar("Baixando 10%", "Baixando 100%", 6_000)).toBe(true);
    expect(valePerguntar("Baixando", "Outra tela", 5_000)).toBe(false); expect(valePerguntar("Baixando", "Outra tela", 25_000)).toBe(true);
  });
  it("sem o trecho na tela, a IA não convence", () => {
    expect(provou({ aconteceu: true, prova: "Concluído" }, "10%", "Download concluído")).toBe("Concluído");
    expect(provou({ aconteceu: true, prova: "terminou tudo" }, "10%", "Baixando 20%")).toBe("");
    expect(provou({ aconteceu: true, prova: "Baixando" }, "Baixando", "Baixando 20%")).toBe("");
    expect(provou({ aconteceu: "sim", prova: "x1" }, "", "x1")).toBe("");
  });
  it("a IA caiu bem na hora: pergunta de novo, mesmo com a tela parada", async () => {
    let t = 0, i = 0, perguntas = 0;
    const r = await vigiar({ vigia: { condicao: "o download terminar" }, sinal: new AbortController().signal, olhar: async () => (i++ ? "Download concluído" : "Baixando 10%"), perguntar: async () => { if (++perguntas === 1) throw new Error("sem rede"); return { aconteceu: true, prova: "Download concluído" }; }, dormir: async (ms) => { t += ms; }, agora: () => t });
    expect(r.fim).toBe("aconteceu"); expect(perguntas).toBe(2);
  });
  it("roda até acontecer, pula quando não dá para olhar e para quando mandam", async () => {
    const telas = ["Baixando 10%", null, "Baixando 40%", "Baixando 80%", "Download concluído"]; let t = 0, i = 0, perguntas = 0; const c = new AbortController();
    const o = { vigia: { condicao: "o download terminar" }, sinal: c.signal, olhar: async () => telas[Math.min(i++, telas.length - 1)], perguntar: async () => { perguntas++; return { aconteceu: true, prova: "Download concluído" }; }, dormir: async (ms: number) => { t += ms; }, agora: () => t };
    expect(await vigiar(o)).toEqual({ fim: "aconteceu", prova: "Download concluído" }); expect(perguntas).toBe(1);
    expect((await vigiar({ ...o, olhar: async () => "igual" })).fim).toBe("cansou");
    c.abort(); expect((await vigiar(o)).fim).toBe("parou");
  });
});

describe("vigia com a IA da nuvem", () => {
  it("a pergunta diz o formato da resposta: a nuvem não recebe o esquema", () => {
    expect(perguntaDaVigia("o download terminar", "a", "b")).toMatch(/JSON.*\{"aconteceu":.*"prova":/);
  });
  it("a prova vale com outra pontuação e com a linha quebrada", () => {
    const agora = "Baixador\nDownload\nconcluído\npacote-exemplo.zip está na pasta\nDownloads";
    expect(provou({ aconteceu: true, prova: "\"Download concluído.\"" }, "Baixando pacote-exemplo.zip", agora)).not.toBe("");
    expect(provou({ aconteceu: true, prova: "Download cancelado" }, "", agora)).toBe("");
    expect(provou({ aconteceu: true, prova: "..." }, "", agora)).toBe("");
  });
});
