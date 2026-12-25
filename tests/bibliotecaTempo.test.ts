import { describe, expect, it } from "vitest";
import { INTERVALO_MAXIMO, jogoAberto, olhada, resumoDoJogo, type Tempos } from "../src/services/biblioteca/tempo";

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
});
