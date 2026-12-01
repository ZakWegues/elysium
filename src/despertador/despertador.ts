import { app } from "electron";
import Store from "electron-store";
import WebSocket from "ws";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import * as path from "node:path";
import { NoncesVistos, verificarAssinatura } from "../services/assinatura";
import { deveReabrir, MarcaDoApp, PORTA_DESPERTADOR, tokensQueValem, urlDoDespertador } from "./regras";

/**
 * O despertador (29/11): `ELYSIUM.exe --despertador`, sem janela e sem o resto do app (~50 MB).
 *
 * - **Pela ponte** (de casa ou de fora): fica ligado em `/desp/<sala>` no Cloudflare; o celular
 *   pede `/acordar/<sala>` com a credencial dele e a ponte manda "acordar" para cá.
 * - **Pela rede de casa** (internet fora): `POST :4199/acordar`, com a mesma assinatura por pedido
 *   do servidor do app (tokens por aparelho).
 * - **Se o app cair**, reabre (ver `deveReabrir`). O "Sair" do dono e a instalação de atualização
 *   ficam marcados em `despertador.json` e não contam.
 *
 * Um só por vez: quem não consegue a porta 4199 sai.
 */

app.disableHardwareAcceleration();
// 01/12: sem janela nenhuma — nem processo de GPU nem rasterizador de reserva.
app.commandLine.appendSwitch("disable-gpu");
app.commandLine.appendSwitch("disable-software-rasterizer");

const dados = app.getPath("userData");
const arquivoDaMarca = path.join(dados, "despertador.json");
const arquivoDeLog = path.join(dados, "logs", "despertador.log");

function log(texto: string): void {
  try {
    fs.mkdirSync(path.dirname(arquivoDeLog), { recursive: true });
    if (fs.existsSync(arquivoDeLog) && fs.statSync(arquivoDeLog).size > 200_000) fs.renameSync(arquivoDeLog, `${arquivoDeLog}.1`);
    fs.appendFileSync(arquivoDeLog, `${new Date().toISOString()} ${texto}\n`);
  } catch { /* sem log não para nada */ }
}

function lerMarca(): MarcaDoApp {
  try { return JSON.parse(fs.readFileSync(arquivoDaMarca, "utf8")) as MarcaDoApp; } catch { return {}; }
}

/** O app está de pé? A porta 4200 aceita conexão. */
function appVivo(): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port: 4200 });
    const fim = (v: boolean) => { s.destroy(); resolve(v); };
    s.setTimeout(2500, () => fim(false));
    s.once("connect", () => fim(true));
    s.once("error", () => fim(false));
  });
}

let abriuEm = 0;
const reaberturas: number[] = [];

/** Abre o ELYSIUM (o mesmo executável, sem o `--despertador`). */
async function abrirApp(motivo: string): Promise<"abrindo" | "ja-ligado"> {
  if (await appVivo()) return "ja-ligado";
  if (Date.now() - abriuEm < 20_000) return "abrindo";
  abriuEm = Date.now();
  log(`abrindo o ELYSIUM (${motivo})`);
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  // Instalado, o executável é o próprio ELYSIUM; em desenvolvimento, o electron precisa da pasta do app.
  spawn(process.execPath, app.isPackaged ? [] : [app.getAppPath()], { detached: true, stdio: "ignore", windowsHide: false, env }).unref();
  return "abrindo";
}

// ── a ponte ──────────────────────────────────────────────────────────────────

const ponte = new Store<{ url: string; sala: string; segredo: string; ligada: boolean }>({ name: "ponte", defaults: { url: "", sala: "", segredo: "", ligada: true } });
let espera = 5_000;
let ultimoSinal = 0;

