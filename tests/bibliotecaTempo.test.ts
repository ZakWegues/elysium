import { describe, expect, it, vi } from "vitest";
import { INTERVALO_MAXIMO, jogoAberto, lerQprocess, nomeSimples, olhada, programasAbertos, resumoDoJogo, type Tempos } from "../src/services/biblioteca/tempo";

const MIN = 60_000, T0 = Date.parse("2026-12-25T20:00:00Z");
const zero: Tempos = { desde: null, aberta: null, jogos: {} };
/** Uma olhada por minuto, como no app. */
function jogar(t: Tempos, id: string | null, de: number, minutos: number): Tempos {
  for (let i = 0; i <= minutos; i++) t = olhada(t, id, de + i * MIN, i ? MIN : null);
  return t;
}

describe("o tempo de jogo", () => {
  it("começa do zero, guarda desde quando conta e soma só entre duas olhadas", () => {
    const um = olhada(zero, "a", T0, null);
    expect(um).toMatchObject({ desde: T0, aberta: { id: "a", ms: 0 } });
    const t = jogar(zero, "a", T0, 30);
    expect(resumoDoJogo(t, "a", T0 + 30 * MIN)).toEqual({ total: 30 * MIN, semana: 30 * MIN, ultima: T0 + 30 * MIN, maior: 30 * MIN });
    expect(resumoDoJogo(t, "nunca", T0)).toEqual({ total: 0, semana: 0, ultima: null, maior: 0 });
  });
  it("fechou e abriu logo: a mesma sessão, sem contar o tempo fechado", () => {
    let t = jogar(zero, "a", T0, 10);
    t = olhada(t, null, T0 + 11 * MIN, MIN);
    expect(t.aberta?.fora).toBe(true);
    t = olhada(t, "a", T0 + 13 * MIN, 3 * MIN);
    expect(t.aberta).toMatchObject({ inicio: T0, ms: 10 * MIN });
    expect(t.aberta?.fora).toBeUndefined();
    t = olhada(t, "a", T0 + 14 * MIN, MIN);
    expect(t.aberta?.ms).toBe(11 * MIN);
  });
  it("fechou de vez: a sessão termina quando o jogo foi visto pela última vez", () => {
    let t = jogar(zero, "a", T0, 10);
    t = olhada(t, null, T0 + 11 * MIN, MIN);
    t = olhada(t, null, T0 + 17 * MIN, 7 * MIN);
    expect(t.aberta).toBe(null);
    expect(t.jogos.a).toMatchObject({ ms: 10 * MIN, maior: 10 * MIN, ultima: T0 + 10 * MIN });
  });
  it("trocou de jogo: fecha um e começa o outro", () => {
    const t = olhada(jogar(zero, "a", T0, 5), "b", T0 + 6 * MIN, MIN);
    expect(t.jogos.a.ms).toBe(5 * MIN);
    expect(t.aberta).toMatchObject({ id: "b", ms: 0 });
  });
  it("o ELYSIUM reiniciou no meio: volta logo continua; volta tarde não inventa o buraco", () => {
    const antes = jogar(zero, "a", T0, 20);
    expect(olhada(antes, "a", T0 + 22 * MIN, null).aberta).toMatchObject({ inicio: T0, ms: 22 * MIN });
    const tarde = olhada(antes, "a", T0 + 120 * MIN, null);
    expect(tarde.jogos.a.ms).toBe(20 * MIN);
    expect(tarde.aberta).toMatchObject({ inicio: T0 + 120 * MIN, ms: 0 });
  });
  it("PC dormiu com o jogo aberto: o sono não conta", () => {
    const t = olhada(jogar(zero, "a", T0, 10), "a", T0 + 10 * MIN + INTERVALO_MAXIMO + 1, INTERVALO_MAXIMO + 1);
    expect(resumoDoJogo(t, "a", T0 + 60 * MIN).total).toBe(10 * MIN);
  });
  it("acertaram o relógio no meio, para trás ou para a frente: o tempo jogado é o mesmo", () => {
    for (const salto of [-180 * MIN, 180 * MIN]) {
      const t = olhada(jogar(zero, "a", T0, 10), "a", T0 + 11 * MIN + salto, MIN);
      expect(t.aberta).toMatchObject({ inicio: T0 + salto, visto: T0 + 11 * MIN + salto, ms: 11 * MIN });
    }
  });
  it("relógio para trás com o app fechado: fecha a sessão e nada fica no futuro", () => {
    const t = olhada(jogar(zero, "a", T0, 10), "a", T0 - 60 * MIN, null);
    const r = resumoDoJogo(t, "a", T0 - 60 * MIN);
    expect(r.total).toBe(10 * MIN);
    expect(r.ultima).toBe(T0 - 60 * MIN);
  });
  it("a semana são os últimos 7 dias; sessão na divisa entra só a parte de dentro", () => {
    let t = jogar(zero, "a", T0, 60);
    t = olhada(t, null, T0 + 70 * MIN, 10 * MIN);
    const r = resumoDoJogo(t, "a", T0 + 7 * 86_400_000 + 45 * MIN);
    expect(r).toMatchObject({ total: 60 * MIN, semana: 15 * MIN });
  });
  it("dois jogos abertos: fica o que já estava contando", () => {
    const jogos = [{ id: "a", processos: ["a1", "a2"] }, { id: "b", processos: ["b1"] }];
    expect(jogoAberto(new Set(["b1", "a2"]), jogos, "b")).toBe("b");
    expect(jogoAberto(new Set(["b1", "a2"]), jogos, null)).toBe("a");
    expect(jogoAberto(new Set(["chrome"]), jogos, "a")).toBe(null);
  });
  it("programa com o mesmo nome em dois jogos não diz qual está aberto", () => {
    const jogos = [{ id: "a", processos: ["game"] }, { id: "b", processos: ["game", "b1"] }];
    expect(jogoAberto(new Set(["game"]), jogos, null)).toBe(null);
    expect(jogoAberto(new Set(["game", "b1"]), jogos, null)).toBe("b");
    expect(jogoAberto(new Set(["game"]), jogos, "b")).toBe("b");
  });
});

