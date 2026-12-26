import { beforeEach, describe, expect, it, vi } from "vitest";

/** A conversa inteira com o modelo dublado: "abri o Spotify" escrito sem ferramenta não chega nele. */
const v = vi.hoisted(() => ({ resposta: "" }));
vi.mock("../src/services/llm", () => ({
  callChat: vi.fn(async (o: { onToken?: (t: string) => void }) => { for (const p of v.resposta.match(/.{1,5}/gs) ?? []) o.onToken?.(p); return v.resposta; }),
  ollamaDisponivel: async () => true,
}));
vi.mock("../src/services/cadeia", async (original) => ({ ...(await original<object>()), elosLivres: () => [] }));

const { composeChatReply } = await import("../src/services/brain");
const { comContexto, marcarFeito } = await import("../src/services/contextoComando");

beforeEach(() => { v.resposta = ""; });

const falar = async (pedido: string, resposta: string) => {
  v.resposta = resposta;
  const viu: string[] = [];
  const r = await composeChatReply(pedido, (t) => viu.push(t), "texto");
  return { r, viu: viu.join("") };
};

describe("a conversa não diz que fez", () => {
  it("sem ferramenta: a frase sai, na tela e na resposta final", async () => {
    const { r, viu } = await falar("abre o spotify aí", "Boa! Pronto, abri o Spotify pra você.");
    expect(viu).not.toContain("abri o");
    expect(r).toMatch(/^Boa! Mas isso eu não cheguei a fazer/);
    expect(viu).toBe(r);
  }, 20_000);

  it("com a ação feita no mesmo pedido, a resposta fica", async () => {
    const r = await comContexto("texto", async () => { marcarFeito(); return (await falar("abre o spotify e me diz oi", "Abri o Spotify. Oi!")).r; });
    expect(r).toBe("Abri o Spotify. Oi!");
  });

  it("papo normal passa inteiro", async () => {
    const t = "Poxa, que dia. Já passei por uma assim, digo, já vi muita gente passar.";
    expect(await falar("fui mal na prova", t)).toEqual({ r: t, viu: t });
  });
});
