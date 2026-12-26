import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emitirEvento } from "../src/services/eventos";
import { comecarFoco, ehDistracao, estadoFoco, focoFalado, iniciarFoco, pararFoco, salvarListaFoco, APPS_PADRAO } from "../src/services/foco";

let avisos: string[] = [];
let fechados: string[] = [];
let abertos: { name: string; title?: string }[] = [];
let falhaAoFechar = false;
const abrir = async (app: string, titulo = "") => { emitirEvento("app.abriu", { app, titulo }); await vi.advanceTimersByTimeAsync(0); };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 10) });
  avisos = []; fechados = []; abertos = []; falhaAoFechar = false;
  iniciarFoco({
    avisar: (t, c) => { avisos.push(`${t}: ${c}`); },
    fecharApp: async (n) => { if (falhaAoFechar) return `Não consegui fechar ${n}.`; fechados.push(n); return `${n} fechado.`; },
    abertosAgora: async () => abertos,
  });
});
afterEach(() => { pararFoco(); vi.useRealTimers(); });

describe("modo foco", () => {
  it("reconhece o programa pelo nome ou pelo título, sem confundir nome curto", () => {
    expect(ehDistracao("EpicGamesLauncher.exe", "", ["Epic Games Launcher"])).toBe("Epic Games Launcher");
    expect(ehDistracao("chrome", "WhatsApp Web", ["whatsapp"])).toBe("whatsapp");
    expect(ehDistracao("chrome", "Prova de lol", ["lol"])).toBeNull();
    expect(ehDistracao("chrome", "Prova", ["", "discord"])).toBeNull();
  });

  it("avisa uma vez por programa, conta, e o que já estava aberto também vale", async () => {
    abertos = [{ name: "Discord#2", title: "Geral" }, { name: "Code", title: "" }];
    await comecarFoco({ minutos: 25, apps: ["discord", "steam"] });
    expect(avisos).toEqual([expect.stringMatching(/Discord aberto.*faltam 25 min/)]);
    await abrir("Discord"); await abrir("steam"); await abrir("Code");
    expect(avisos).toHaveLength(2);
    expect(estadoFoco().distracoes).toBe(2);
    expect(fechados).toEqual([]);
  });

  it("acaba sozinho na hora, diz quanto durou e para de vigiar", async () => {
    await comecarFoco({ minutos: 10, apps: ["discord"] });
    expect(focoFalado()).toMatch(/faltam 10 min/);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(avisos).toEqual(["Foco concluído: 10 min, sem nenhuma distração."]);
    await abrir("Discord");
    expect(avisos).toHaveLength(1);
    expect(focoFalado()).toMatch(/desligado/);
  });

  it("no pomodoro o fim é anunciado por ele, não aqui", async () => {
    await comecarFoco({ minutos: 1, apps: ["discord"], doPomodoro: true });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(avisos).toEqual([]);
  });

  it("fechar: fecha o programa da lista, e só avisa quando é uma aba do navegador", async () => {
    await comecarFoco({ minutos: 25, apps: ["whatsapp"], fechar: true });
    await abrir("WhatsApp");
    expect(fechados).toEqual(["WhatsApp"]);
    expect(avisos.at(-1)).toBe("Modo foco: WhatsApp fechado. Faltam 25 min de foco.");
    // Fechar o navegador inteiro por causa de uma aba levaria o trabalho junto.
    await abrir("chrome", "WhatsApp Web");
    expect(fechados).toEqual(["WhatsApp"]);
    expect(avisos.at(-1)).toMatch(/chrome aberto/);
  });

  it("fechar que falhou não diz que fechou", async () => {
    falhaAoFechar = true;
    await comecarFoco({ minutos: 25, apps: ["discord"], fechar: true });
    await abrir("Discord");
    expect(avisos.at(-1)).toMatch(/Não consegui fechar Discord/);
    expect(avisos.at(-1)).not.toMatch(/Discord fechado/);
  });

  it("tempo fora de 1 a 480 é recusado; lista vazia volta à de fábrica", async () => {
    for (const m of [0, 481, NaN]) await expect(comecarFoco({ minutos: m })).rejects.toThrow(/entre 1 e 480/);
    expect(estadoFoco().ativo).toBe(false);
    expect(salvarListaFoco([" ", ""])).toEqual(APPS_PADRAO);
    expect(salvarListaFoco([" Steam "])).toEqual(["Steam"]);
  });

  it("PC religado depois da hora: encerra em vez de ficar ligado", async () => {
    await comecarFoco({ minutos: 5, apps: ["discord"] });
    vi.setSystemTime(Date.now() + 3_600_000);
    iniciarFoco({ avisar: (t) => { avisos.push(t); }, fecharApp: async () => "", abertosAgora: async () => [] });
    expect(estadoFoco().ativo).toBe(false);
    expect(avisos).toEqual(["Foco concluído"]);
  });
});
