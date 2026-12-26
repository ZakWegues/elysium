import * as http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { criarServidor } from "../src/despertador/servidor";
import { assinar } from "../src/services/assinatura";

const TOKEN = "t".repeat(64);
let servidor: http.Server;
let aberturas = 0, leituras = 0, n = 0;

async function subir(): Promise<string> {
  aberturas = leituras = 0;
  servidor = criarServidor({ tokens: () => { leituras++; return [TOKEN]; }, abrir: async () => { aberturas++; return "abrindo"; } });
  await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
}
const cabecalho = (token = TOKEN) => {
  const s = Math.floor(Date.now() / 1000), nonce = `nonce-${String(++n).padStart(6, "0")}`;
  return `v1:${s}:${nonce}:${assinar(token, "POST", "/acordar", s, nonce)}`;
};
const acordar = async (base: string, a?: string) => (await fetch(`${base}/acordar`, { method: "POST", headers: a ? { "X-Elysium-Assinatura": a } : {} })).status;

describe("a porta do despertador (25/12)", () => {
  afterEach(() => { servidor?.closeAllConnections(); servidor?.close(); });

  it("o celular acorda o PC, até apertando o botão várias vezes", async () => {
    const base = await subir();
    expect(await (await fetch(base)).json()).toEqual({ despertador: true });
    for (let i = 0; i < 30; i++) expect(await acordar(base, cabecalho())).toBe(200);
    expect(aberturas).toBe(30);
  });

  it("20 tentativas erradas param por 10 min; um acerto antes disso zera a conta", async () => {
    const base = await subir();
    for (let i = 0; i < 19; i++) expect(await acordar(base, cabecalho("outro"))).toBe(401);
    expect(await acordar(base, cabecalho())).toBe(200);
    for (let i = 0; i < 20; i++) expect(await acordar(base, cabecalho("outro"))).toBe(401);
    const lidas = leituras;
    expect(await acordar(base, cabecalho("outro"))).toBe(429);
    expect(leituras).toBe(lidas);
    expect(aberturas).toBe(1);
  });

  it("sem assinatura no formato certo, nem abre a configuração", async () => {
    const base = await subir();
    expect(await acordar(base)).toBe(401);
    expect(await acordar(base, "lixo")).toBe(401);
    expect(leituras).toBe(0);
  });

  it("de fora da rede privada, fecha sem responder; e há teto de conexões", async () => {
    await subir();
    let fechou = false;
    servidor.emit("request", { method: "GET", url: "/", headers: {}, socket: { remoteAddress: "8.8.8.8", destroy: () => { fechou = true; } } }, { writeHead: () => { throw new Error("respondeu"); } });
    expect(fechou).toBe(true);
    expect(servidor.maxConnections).toBeLessThanOrEqual(50);
    expect(servidor.headersTimeout).toBeLessThanOrEqual(15_000);
  });
});