describe("a olhada de minuto em minuto", () => {
  const JOGOS = [{ id: "a", processos: ["alfa"] }, { id: "b", processos: ["beta"] }];
  async function app() {
    vi.resetModules();
    vi.useFakeTimers({ now: T0, toFake: ["Date", "performance"] });
    const t = await import("../src/services/biblioteca/tempo");
    const passar = async (abertos: string[] | null, vezes = 1, jogos = JOGOS) => { for (let i = 0; i < vezes; i++) { vi.advanceTimersByTime(MIN); await t.conferirTempo(jogos, async () => abertos && new Set(abertos)); } };
    return { ...t, passar };
  }
  it("conta com o mouse parado (controle), troca de jogo e sobrevive a uma olhada que falhou", async () => {
    const t = await app();
    try {
      await t.passar(["explorer"]);
      expect(t.tempos().aberta).toBe(null);
      await t.passar(["alfa"], 11);
      await t.passar(null);
      await t.passar(["alfa"]);
      expect(t.jogandoAgora()).toMatchObject({ id: "a", ms: 12 * MIN });
      await t.passar(["beta"], 3);
      expect(t.jogandoAgora()).toMatchObject({ id: "b", ms: 2 * MIN });
      expect(t.tempos().jogos["a"]).toMatchObject({ ms: 12 * MIN });
      await t.passar([], 7);
      expect(t.jogandoAgora()).toBe(null);
      expect(t.tempos().jogos["b"]).toMatchObject({ ms: 2 * MIN });
    } finally { vi.useRealTimers(); }
  });
  it("sem jogo nenhum no PC, nem olha", async () => {
    const t = await app(), olhar = vi.fn(async () => new Set<string>());
    try { await t.conferirTempo([], olhar); expect(olhar).not.toHaveBeenCalled(); } finally { vi.useRealTimers(); }
  });
});

describe("os nomes dos programas", () => {
  const Q = " USERNAME              SESSIONNAME         ID    PID  IMAGE\r\n (desconhecido)        services             0      0  \r\n (desconhecido)        services             0    792  smss.exe\r\n>dono 7                console              1  24924  pok\x82mon.exe\r\n>dono                  console              1   1125  fortniteclie...\r\n";
  const T = "smss\r\nFortniteClient-Win64-Shipping\r\n";
  it("lê a lista, com acento e nome cortado", () => {
    expect(lerQprocess(Q)).toEqual({ inteiros: ["smss", "pok?mon"], cortados: ["fortniteclie"] });
    expect(nomeSimples("Poke\u0301mon.exe")).toBe("pok?mon");
  });
  it("a lista cara só quando um nome cortado pode ser jogo que ainda não estava contando", async () => {
    const comando = vi.fn(async (p: string) => (p === "qprocess.exe" ? Q : T)), F = "fortniteclient-win64-shipping";
    expect((await programasAbertos(["aimlab_tb"], [], comando))?.has("smss")).toBe(true);
    expect(comando).toHaveBeenCalledTimes(1);
    expect((await programasAbertos([F], [], comando))?.has(F)).toBe(true);
    expect(comando).toHaveBeenCalledTimes(3);
    expect((await programasAbertos([F], [F], comando))?.has(F)).toBe(true);
    expect(comando).toHaveBeenCalledTimes(4);
    // Começo igual não basta para um jogo novo.
    expect((await programasAbertos(["fortniteclienteantigo"], [], comando))?.has("fortniteclienteantigo")).toBe(false);
  });
  it("sem o qprocess vale a lista inteira; sem os dois, não sabe", async () => {
    expect((await programasAbertos(["x"], [], async (p) => (p === "powershell.exe" ? T : null)))?.size).toBe(2);
    expect(await programasAbertos(["x"], [], async () => null)).toBe(null);
  });
});
