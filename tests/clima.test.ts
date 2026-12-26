import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A Open-Meteo é substituída por um `fetch` falso com a resposta que a API real deu em
 * 18/09/2026 para Recife (recortada). O que se testa é o PARSE e a frase falada — a
 * parte que quebra em silêncio quando a API muda um campo.
 */
const config = { climaCidade: "Recife", climaLat: -8.05, climaLon: -34.88 };
vi.mock("../src/main/config", () => ({ getConfig: () => config }));

const resposta = {
  current: { temperature_2m: 21.6, weather_code: 3, apparent_temperature: 23.1, relative_humidity_2m: 67, wind_speed_10m: 5.2, wind_direction_10m: 135.4, uv_index: 6.27 },
  hourly: {
    time: ["2026-09-18T13:00", "2026-09-18T14:00", "2026-09-18T15:00", "2026-09-18T16:00", "2026-09-18T17:00", "2026-09-18T18:00", "2026-09-18T19:00", "2026-09-18T20:00"],
    temperature_2m: [21, 22, 22, 20, 19, 17, 17, 16],
    weather_code: [3, 3, 3, 61, 3, 3, 3, 3],
  },
  daily: {
    time: ["2026-09-18", "2026-09-19", "2026-09-20"],
    temperature_2m_max: [22.4, 26.1, 24.0], temperature_2m_min: [14.2, 15.0, 16.3], weather_code: [3, 0, 63],
    sunrise: ["2026-09-18T06:01", "2026-09-19T06:00", "2026-09-20T05:59"], sunset: ["2026-09-18T18:04", "2026-09-19T18:05", "2026-09-20T18:05"],
    precipitation_probability_max: [10, null, 80],
  },
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 8, 18, 13, 20, 0));
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => resposta })));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

async function carregar() {
  vi.resetModules();
  return await import("../src/services/clima");
}
/** Anda o relógio de mentira enquanto espera (a segunda tentativa vem 1,5 s depois). */
async function passando<T>(p: Promise<T>, ms = 2000): Promise<T> {
  await vi.advanceTimersByTimeAsync(ms);
  return p;
}

describe("clima — parse", () => {
  it("lê o agora, as próximas 6 horas a partir da hora cheia atual e o amanhã", async () => {
    const c = await (await carregar()).climaAgora();
    expect(c).not.toBeNull();
    expect(Math.round(c!.temperatura)).toBe(22);
    expect(c!.descricao).toBe("nublado");
    expect(c!.icone).toBe("cloud");
    expect(c!.sensacao).toBe(23.1);
    expect(c!.umidade).toBe(67);
    expect(c!.uv).toBe(6.3);
    expect(c!.ventoDir).toBe(135);
    // 13:00 é a hora atual; as próximas seis começam em 14h.
    expect(c!.horas!.map(h => h.hora)).toEqual([14, 15, 16, 17, 18, 19]);
    expect(c!.horas![2]).toMatchObject({ hora: 16, icone: "droplet", chuva: true });
    expect(c!.amanha).toEqual({ max: 26.1, min: 15.0, icone: "sun" });
  });

  it("lê os próximos dias (sem hoje) e o nascer e o pôr do sol", async () => {
    const c = await (await carregar()).climaAgora();
    expect(c!.dias).toEqual([
      { data: "2026-09-19", max: 26.1, min: 15.0, icone: "sun", chuvaProb: undefined },
      { data: "2026-09-20", max: 24.0, min: 16.3, icone: "droplet", chuvaProb: 80 },
    ]);
    expect(c!.nascer).toBe("06:01");
    expect(c!.porDoSol).toBe("18:04");
  });

  it("sem cidade não consulta nada", async () => {
    config.climaCidade = "";
    const m = await carregar();
    expect(await m.climaAgora()).toBeNull();
    expect(m.motivoDaFalha()).toBe("sem-cidade");
    expect(fetch).not.toHaveBeenCalled();
    config.climaCidade = "Recife";
  });

  it("usa o cache", async () => {
    const m = await carregar();
    await m.climaAgora();
    await m.climaAgora();
    // A previsão e as estações, uma vez cada.
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("23/11: a estação perto manda no agora, na máxima e no céu, e corrige as próximas horas", async () => {
    const em = (h: number) => new Date(2026, 8, 18, h).getTime() / 1000;
    const metar = [
      { icaoId: "X", lat: -8.1, lon: -34.9, obsTime: em(13), temp: 24, wxString: "-TSRA", cover: "BKN" },
      { icaoId: "X", lat: -8.1, lon: -34.9, obsTime: em(11), temp: 27, wxString: "", cover: "FEW" },
    ];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => ({ ok: true, status: 200, json: async () => (u.includes("metar") ? metar : resposta) })));
    const c = (await (await carregar()).climaAgora())!;
    expect(c).toMatchObject({ temperatura: 24, max: 27, descricao: "tempestade", icone: "zap" });
    expect(c.sensacao).toBeCloseTo(25.5, 1);
    expect(c.horas![0].temp).toBeCloseTo(22 + 2.4 * 0.5 ** (1 / 3), 1);
  });
});

