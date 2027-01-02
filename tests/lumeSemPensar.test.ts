import { describe, expect, it, vi } from "vitest";
import { abrirConversa, buscaDe, conversaPedida, escolherConversa, musicaPedida, tocarNoSpotify, type ComoFazer } from "../src/services/lume/diretoNoCelular";
import { dividir } from "../src/services/lume/partes";
import { Celular, el } from "./celularDeMentira";

vi.mock("electron", () => ({}));

const como = (r: string[] = []): ComoFazer & { guardados: Record<string, string>; perguntas: string[] } => {
  const g: Record<string, string> = {}, p: string[] = [];
  return { avisar: () => {}, dormir: async () => {}, contatos: {}, guardar: (q, s) => { g[q] = s; }, perguntar: async (t) => { p.push(t); return r.shift() ?? null; }, guardados: g, perguntas: p };
};
const de = (t: string) => { const { partes } = dividir(t, ["WhatsApp", "Spotify"]); return partes.map((p, i) => conversaPedida(p, partes.slice(0, i)) ? `c:${conversaPedida(p, partes.slice(0, i))}` : musicaPedida(p, partes.slice(0, i)) ? `m:${musicaPedida(p, partes.slice(0, i))}` : "-"); };

describe("o pedido que se faz sem pensar", () => {
  it("entende a conversa e a música no mesmo pedido, do jeito que ele fala", () => {
    for (const [t, l] of [
      ["abre o WhatsApp no contato do meu pai e depois coloca o Spotify em uma música, Lonely Day do System of a Down", ["c:meu pai", "m:Lonely Day do System of a Down"]],
      ["abre o whatsapp, entra na conversa do meu pai, depois abre o spotify e coloca Lonely Day", ["-", "c:meu pai", "-", "m:Lonely Day"]],
      ["abre o WhatsApp no contato do meu pai e depois abre o Spotify e toca Lonely Day do System of a Down", ["c:meu pai", "-", "m:Lonely Day do System of a Down"]],
      ["abre a conversa da Ana no WhatsApp e depois coloca a música Aerials no Spotify", ["c:Ana", "m:Aerials"]],
      ["abre o zap, procura meu pai, abre a conversa dele, aí abre o spotify e toca Chop Suey", ["-", "c:meu pai", "c:meu pai", "-", "m:Chop Suey"]],
      ["vai no WhatsApp, abre o contato do meu pai. Depois abre o Spotify, pesquisa Lonely Day e dá play", ["-", "c:meu pai", "-", "m:Lonely Day"]],
      ["abre o WhatsApp na conversa com a Maria Clara", ["c:Maria Clara"]], ["abre a conversa com o grupo da família no whats", ["c:família"]], ["abre o zap da Ana", ["c:Ana"]],
      ["abre o Spotify na música Aerials", ["m:Aerials"]], ["coloca no Spotify a música Lonely Day", ["m:Lonely Day"]], ["abre o Spotify e procura Lonely Day e coloca pra tocar", ["-", "-", "m:Lonely Day"]],
    ] as [string, string[]][]) expect(de(t), t).toEqual(l);
  });
  it("deixa para a IA o que não é só abrir a conversa ou tocar", () => {
    for (const t of ["abre o WhatsApp", "manda oi pra Ana no WhatsApp", "abre a conversa da Ana no Instagram", "abre o WhatsApp e vê a última mensagem", "toca no botão azul", "coloca no mudo", "abre o Spotify", "aumenta o volume", "coloca a data de hoje", "toca a próxima", "abre o YouTube e procura Lonely Day", "abre a conversa com a Ana", "abre o WhatsApp nas configurações", "liga pro meu pai no WhatsApp", "toca em enviar"]) expect(de(t).every((x) => x === "-"), `${t}: ${de(t)}`).toBe(true);
  });
  it("escolhe a pessoa certa, e pergunta quando há dúvida", () => {
    const l = (...n: string[]) => n.map((x, i) => el("ListItem", `${x} | ontem`, 100 + i * 100)), certa = (n: string[], q: string) => escolherConversa(l(...n), q).certa?.nome.split(" | ")[0];
    expect(certa(["Ana Trabalho", "Ana"], "Ana")).toBe("Ana");
    expect(certa(["Pai ❤️", "Pai da Ana"], "meu pai")).toBe("Pai ❤️");
    expect(certa(["Pai da Ana"], "meu pai")).toBeUndefined();
    expect(escolherConversa(l("Ana Clara", "Ana Trabalho"), "Ana")).toEqual({ nomes: ["Ana Clara", "Ana Trabalho"] });
    expect(certa(["Mariana"], "Ana")).toBeUndefined();
    expect(buscaDe("minha mãe")).toBe("mãe");
  });
});