function ligarPonte(): void {
  const c = { url: ponte.get("url"), sala: ponte.get("sala"), segredo: ponte.get("segredo"), ligada: ponte.get("ligada") };
  const alvo = c.ligada && /^[0-9a-f]{64}$/.test(c.segredo) ? urlDoDespertador(c.url, c.sala) : null;
  if (!alvo) { setTimeout(ligarPonte, 5 * 60_000); return; }
  const ws = new WebSocket(alvo, { headers: { Authorization: `Bearer ${c.segredo}` }, handshakeTimeout: 15_000 });
  let batida: NodeJS.Timeout | null = null;
  ws.on("open", () => {
    espera = 5_000;
    ultimoSinal = Date.now();
    log("ligado na ponte");
    batida = setInterval(() => {
      if (Date.now() - ultimoSinal > 75_000) { ws.terminate(); return; }
      try { ws.send("p"); } catch { /* caindo */ }
    }, 30_000);
  });
  ws.on("message", (m) => {
    ultimoSinal = Date.now();
    if (String(m) === "acordar") void abrirApp("pedido do celular pela ponte");
  });
  ws.on("close", (codigo) => {
    if (batida) clearInterval(batida);
    // 4409: outro despertador tomou a vez (não deveria, a porta 4199 já garante um só).
    const prox = codigo === 4409 ? 10 * 60_000 : espera;
    espera = Math.min(espera * 2, 5 * 60_000);
    setTimeout(ligarPonte, prox);
  });
  ws.on("error", () => { /* o close vem depois */ });
}

// ── a rede de casa ───────────────────────────────────────────────────────────

const config = new Store<{ serverToken: string }>({ name: "elysium-config", defaults: { serverToken: "" } });
const aparelhos = new Store<{ lista: { id: string }[]; pendente: string; mestreAte: number }>({ name: "aparelhos-tokens", defaults: { lista: [], pendente: "", mestreAte: 0 } });
const vistos = new NoncesVistos();

function assinado(cabecalho: string | undefined): boolean {
  const agora = Date.now();
  const tokens = tokensQueValem(config.get("serverToken"), { lista: aparelhos.get("lista"), pendente: aparelhos.get("pendente"), mestreAte: aparelhos.get("mestreAte") }, agora);
  return tokens.some((t) => verificarAssinatura(cabecalho, "POST", "/acordar", t, Math.floor(agora / 1000), vistos).ok);
}

const servidor = http.createServer((req, res) => {
  const responder = (status: number, corpo: object) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(corpo)); };
  if (req.method === "GET" && req.url === "/") return responder(200, { despertador: true });
  if (req.method !== "POST" || req.url !== "/acordar") return responder(404, { erro: "não existe" });
  const cab = req.headers["x-elysium-assinatura"];
  if (!assinado(Array.isArray(cab) ? cab[0] : cab)) return responder(401, { erro: "assinatura" });
  void abrirApp("pedido do celular pela rede de casa").then((r) => responder(200, { ok: true, estado: r }));
});
servidor.on("error", (e: NodeJS.ErrnoException) => {
  // Outro despertador já está de pé: este sai.
  if (e.code === "EADDRINUSE") { app.exit(0); return; }
  log(`servidor: ${e.message}`);
});

// ── o vigia ──────────────────────────────────────────────────────────────────

let jaEsteveVivo = false;
let falhasSeguidas = 0;

async function vigiar(): Promise<void> {
  const vivo = await appVivo();
  if (vivo) { jaEsteveVivo = true; falhasSeguidas = 0; return; }
  falhasSeguidas++;
  const agora = Date.now();
  if (deveReabrir({ jaEsteveVivo, falhasSeguidas, marca: lerMarca(), reaberturas, agora })) {
    reaberturas.push(agora);
    jaEsteveVivo = false;
    void abrirApp("o app caiu");
  }
}

app.whenReady().then(() => {
  servidor.listen(PORTA_DESPERTADOR, "0.0.0.0", () => {
    log(`de pé (pid ${process.pid})`);
    ligarPonte();
    setInterval(() => { void vigiar(); }, 20_000);
    void vigiar();
  });
});
// Sem janela nenhuma: o processo não sai quando "todas as janelas fecham".
app.on("window-all-closed", () => { /* fica */ });