describe("clima — a frase falada (ação weather)", () => {
  it("diz cidade, temperatura, máx/mín, a chuva mais próxima e o amanhã", async () => {
    const frase = await (await carregar()).climaFalado();
    expect(frase).toBe("Em Recife, 22 graus e nublado. Máxima de 22, mínima de 14. Chuva por volta das 16 horas. Amanhã, 26 de máxima e 15 de mínima.");
  });

  it("explica quando falta cidade e quando falta rede", async () => {
    config.climaCidade = "";
    expect(await (await carregar()).climaFalado()).toMatch(/defina em Ajustes/);
    config.climaCidade = "Recife";
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await passando((await carregar()).climaFalado())).toMatch(/sem internet/);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 503 })));
    expect(await passando((await carregar()).climaFalado())).toMatch(/serviço do tempo não respondeu/);
  });
});

describe("22/12: consulta que falha não some com o clima", () => {
  it("tenta de novo quando a primeira falha e conta a posição para o celular", async () => {
    let n = 0;
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      if (u.includes("metar")) return { ok: true, status: 204 };
      if (++n === 1) throw new Error("aborted");
      return { ok: true, json: async () => resposta };
    }));
    const p = (await carregar()).climaAgora();
    await vi.advanceTimersByTimeAsync(1000);
    expect(n).toBe(1); // a segunda não sai colada na primeira
    const c = await passando(p);
    expect(c).toMatchObject({ temperatura: 21.6, lat: -8.05, lon: -34.88 });
    expect(n).toBe(2);
  });

  it("sem rede, vale a última leitura boa por até 3 horas", async () => {
    const m = await carregar();
    await m.climaAgora();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    vi.setSystemTime(new Date(2026, 8, 18, 15, 10, 0));
    const c = await passando(m.climaAgora());
    expect(Math.round(c!.temperatura)).toBe(22);
    expect(c!.horas![0].hora).toBe(16);
    // A hora em que foi lido vai junto, e a fala diz.
    expect(new Date(c!.em!).getHours()).toBe(13);
    expect(await m.climaFalado()).toMatch(/^Pela leitura das 13:20, em Recife, 22 graus/);
    expect(m.motivoDaFalha()).toBeNull();
    // Um minuto depois tenta de novo, em vez de esperar os 15.
    const antes = vi.mocked(fetch).mock.calls.length;
    vi.setSystemTime(new Date(2026, 8, 18, 15, 12, 0));
    await passando(m.climaAgora());
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(antes);
    vi.setSystemTime(new Date(2026, 8, 18, 17, 0, 0));
    expect(await passando(m.climaAgora())).toBeNull();
    expect(m.motivoDaFalha()).toBe("sem-rede");
  });

  it("25/12: rede lenta não segura a tela, e três telas juntas fazem uma consulta só", async () => {
    const m = await carregar();
    await m.climaAgora();
    let soltar: (v: unknown) => void = () => {};
    let previsoes = 0;
    vi.stubGlobal("fetch", vi.fn((u: string) => {
      if (u.includes("metar")) return Promise.resolve({ ok: true, status: 204 });
      previsoes++;
      return new Promise((ok) => { soltar = ok; });
    }));
    vi.setSystemTime(new Date(2026, 8, 18, 14, 0, 0));
    const antigas = await passando(Promise.all([m.climaAgora(), m.climaAgora(), m.climaAgora()]), 3000);
    expect(antigas.map((c) => new Date(c!.em!).getHours())).toEqual([13, 13, 13]);
    expect(previsoes).toBe(1);
    // A resposta chega depois: a próxima pergunta já vem com a leitura nova.
    soltar({ ok: true, json: async () => resposta });
    await vi.advanceTimersByTimeAsync(0);
    expect(new Date((await m.climaAgora())!.em!).getHours()).toBe(14);
    expect(previsoes).toBe(1);
  });

  it("25/12: trocar de lugar no meio da consulta não prende nem mostra o lugar antigo", async () => {
    const m = await carregar();
    const saidas: ((v: unknown) => void)[] = [];
    vi.stubGlobal("fetch", vi.fn((u: string) => (u.includes("metar") ? Promise.resolve({ ok: true, status: 204 }) : new Promise((ok) => { saidas.push(ok); }))));
    const p = m.climaAgora();
    Object.assign(config, { climaCidade: "Olinda", climaLat: -8.01, climaLon: -34.85 });
    m.limparCacheClima();
    saidas[0]({ ok: true, json: async () => resposta });
    await vi.advanceTimersByTimeAsync(0);
    saidas[1]({ ok: true, json: async () => resposta });
    expect((await p)!.cidade).toBe("Olinda");
    Object.assign(config, { climaCidade: "Recife", climaLat: -8.05, climaLon: -34.88 });
  });

  it("lugares salvos: trocar guarda os dois, tirar some, e o celular não apaga o que não conhece", async () => {
    const m = await carregar();
    const { atual, salvos } = m.lugaresDoClima();
    expect(salvos).toEqual([atual]);
    const olinda = { cidade: "Olinda", regiao: "Pernambuco, Brasil", lat: -8.01, lon: -34.85 };
    expect(m.mudarLugares({ atual: olinda, salvos: [olinda] })).toEqual({ climaCidade: "Olinda", climaLat: -8.01, climaLon: -34.85, climaLugares: [atual, olinda] });
    expect(m.mudarLugares({ salvos: [olinda], tirados: [olinda] }).climaLugares).toEqual([atual]);
    // Lixo não troca nada.
    expect(m.mudarLugares({ atual: { cidade: "", lat: 900 }, salvos: "x" })).toMatchObject({ climaCidade: atual!.cidade, climaLugares: [atual] });
  });
});
