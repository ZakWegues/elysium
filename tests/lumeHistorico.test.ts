import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "." }, shell: {} }));
import { pedidoDeArquivo } from "../src/services/lume/arquivos";
import { desfazerArquivo, fazerArquivo } from "../src/services/lume/fazerArquivo";
import { desfazerTarefa, guardarTarefa, podeDesfazer, voltaDa, type Escrito, type Registro, type Volta } from "../src/services/lume/historico";
import type { Fim } from "../src/services/lume/tipos";

const ok = (texto: string): Fim => ({ fim: "feito", texto });
const reg = (voltas: Volta[] = [], x: Partial<Registro> = {}): Registro => ({ id: "h1", em: 1, pedido: "abre o Paint", fim: "feito", texto: "Abri o Paint.", voltas, foto: "abc", ...x });

describe("o que tem volta", () => {
  const T: Escrito = { h: 7, processo: "notepad", campo: "Nota", antes: "leite", depois: "leite e pão" };
  it("janela, arquivo e texto têm; conta e espera não mudam nada; o resto fica dito", () => {
    expect(voltaDa("abre o Paint", ok("Abri o Paint."), {})).toEqual({ janela: { verbo: "abr", nome: "Paint" } });
    expect(voltaDa("escreve pão", ok("Escrevi."), { texto: T })).toEqual({ texto: T });
    expect(voltaDa("quanto é 2 vezes 3", ok("2 × 3 = 6."), {})).toBeNull(); expect(voltaDa("espera 5 segundos", ok("Esperei 5 segundos."), {})).toBeNull();
    expect(voltaDa("fecha o Discord", ok("Não achei Discord entre as janelas abertas."), {})).toBeNull(); expect(voltaDa("abre o Paint", { fim: "erro", texto: "Não consegui." }, {})).toBeNull();
    expect(voltaDa("manda um oi pra Ana", ok("Mandei."), {})).toEqual({ fica: "manda um oi pra Ana" });
  });
  it("texto que foi embora com o enviar, ou comprido demais para conferir, não promete volta", () => {
    expect(voltaDa("manda oi pra Ana", ok("Mandei."), { texto: { ...T, depois: T.antes } })).toHaveProperty("fica"); expect(voltaDa("escreve a redação", ok("Escrevi."), { texto: { ...T, depois: "a".repeat(80) } })).toHaveProperty("fica");
    expect(podeDesfazer(reg([{ fica: "x" }]))).toBe(false); expect(podeDesfazer(reg([{ fica: "x" }, { texto: T }]))).toBe(true); expect(podeDesfazer(reg([{ texto: T }], { desfeito: true }))).toBe(false);
  });
});

it("guarda as últimas 20, sem programa bloqueado e sem senha", () => {
  let l: Registro[] = []; for (let i = 0; i < 25; i++) l = guardarTarefa(l, reg([], { id: String(i) }), []);
  expect(l.map((r) => r.id)).toEqual(Array.from({ length: 20 }, (_x, i) => String(24 - i)));
  expect(guardarTarefa([], reg([], { pedido: "abre o Nubank" }), ["nubank"])).toEqual([]); expect(guardarTarefa([], reg([], { texto: "Abri o Proton Pass." }), ["proton pass"])).toEqual([]); expect(guardarTarefa([], reg([], { pedido: "abre o site da Neonatal" }), ["neon"])).toHaveLength(1);
  const s = guardarTarefa([], reg([{ fica: "abc123" }], { pedido: "entra no site com a senha abc123", texto: "Entrei com abc123." }), [])[0];
  expect(JSON.stringify(s)).not.toMatch(/abc/); expect(s.pedido).toBe("Pedido com senha");
});