describe("no celular", () => {
  it("abre a conversa pela busca, sem IA e sem tocar em nada que envia ou liga", async () => {
    const c = new Celular(["Pai", "Pai da Ana", "Ana"]), r = await abrirConversa(c, "meu pai", como());
    expect(r).toEqual({ fim: "feito", texto: "Abri a conversa com Pai no WhatsApp." });
    expect(c.tela).toBe("Pai"); expect(c.enviou).toBe(false); expect(c.ordens).not.toContain("foto");
  });
  it("com outra conversa aberta, volta e procura; com a certa aberta, não faz nada", async () => {
    const c = new Celular(["Pai"]); c.app = "WhatsApp"; c.tela = "Trabalho";
    expect((await abrirConversa(c, "meu pai", como()))?.fim).toBe("feito"); expect(c.tela).toBe("Pai");
    c.ordens = []; expect((await abrirConversa(c, "meu pai", como()))?.fim).toBe("feito"); expect(c.ordens).toEqual(["janela"]);
  });
  it("não achou: pergunta uma vez como está salvo, e na próxima já sabe", async () => {
    const o = como(["tá salvo como Coroa"]), c = new Celular(["Coroa", "Ana"]);
    expect((await abrirConversa(c, "meu pai", o))?.texto).toBe("Abri a conversa com Coroa no WhatsApp.");
    expect(o.perguntas).toHaveLength(1); expect(o.guardados).toEqual({ "meu pai": "Coroa" });
    const o2 = { ...como(), contatos: o.guardados }; expect((await abrirConversa(new Celular(["Coroa"]), "meu pai", o2))?.fim).toBe("feito"); expect(o2.perguntas).toEqual([]);
  });
  it("dois parecidos: pergunta qual; app bloqueado: diz o que fazer", async () => {
    const o = como(["Ana Trabalho"]), c = new Celular(["Ana Clara", "Ana Trabalho"]);
    expect((await abrirConversa(c, "Ana", o))?.texto).toContain("Ana Trabalho"); expect(o.perguntas[0]).toContain("Ana Clara, Ana Trabalho");
    expect((await abrirConversa(new Celular([], true), "Ana", como()))?.texto).toContain("bloqueados");
  });
  it("toca na hora com o Spotify acordado; dormindo, abre a faixa e insiste; não achou, diz", async () => {
    const o = como(), achar = async () => ({ uri: "spotify:track:abc", nome: "Aerials, de System of a Down" });
    const c = new Celular([]); expect((await tocarNoSpotify(c, "Aerials", { ligado: true, achar, tocar: async () => true }, o))?.texto).toBe("Tocando Aerials, de System of a Down, no Spotify do celular."); expect(c.ordens).toEqual([]);
    let n = 0; const d = new Celular([]); expect((await tocarNoSpotify(d, "Aerials", { ligado: true, achar, tocar: async () => ++n > 2 }, o))?.fim).toBe("feito"); expect(d.app).toBe("Spotify");
    const e = new Celular([]); expect((await tocarNoSpotify(e, "Aerials", { ligado: true, achar, tocar: async () => false }, o))?.texto).toContain("Tocando"); expect(e.tocando).toBe("x");
    expect((await tocarNoSpotify(new Celular([]), "zzz", { ligado: true, achar: async () => null, tocar: async () => true }, o))?.fim).toBe("erro");
  });
});
