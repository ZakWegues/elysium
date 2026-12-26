import { app } from "electron";
import Store from "electron-store";
import WebSocket from "ws";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { PORTA_DESPERTADOR, tokensQueValem, urlDoDespertador } from "./regras";
import { criarServidor } from "./servidor";
import { conferirDados } from "../main/jsonFirme";

/**
 * O despertador (29/11): `ELYSIUM.exe --despertador`, sem janela e sem o resto do app (~50 MB).
 *
 * - **Pela ponte** (de casa ou de fora): fica ligado em `/desp/<sala>` no Cloudflare; o celular
 *   pede `/acordar/<sala>` com a credencial dele e a ponte manda "acordar" para cá.
 * - **Pela rede de casa** (internet fora): `POST :4199/acordar`, com a mesma assinatura por pedido
 *   do servidor do app (tokens por aparelho).
 * - **Só por pedido** (08/12): fechado o app, ele fica fechado. Abre só quando o dono pede pelo
 *   celular, e abre quieto na bandeja (`--pelo-celular`), sem janela e sem tirar o foco de um jogo.
 *
 * Um só por vez: quem não consegue a porta 4199 sai.
 */

// Antes do primeiro `new Store()`: ele sobe com o Windows, às vezes antes do app.
try { conferirDados(app.getPath("userData")); } catch { /* segue com o que houver */ }
app.disableHardwareAcceleration();
// 01/12: sem janela nenhuma — nem processo de GPU nem rasterizador de reserva.
app.commandLine.appendSwitch("disable-gpu");
app.commandLine.appendSwitch("disable-software-rasterizer");
// 25/12: mesmo assim o Electron abria um processo de vídeo e um de rede (~100 MB). Aqui a rede é a do Node.
app.commandLine.appendSwitch("in-process-gpu");
app.commandLine.appendSwitch("enable-features", "NetworkServiceInProcess2");

const dados = app.getPath("userData");
const arquivoDeLog = path.join(dados, "logs", "despertador.log");

function log(texto: string): void {
  try {
    fs.mkdirSync(path.dirname(arquivoDeLog), { recursive: true });
    if (fs.existsSync(arquivoDeLog) && fs.statSync(arquivoDeLog).size > 200_000) fs.renameSync(arquivoDeLog, `${arquivoDeLog}.1`);
    fs.appendFileSync(arquivoDeLog, `${new Date().toISOString()} ${texto}\n`);
  } catch { /* sem log não para nada */ }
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

/** Abre o ELYSIUM (o mesmo executável, sem o `--despertador`), quieto na bandeja. */
async function abrirApp(motivo: string): Promise<"abrindo" | "ja-ligado"> {
  if (await appVivo()) return "ja-ligado";
  if (Date.now() - abriuEm < 20_000) return "abrindo";
  abriuEm = Date.now();
  log(`abrindo o ELYSIUM (${motivo})`);
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  // Instalado, o executável é o próprio ELYSIUM; em desenvolvimento, o electron precisa da pasta do app.
  spawn(process.execPath, app.isPackaged ? ["--pelo-celular"] : [app.getAppPath(), "--pelo-celular"], { detached: true, stdio: "ignore", windowsHide: false, env }).unref();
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

const servidor = criarServidor({
  tokens: () => tokensQueValem(config.get("serverToken"), { lista: aparelhos.get("lista"), pendente: aparelhos.get("pendente"), mestreAte: aparelhos.get("mestreAte") }, Date.now()),
  abrir: () => abrirApp("pedido do celular pela rede de casa"),
});
servidor.on("error", (e: NodeJS.ErrnoException) => {
  // Outro despertador já está de pé: este sai.
  if (e.code === "EADDRINUSE") { app.exit(0); return; }
  log(`servidor: ${e.message}`);
});

app.whenReady().then(() => {
  servidor.listen(PORTA_DESPERTADOR, "0.0.0.0", () => {
    log(`de pé (pid ${process.pid})`);
    ligarPonte();
  });
});
// Sem janela nenhuma: o processo não sai quando "todas as janelas fecham".
app.on("window-all-closed", () => { /* fica */ });
