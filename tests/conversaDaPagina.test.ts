import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** A página: conversas.js de verdade, com o mínimo de tela de mentira. */
describe("a página do Chat", () => {
  const nada = (): unknown => new Proxy(function () {}, { get: (_t, k) => (k === "children" ? [] : k === Symbol.toPrimitive ? () => "" : nada()), apply: () => nada(), set: () => true });
  function pagina() {
    const salvas: [string, string[]][] = [], abertas: (string | null)[] = [];
    let limpou = 0;
    const nx = {
      chatSessionsSave: async (id: string, m: { text: string }[]) => { salvas.push([id, m.map((x) => x.text)]); await new Promise((r) => setTimeout(r, 5)); return { id }; },
      chatSessionsAberta: (id: string | null) => abertas.push(id), chatSessionsList: async () => [], chatClear: () => { limpou++; },
    };
    const js = readFileSync("src/renderer/dashboard/js/conversas.js", "utf8");
    const p = new Function("window", "document", "timeline", "chatMode", "addBubble", "scrollToBottom", "renderMarkdown", "convPop", "ico",
      `${js}; return { recordMessage, startNewConversation, desenharConversa, id: () => chatSessionId, mensagens: () => chatMessages };`)(
      { nx }, { getElementById: nada, createElement: nada, querySelector: nada }, { replaceChildren() {}, lastElementChild: { dataset: {} } }, "ai", () => {}, () => {}, (t: string) => t, undefined, () => "",
    ) as { recordMessage(f: string, t: string): void; startNewConversation(): void; desenharConversa(s: unknown): void; id(): string | null; mensagens(): unknown[] };
    return { p, salvas, abertas, limpou: () => limpou };
  }

  it("pergunta e resposta coladas ficam na mesma conversa", async () => {
    const { p, salvas } = pagina();
    p.recordMessage("me", "que horas são"); p.recordMessage("reply", "São 10:00.");
    await new Promise((r) => setTimeout(r, 20));
    expect(salvas.map((s) => s[1])).toEqual([["que horas são"], ["que horas são", "São 10:00."]]);
    expect(salvas[0][0]).toBeTruthy();
    expect(salvas[1][0]).toBe(salvas[0][0]);
  });

  it("conversa nova enquanto a outra grava: a próxima fala não vai por cima da antiga", async () => {
    const { p, salvas, abertas } = pagina();
    p.recordMessage("me", "antiga"); p.startNewConversation();
    await new Promise((r) => setTimeout(r, 20));
    p.recordMessage("me", "nova");
    expect(salvas[1][0]).not.toBe(salvas[0][0]);
    expect(abertas).toContain(null);
  });

  it("retomar a conversa não limpa o que a Ely lembra", () => {
    const { p, limpou } = pagina();
    p.desenharConversa({ id: "s1", messages: [{ id: "1", from: "me", text: "oi" }] });
    expect(p.id()).toBe("s1");
    expect(p.mensagens()).toHaveLength(1);
    expect(limpou()).toBe(0);
  });
});
