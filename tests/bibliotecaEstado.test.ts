import { describe, expect, it, vi } from "vitest";
import { abrirMeuJogo, confirmarAchado, contarTempo, montarRetrato } from "../src/services/biblioteca/estado";
import * as fs from "node:fs";
import * as os from "node:os";
import type { Jogo } from "../src/services/biblioteca/lojas";

const jogo = (id: string, x: Partial<Jogo> = {}): Jogo => ({ id, nome: id, loja: "steam", pasta: `C:/${id}`, processos: [id], exe: null, bytes: 1, ultimoUso: null, abrir: { url: "steam://rungameid/10" }, ...x });
const pc = vi.hoisted(() => ({ jogos: [] as unknown[], achados: [] as unknown[] }));
vi.mock("../src/services/biblioteca/lojas", async (original) => ({ ...(await original<object>()), jogosInstalados: async () => pc }));
const abrirJogo = vi.hoisted(() => vi.fn(async (id: string, l: Jogo[]) => l.find((j) => j.id === id)));
vi.mock("../src/services/biblioteca/abrir", async (original) => ({ ...(await original<object>()), abrirJogo }));
const conferirTempo = vi.hoisted(() => vi.fn(async (_: Jogo[]) => {}));
vi.mock("../src/services/biblioteca/tempo", async (original) => ({ ...(await original<object>()), conferirTempo }));
const T0 = Date.parse("2026-12-25T12:00:00Z");
const semNada = { gratis: [], emBreve: [], promocoes: [], em: null, velha: false };
const gratis = (nome: string, surpresa = false) => ({ nome, de: null, inicio: 0, fim: T0 * 2, imagem: null, url: "https://x", surpresa });
const base = { achados: [], escolhas: { favoritos: [], escondidos: [], confirmados: [], recusados: [] }, tempos: { desde: null, aberta: null, jogos: {} }, aberto: null, desejos: [], ofertas: semNada, agora: T0 };

describe("o retrato", () => {
  it("sem nada: tudo vazio e sem destaque", () => {
    expect(montarRetrato({ ...base, instalados: [] })).toEqual({ jogando: null, destaque: null, jogos: [], achados: [], desejos: [], ofertas: semNada, contaDesde: null });
  });
  it("favorito primeiro, depois o usado por último; vale a data mais nova entre a loja e o ELYSIUM", () => {
    const r = montarRetrato({ ...base, instalados: [jogo("a", { ultimoUso: T0 - 1000 }), jogo("b", { ultimoUso: T0 - 9000 }), jogo("c")], escolhas: { ...base.escolhas, favoritos: ["c"] }, tempos: { desde: 1, aberta: null, jogos: { b: { ms: 5, maior: 5, ultima: T0 - 10, sessoes: [] } } } });
    expect(r.jogos.map((j) => j.id)).toEqual(["c", "b", "a"]);
    expect(r.destaque).toEqual({ tipo: "ultimo", id: "b" });
    expect(r.contaDesde).toBe(1);
  });
  it("o topo: jogando agora, senão o último, senão o grátis (nunca a surpresa sem nome)", () => {
    const l = [jogo("a", { ultimoUso: T0 }), jogo("b")];
    const com = montarRetrato({ ...base, instalados: l, aberto: { id: "b", desde: 5, ms: 6 } });
    expect(com.destaque).toEqual({ tipo: "jogando", id: "b" });
    expect(com.jogando).toEqual({ id: "b", nome: "b", desde: 5, ms: 6 });
    const ofertas = { ...semNada, gratis: [gratis("Mystery", true), gratis("Bom")] };
    expect(montarRetrato({ ...base, instalados: [jogo("b")], ofertas }).destaque).toMatchObject({ tipo: "gratis", jogo: { nome: "Bom" } });
    // Escondido não vai para o topo.
    expect(montarRetrato({ ...base, instalados: l, escolhas: { ...base.escolhas, escondidos: ["a"] } }).destaque).toBe(null);
  });
  it("jogo escondido não vai para o topo nem quando está aberto", () => {
    const r = montarRetrato({ ...base, instalados: [jogo("a", { ultimoUso: T0 }), jogo("b", { ultimoUso: 5 })], escolhas: { ...base.escolhas, escondidos: ["a"] }, aberto: { id: "a", desde: 5, ms: 6 } });
    expect(r.destaque).toEqual({ tipo: "ultimo", id: "b" });
    expect(r.jogando).toBe(null);
  });
  it("a pasta confirmada conta tempo e segue o executável novo depois de atualizar", async () => {
    const pasta = fs.mkdtempSync(`${os.tmpdir()}/jogo-`), x = (v: string) => jogo("pasta:1", { loja: "pasta", pasta, processos: [`jogo-${v}`], abrir: { exe: `D:/X/Jogo-${v}.exe` } });
    pc.achados = [x("1.0")];
    await confirmarAchado("pasta:1", true);
    pc.achados = [x("1.1")];
    await abrirMeuJogo("pasta:1");
    expect(abrirJogo.mock.lastCall![1]).toEqual([x("1.1")]);
    await contarTempo();
    expect(conferirTempo.mock.lastCall![0]).toEqual([x("1.1")]);
    pc.achados = [];
    await contarTempo();
    expect(conferirTempo.mock.lastCall![0]).toEqual([x("1.0")]);
    // Apagou a pasta: sai da lista, sem precisar tirar na mão.
    fs.rmSync(pasta, { recursive: true });
    await contarTempo();
    expect(conferirTempo.mock.lastCall![0]).toEqual([]);
  });
  it("achado recusado ou já confirmado não aparece de novo", () => {
    const achados = [jogo("x"), jogo("y"), jogo("z")];
    const r = montarRetrato({ ...base, instalados: [], achados, escolhas: { ...base.escolhas, recusados: ["x"], confirmados: [jogo("y")] } });
    expect(r.achados.map((a) => a.id)).toEqual(["z"]);
  });
});
