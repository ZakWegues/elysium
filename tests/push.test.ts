import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPushPrefs, registerToken, sendPush, setPushPrefs, unregisterToken } from "../src/services/push";

const A = "ExponentPushToken[aaa]", B = "ExpoPushToken[bbb]", C = "ExponentPushToken[ccc]";
const rede = vi.fn();
const enviados = () => rede.mock.calls.map((c) => JSON.parse((c[1] as { body: string }).body) as { to: string; channelId: string; data: Record<string, unknown> }[]);
const responder = (data: unknown[]) => rede.mockResolvedValue({ ok: true, json: async () => ({ data }) });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 12) });
  vi.stubGlobal("fetch", rede);
  rede.mockReset(); responder([]);
  for (const t of getPushPrefs().tokens) unregisterToken(t);
  setPushPrefs({ muted: [], quietFrom: 0, quietTo: 0 });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("aviso no celular", () => {
  it("guarda só token válido e nunca repetido", () => {
    expect(() => registerToken("qualquer coisa")).toThrow();
    expect(registerToken(A)).toBe(true);
    expect(registerToken(A)).toBe(false);
    expect(getPushPrefs().tokens).toEqual([A]);
  });

  it("sem aparelho não chama a rede; com dois, vai para os dois no canal do assunto", async () => {
    await sendPush("reminder", "a", "b");
    expect(rede).not.toHaveBeenCalled();
    registerToken(A); registerToken(B);
    await sendPush("anomaly", "a", "b", { id: 1 });
    expect(enviados()[0].map((m) => [m.to, m.channelId, m.data])).toEqual([A, B].map((t) => [t, "saude-pc", { category: "anomaly", id: 1 }]));
  });

  it("silêncio que cruza a meia-noite segura tudo, menos o lembrete", async () => {
    registerToken(A);
    setPushPrefs({ quietFrom: 23, quietTo: 7 });
    for (const [hora, vai] of [[22, true], [23, false], [3, false], [7, true]] as const) {
      vi.setSystemTime(new Date(2026, 11, 25, hora, 30));
      rede.mockClear();
      await sendPush("mailbox", "a", "b");
      expect(rede.mock.calls.length, `${hora} h`).toBe(vai ? 1 : 0);
    }
    vi.setSystemTime(new Date(2026, 11, 25, 3));
    rede.mockClear();
    await sendPush("reminder", "a", "b");
    expect(rede).toHaveBeenCalledTimes(1);
  });

  it("assunto desligado não vai, e mudar um ajuste não apaga os outros", async () => {
    registerToken(A);
    setPushPrefs({ quietFrom: 1, quietTo: 2 });
    setPushPrefs({ muted: ["pc"], quietFrom: undefined });
    expect(getPushPrefs()).toEqual({ tokens: [A], muted: ["pc"], quietFrom: 1, quietTo: 2 });
    await sendPush("pc", "a", "b");
    expect(rede).not.toHaveBeenCalled();
  });

  it("app desinstalado em dois aparelhos: saem os dois e fica o que vale", async () => {
    for (const t of [A, B, C]) registerToken(t);
    const saiu = { status: "error", details: { error: "DeviceNotRegistered" } };
    responder([saiu, { status: "ok" }, saiu]);
    await sendPush("reminder", "a", "b");
    expect(getPushPrefs().tokens).toEqual([B]);
  });

  it("rede caída ou serviço fora não derruba quem avisou nem perde o aparelho", async () => {
    registerToken(A);
    rede.mockRejectedValueOnce(new Error("sem rede"));
    await expect(sendPush("reminder", "a", "b")).resolves.toBeUndefined();
    rede.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(sendPush("reminder", "a", "b")).resolves.toBeUndefined();
    expect(getPushPrefs().tokens).toEqual([A]);
  });
});
