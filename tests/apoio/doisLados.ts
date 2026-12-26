import { vi } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * O celular e o PC de verdade na mesma prova: as filas do ELYSIUM-M (`hojeOffline.ts` e
 * `academiaLocal.ts`) falando com o `handleRpc` daqui. Só a rede, o disco do aparelho e o aviso
 * nativo são dublês. O repositório do celular fica ao lado; em outro lugar, `ELYSIUM_M` diz onde.
 */
const CELULAR = path.join(process.env.ELYSIUM_M ?? path.resolve(__dirname, "..", "..", "..", "elysium-m"), "src", "lib").replace(/\\/g, "/");
export const temCelular = fs.existsSync(`${CELULAR}/hojeOffline.ts`);

/** ok · fora (sem internet) · muda (o PC faz, a resposta se perde) · token · pausado · erro */
export type Rede = "ok" | "fora" | "muda" | "token" | "pausado" | "erro";

type Params = Record<string, unknown>;
type Opcoes = { confirmed?: boolean };

export async function ligarOsDois() {
  // O tempo e a saúde do PC não são da sincronia (e saem para a rede e para o Windows).
  vi.doMock("../../src/services/clima", async (original) => ({ ...await original<object>(), climaAgora: async () => null }));
  vi.doMock("../../src/services/saude", async (original) => ({ ...await original<object>(), verificarSaude: async () => [] }));
  // Nem a frase do dia (o cérebro nunca é chamado aqui).
  vi.doMock("../../src/services/llm", async (original) => ({ ...await original<object>(), callChat: async () => { throw new Error("sem cérebro na prova"); } }));
  const { handleRpc, RpcError } = await import("../../src/services/rpc");
  class RpcHttpError extends Error { constructor(readonly status: number, msg: string) { super(msg); } }
  class AuthError extends Error {}
  const disco = new Map<string, string>();
  const estado = { rede: "ok" as Rede, chamadas: [] as string[] };

  const pc = async (method: string, params: Params = {}, confirmed = true): Promise<any> => handleRpc(method, params, { confirmed });
  const callRpc = async (_p: unknown, method: string, params: Params = {}, o: Opcoes = {}) => {
    await Promise.resolve();
    if (estado.rede === "fora") throw new TypeError("Network request failed");
    if (estado.rede === "token") throw new AuthError("token inválido ou expirado");
    if (estado.rede === "pausado") throw new RpcHttpError(429, "aparelho pausado");
    if (estado.rede === "erro") throw new RpcHttpError(500, "falhou");
    estado.chamadas.push(method);
    try {
      const r = JSON.parse(JSON.stringify(await handleRpc(method, JSON.parse(JSON.stringify(params)), { confirmed: o.confirmed === true })));
      if (estado.rede === "muda") throw new TypeError("Network request failed");
      return r;
    } catch (e) {
      if (e instanceof RpcError) throw new RpcHttpError(e.status, e.message);
      throw e;
    }
  };
  vi.doMock(`${CELULAR}/rpc.ts`, () => ({ callRpc, RpcHttpError }));
  vi.doMock(`${CELULAR}/http.ts`, () => ({ AuthError }));
  vi.doMock(`${CELULAR}/sinais.ts`, () => ({ agendarDescanso: async () => {} }));
  vi.doMock(`${CELULAR}/lembretePlano.ts`, () => ({ agendarLembretesDosPlanos: async () => {} }));
  vi.doMock(`${CELULAR}/guardar.ts`, () => ({
    guardarJson: async (k: string, v: unknown) => { disco.set(k, JSON.stringify(v)); return true; },
    lerJson: async (k: string, padrao: unknown) => (disco.has(k) ? JSON.parse(disco.get(k)!) ?? padrao : padrao),
  }));
  vi.doMock("@react-native-async-storage/async-storage", () => ({ default: { removeItem: async (k: string) => { disco.delete(k); } } }));
  const hoje = await import(/* @vite-ignore */ `${CELULAR}/hojeOffline.ts`);
  const academia = await import(/* @vite-ignore */ `${CELULAR}/academiaLocal.ts`);
  return { pc, estado, disco, hoje, academia, pareado: {} as never };
}
export type DoisLados = Awaited<ReturnType<typeof ligarOsDois>>;