describe("desfaz arquivo", () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "lume-volta-")); let n = 0, casa = ""; const lixo: string[] = [];
  const pastas = (q: string) => { const p = path.join(casa, q); fs.mkdirSync(p, { recursive: true }); return p; }, em = (...p: string[]) => path.join(casa, "desktop", ...p);
  const faz = async (t: string): Promise<Volta> => ({ arquivo: (await fazerArquivo(pedidoDeArquivo(t)!, pastas)).mexido! }), lixeira = async (c: string) => { lixo.push(path.basename(c)); fs.rmSync(c, { recursive: true }); };
  const o = { maos: { pedir: async () => ({}) } as never, ignorar: 1, lixeira, janelas: async () => ok("") };
  beforeEach(() => { casa = path.join(raiz, String(++n)); lixo.length = 0; for (const q of ["desktop", "documents"]) pastas(q); });
  afterAll(() => { fs.rmSync(raiz, { recursive: true, force: true }); });

  it("do fim para o começo: tira da pasta, volta o nome e a pasta vai para a Lixeira", async () => {
    fs.writeFileSync(em("prova.pdf"), "a");
    const v = [await faz("cria uma pasta chamada Escola"), await faz("renomeia o arquivo prova.pdf pra final"), await faz("move o arquivo final.pdf pra pasta escola")];
    expect(fs.existsSync(em("Escola", "final.pdf"))).toBe(true);
    const r = await desfazerTarefa(reg(v), o);
    expect(r.fim).toBe("feito"); expect(fs.readFileSync(em("prova.pdf"), "utf8")).toBe("a"); expect(fs.readdirSync(em())).toEqual(["prova.pdf"]); expect(lixo).toEqual(["Escola"]);
  });
  it("não mexe no que ele já usou nem passa por cima de outro", async () => {
    const v = await faz("cria uma pasta chamada Fotos"); fs.writeFileSync(em("Fotos", "a.txt"), "dele");
    expect(await desfazerTarefa(reg([v]), o)).toEqual({ fim: "erro", texto: "Não consegui desfazer. Deixei Fotos, que já tem coisa dentro." }); expect(lixo).toEqual([]);
    fs.writeFileSync(em("x.txt"), "1"); const w = await faz("renomeia o arquivo x.txt pra y"); fs.writeFileSync(em("x.txt"), "outro");
    expect((await desfazerTarefa(reg([w]), o)).texto).toContain("já existe outro x.txt"); expect(fs.readFileSync(em("x.txt"), "utf8")).toBe("outro"); expect(fs.readFileSync(em("y.txt"), "utf8")).toBe("1");
    expect(await desfazerArquivo({ para: em("sumiu") }, lixeira)).toMatchObject({ ok: false });
  });
  it("o que já existia não ganha volta", async () => { fs.mkdirSync(em("Velha")); expect((await fazerArquivo(pedidoDeArquivo("cria uma pasta chamada Velha")!, pastas)).mexido).toBeUndefined(); });
});

describe("desfaz texto e janela", () => {
  /** Um bloco de notas em que cada Ctrl+Z volta um pedaço. */
  function notas(passos: string[], mais: { aberta?: boolean; campo?: string } = {}) {
    let i = passos.length - 1; const cmds: string[] = [];
    const maos = { pedir: async (c: string, d?: Record<string, unknown>) => {
      cmds.push(d?.combo ? String(d.combo) : c); if (d?.combo === "ctrl+z") i = Math.max(0, i - 1); if (d?.combo === "ctrl+y") i = Math.min(passos.length - 1, i + 1);
      return c === "janelas" ? { janelas: mais.aberta === false ? [] : [{ h: 7, titulo: "Notas", processo: "notepad" }] } : c === "janela" ? { titulo: "Notas", processo: "notepad", elementos: [{ id: 1, tipo: "Edit", nome: "Nota", valor: mais.campo ?? passos[i], foco: true, x: 1, y: 1 }] } : {};
    } };
    return { maos: maos as never, cmds, valor: () => passos[i] };
  }
  const T: Escrito = { h: 7, processo: "notepad", campo: "Nota", antes: "leite", depois: "leite e pão" }, o = (n: ReturnType<typeof notas>, janelas = async (_p: string) => ok("")) => ({ maos: n.maos, ignorar: 1, lixeira: async () => {}, janelas });
  it("volta até o que havia antes, e para ali", async () => {
    const n = notas(["", "leite", "leite e", "leite e pão"]); expect(await desfazerTarefa(reg([{ texto: T }]), o(n))).toEqual({ fim: "feito", texto: "Desfiz. Tirei o que escrevi." }); expect(n.valor()).toBe("leite");
  });
  it("ele escreveu depois, ou a janela fechou: não aperta nada", async () => {
    for (const n of [notas(["leite", "leite e pão"], { campo: "leite e pão e ovo" }), notas(["leite", "leite e pão"], { aberta: false })]) { expect((await desfazerTarefa(reg([{ texto: T }]), o(n))).fim).toBe("erro"); expect(n.cmds).not.toContain("ctrl+z"); }
  });
  it("um Ctrl+Z que leva também o que era dele é devolvido", async () => {
    const n = notas(["", "leite e pão"]); expect((await desfazerTarefa(reg([{ texto: T }]), o(n))).fim).toBe("erro"); expect(n.valor()).toBe("leite e pão");
  });
  it("as janelas voltam ao contrário, e o que não tem volta é dito", async () => {
    const pediu: string[] = [], r = await desfazerTarefa(reg([{ janela: { verbo: "abr", nome: "Paint" } }, { janela: { verbo: "fech", nome: "Discord" } }, { fica: "manda oi pra Ana" }]), o(notas([""]), async (p) => { pediu.push(p); return ok("Abri o Discord e fechei o Paint."); }));
    expect(pediu).toEqual(["abre o Discord e fecha o Paint"]); expect(r).toEqual({ fim: "feito", texto: 'Desfiz. Abri o Discord e fechei o Paint. "manda oi pra Ana" não tem volta.' });
  });
});
