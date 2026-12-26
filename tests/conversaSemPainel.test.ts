import { beforeEach, describe, expect, it, vi } from "vitest";

/** 25/12: quem grava a conversa do Chat é a página; com o painel solto da memória, o que ela dizia se perdia. */
describe("conversa com o painel fora da memória", () => {
  let c: typeof import("../src/main/conversaSemPainel");
  let loja: typeof import("../src/services/chatSessionsStore");
  const falas = () => loja.listSessions().map((s) => s.messages.map((m) => `${m.from}:${m.text}`));
  beforeEach(async () => {
    vi.resetModules();
    c = await import("../src/main/conversaSemPainel");
    loja = await import("../src/services/chatSessionsStore");
  });

  it("antes da primeira abertura: grava em ordem, numa conversa só, e o painel recebe tudo", () => {
    expect(c.guardarSemPainel("voice:transcript", "que horas são")).toBe(true);
    expect(c.guardarSemPainel("voice:reply", "São 10:00.")).toBe(true);
    expect(falas()).toEqual([["me:que horas são", "reply:São 10:00."]]);
    const r = c.painelPronto();
    expect(r.sessao?.messages.map((m) => m.text)).toEqual(["que horas são", "São 10:00."]);
  });

  it("com o painel pronto não guarda nada: quem grava é a página, sem repetir", () => {
    c.painelPronto();
    expect(c.guardarSemPainel("voice:transcript", "oi")).toBe(false);
    expect(falas()).toEqual([]);
  });

  it("solto no meio de uma conversa: continua nela, e ela volta aberta", () => {
    c.painelPronto();
    const s = loja.upsertMessages(null, [{ id: "1", from: "me", text: "oi", ts: 1 }, { id: "2", from: "reply", text: "olá", ts: 2 }])!;
    c.conversaAberta(s.id);
    c.painelSumiu();
    c.guardarSemPainel("chat:reply", "Terminei a pesquisa.");
    c.guardarSemPainel("voice:error", "Sem microfone.");
    expect(falas()).toEqual([["me:oi", "reply:olá", "reply:Terminei a pesquisa.", "error:Sem microfone."]]);
    expect(c.painelPronto().sessao?.id).toBe(s.id);
  });

  it("solto sem nada novo: a conversa que estava aberta volta; conversa nova volta vazia", () => {
    const s = loja.upsertMessages(null, [{ id: "1", from: "me", text: "oi", ts: 1 }])!;
    c.conversaAberta(s.id);
    expect(c.painelPronto().sessao?.id).toBe(s.id);
    c.conversaAberta(null);
    c.painelSumiu();
    expect(c.painelPronto().sessao).toBeNull();
  });

  it("a conversa aberta foi apagada pelo celular: não ressuscita, começa outra", () => {
    const s = loja.upsertMessages(null, [{ id: "1", from: "me", text: "segredo", ts: 1 }])!;
    c.conversaAberta(s.id);
    loja.deleteSession(s.id);
    c.guardarSemPainel("voice:transcript", "oi");
    expect(falas()).toEqual([["me:oi"]]);
    expect(loja.listDeletedIds()).toContain(s.id);
  });

  it("os botões da última fala voltam uma vez só; o Desfazer, que vale 30 s, não", () => {
    c.guardarSemPainel("chat:reply", "Primeira");
    c.guardarSemPainel("chat:extras", { sugestoes: ["velha"] });
    c.guardarSemPainel("chat:reply", "Tem prova amanhã.");
    c.guardarSemPainel("chat:extras", { iniciativa: { id: "i1" } });
    c.guardarSemPainel("chat:extras", { desfazer: "apagar" });
    expect(c.painelPronto().extras).toEqual([{ iniciativa: { id: "i1" } }]);
    c.painelSumiu();
    expect(c.painelPronto().extras).toEqual([]);
  });

  it("tela pedida por voz: fica na mensagem dela", () => {
    c.guardarSemPainel("chat:reply", "Montando a tela…");
    c.guardarSemPainel("chat:tela", { id: "t1", estado: "gerando" });
    c.guardarSemPainel("chat:reply", "Outra coisa");
    c.guardarSemPainel("chat:tela", { id: "t1", parcial: "ro" });
    c.guardarSemPainel("chat:tela", { id: "t1", programa: "root = 1", texto: "Pronto, aqui está a tela." });
    const [a, b] = loja.listSessions()[0].messages;
    expect(a).toMatchObject({ text: "Pronto, aqui está a tela.", tela: { programa: "root = 1" } });
    expect(b).toMatchObject({ text: "Outra coisa" });
    expect(c.painelPronto().telas).toEqual([]);
  });

  it("painel aberto com a tela ainda sendo montada: ele recebe em que mensagem ela entra", () => {
    c.guardarSemPainel("chat:reply", "Montando a tela…");
    c.guardarSemPainel("chat:tela", { id: "t1", estado: "gerando" });
    const r = c.painelPronto();
    expect(r.telas).toEqual([{ id: "t1", msg: r.sessao!.messages[0].id }]);
    expect(c.guardarSemPainel("chat:tela", { id: "t1", programa: "root = 1" })).toBe(false);
  });

  it("o resto (estado, telemetria) segue o caminho de sempre", () => {
    expect(c.guardarSemPainel("dash:telemetry", {})).toBe(false);
    expect(c.guardarSemPainel("voice:state", "idle")).toBe(false);
  });
});
