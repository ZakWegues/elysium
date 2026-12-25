import * as http from "node:http";
import { NoncesVistos, verificarAssinatura } from "../services/assinatura";
import { enderecoPermitido, proximaRecusa } from "../services/redeSegura";

/**
 * A porta do despertador na rede de casa (a 4199), com as mesmas barreiras da 4200 (25/12): só rede
 * privada, teto de conexões e 20 recusas = 10 min sem resposta. Fica de pé o dia todo, com o app fechado.
 */
export function criarServidor(op: { tokens: () => string[]; abrir: () => Promise<string> }): http.Server {
  const vistos = new NoncesVistos();
  const recusas = new Map<string, ReturnType<typeof proximaRecusa>>();

  const assinado = (cabecalho: string | string[] | undefined): boolean => {
    // Ler os tokens abre arquivos no disco: só para quem mandou uma assinatura.
    if (typeof cabecalho !== "string" || !cabecalho.startsWith("v1:")) return false;
    const agoraS = Math.floor(Date.now() / 1000);
    return op.tokens().some((t) => verificarAssinatura(cabecalho, "POST", "/acordar", t, agoraS, vistos).ok);
  };

  const servidor = http.createServer((req, res) => {
    const ip = req.socket.remoteAddress ?? "";
    if (!enderecoPermitido(ip)) { req.socket.destroy(); return; }
    const responder = (status: number, corpo: object) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(corpo)); };
    if (req.method === "GET" && req.url === "/") return responder(200, { despertador: true });
    if (req.method !== "POST" || req.url !== "/acordar") return responder(404, { erro: "não existe" });
    const agora = Date.now();
    if ((recusas.get(ip)?.bloqueadoAte ?? 0) > agora) return responder(429, { erro: "tentativas demais" });
    if (!assinado(req.headers["x-elysium-assinatura"])) {
      recusas.set(ip, proximaRecusa(recusas.get(ip), agora));
      return responder(401, { erro: "assinatura" });
    }
    recusas.delete(ip);
    void op.abrir().then((r) => responder(200, { ok: true, estado: r }));
  });
  servidor.maxConnections = 50;
  servidor.headersTimeout = 15_000;
  servidor.requestTimeout = 15_000;
  return servidor;
}
