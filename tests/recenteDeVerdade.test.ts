import { beforeEach, describe, expect, it, vi } from "vitest";

/** Assunto recente: a pesquisa vem antes do cérebro, e a resposta diz de quando é a informação. */
const v = vi.hoisted(() => ({ resposta: "", prompts: [] as string[], material: null as string | null, hermes: 0 }));
vi.mock("../src/services/llm", async (original) => ({
  ...(await original<object>()),
  callChat: vi.fn(async (o: { messages: { content: string }[]; onToken?: (t: string) => void }) => { v.prompts.push(o.messages.map((m) => m.content).join("\n")); o.onToken?.(v.resposta); return v.resposta; }),
}));
vi.mock("../src/services/pesquisa", async (original) => ({
  ...(await original<object>()),
  consultaDaConversa: async () => "consulta",
  materialParaConversa: async () => (v.material ? { texto: v.material, fontes: [{ titulo: "Site", url: "https://site.com/a" }] } : null),
}));
vi.mock("../src/services/webSearch", async (original) => ({ ...(await original<object>()), searchWeb: async () => { throw new Error("fora"); } }));
vi.mock("../src/services/hermes/cerebro", async (original) => ({ ...(await original<object>()), agirViaHermes: async () => { v.hermes++; return { reply: "Do Hermes." }; } }));
vi.mock("../src/main/config", async (original) => {
  const o = await original<{ getConfig: () => object }>();
  return { ...o, getConfig: () => ({ ...o.getConfig(), cerebro: "hermes" }), getApiKey: () => "x" };
});

const { deQuandoFalta, recenteDoMundo } = await import("../src/services/atualidade");
const { viaRapida } = await import("../src/services/cerebroHibrido");
const { executarComando } = await import("../src/services/command");
const { contextoDoTurno } = await import("../src/services/hermes/persona");

const MATERIAL = "[1] Foguete novo (site.com, 03/12/2026)\nVoou.\n\n[2] Outro (b.com, 20/11/2026)\nTexto.";
const agora = new Date(2026, 11, 26, 9);
beforeEach(() => { v.resposta = ""; v.prompts = []; v.material = null; v.hermes = 0; });

describe("recente do mundo ou das coisas dele", () => {
  it("o mundo pesquisa; o que é dele não vai para a web", () => {
    for (const t of ["qual o último foguete lançado?", "quem ganhou o jogo ontem", "quanto custa uma placa de vídeo boa", "o GTA 6 saiu?", "você viu as notícias de hoje? o que aconteceu"]) expect(recenteDoMundo(t), t).toBe(true);
    for (const t of ["qual foi o último lembrete?", "o que eu fiz esta semana", "minhas tarefas deste mês", "qual a última mensagem do WhatsApp", "me conta uma piada", "o que você disse ontem"]) expect(recenteDoMundo(t), t).toBe(false);
  });
  it("a via rápida, que responde de memória, não pega assunto recente", () => {
    expect(viaRapida("o que é fotossíntese")).toBe(true);
    expect(viaRapida("o que é o Claude Opus")).toBe(false);
  });
});

describe("de quando é", () => {
  it("falta a data: entra a da fonte mais nova; já disse: fica como está", () => {
    expect(deQuandoFalta("O foguete voou bem.", MATERIAL, agora)).toBe(" A fonte mais nova que achei é de 3 de dezembro.");
    expect(deQuandoFalta("O foguete voou bem.", "sem datas", agora)).toBe(" Pesquisei isso agora, em 26 de dezembro.");
    for (const t of ["Voou em 3 de dezembro.", "Voou ontem.", "Isso saiu esta semana.", "Foi há dois dias.", "Voou dia 03/12."]) expect(deQuandoFalta(t, MATERIAL, agora), t).toBe("");
    expect(deQuandoFalta("Hoje em dia voa bem.", MATERIAL, agora)).not.toBe("");
  });
});

describe("o pedido inteiro", () => {
  it("pesquisa antes do Hermes e a data sai na tela e na resposta", async () => {
    v.material = MATERIAL; v.resposta = "O foguete novo voou e pousou direitinho.";
    const viu: string[] = [];
    const r = await executarComando("qual foi o último foguete lançado?", { canal: "texto", onToken: (t: string) => viu.push(t) } as never);
    expect(v.hermes).toBe(0);
    expect(v.prompts.at(-1)).toContain("[PESQUISA DE AGORA NA WEB");
    expect(v.prompts.at(-1)).toContain("Diga de quando é a informação");
    expect(r.reply).toMatch(/direitinho\. A fonte mais nova que achei é de 3 de dezembro/);
    expect(viu.join("")).toBe(r.reply);
  }, 30_000);

  it("a pesquisa do app falhou: segue para o Hermes, avisado de que tem de pesquisar", async () => {
    expect((await executarComando("quais as últimas notícias de foguete?", { canal: "texto" } as never)).reply).toBe("Do Hermes.");
    expect(v.hermes).toBe(1);
    const base = { nome: "", tratamento: "", estilo: "equilibrado" } as never;
    expect(contextoDoTurno("quais as últimas notícias?", "texto", base, false)).toContain("pesquise antes de responder");
    expect(contextoDoTurno("me conta uma piada", "texto", base, false)).not.toContain("pesquise antes de responder");
  }, 30_000);
});
