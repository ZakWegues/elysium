import { spawn, execFile, ChildProcess } from "node:child_process";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";

/**
 * O `hermes serve` que o ELYSIUM sobe para si (fase 21, bloco 213).
 *
 * Por que um servidor PRÓPRIO, e não o que o dono já usa: o WebSocket do `hermes serve` só aceita
 * o token de sessão do processo (`HERMES_DASHBOARD_SESSION_TOKEN`, ou um aleatório por partida),
 * e esse token só o processo conhece. Subindo o nosso, o token é nosso; e o `--isolated` com
 * `-p default` usa o perfil do próprio dono (19/10): sessões e memória em comum com o Hermes dele.
 *
 * Medido em 09/10/2026: o servidor leva 9–14 s para subir; por isso ele sobe uma vez, na partida
 * do app, e fica de pé até o "Sair".
 */

/**
 * 19/10: o perfil do próprio dono ("default"), não mais um `ely` separado — o dono quer um Hermes
 * só, com as conversas do ELYSIUM e as dele no mesmo lugar.
 */
export const PERFIL_PADRAO = "default";

/**
 * 22/10: perfil só das telas inteligentes — clone do padrão SEM ferramenta nenhuma, sem MCP e sem
 * memória. Na bancada o agente gravou arquivos no repo com o perfil do dono; o gateway não deixa
 * desligar ferramentas por sessão, só por perfil.
 */
export const PERFIL_TELAS = "elysium-telas";
const FERRAMENTAS_DESLIGADAS = ["web", "browser", "terminal", "file", "code_execution", "vision", "image_gen", "tts", "skills", "todo", "memory", "session_search", "connections", "clarify", "delegation", "cronjob", "computer_use", "spotify"];

/** Cria o perfil das telas se faltar (num PC novo). Idempotente. */
export async function garantirPerfilDeTelas(exe: string): Promise<void> {
  const lista = await rodarHermes(exe, ["profile", "list"]);
  if (perfilNaLista(lista, PERFIL_TELAS)) return;
  console.log(`[hermes] criando o perfil "${PERFIL_TELAS}" (telas, sem ferramentas)`);
  await rodarHermes(exe, ["profile", "create", PERFIL_TELAS, "--clone", "--no-alias", "--description", "Telas inteligentes do ELYSIUM: sem ferramentas e sem memória."], 180_000);
  await rodarHermes(exe, ["-p", PERFIL_TELAS, "config", "set", "memory.memory_enabled", "false"]);
  await rodarHermes(exe, ["-p", PERFIL_TELAS, "config", "set", "memory.user_profile_enabled", "false"]);
  await rodarHermes(exe, ["-p", PERFIL_TELAS, "tools", "disable", ...FERRAMENTAS_DESLIGADAS]).catch(() => "");
  for (const s of ["gamma", "elysium"]) await rodarHermes(exe, ["-p", PERFIL_TELAS, "config", "set", `mcp_servers.${s}.enabled`, "false"]).catch(() => "");
}

/** Onde o instalador oficial do Hermes põe o executável no Windows. */
export function acharHermes(env: NodeJS.ProcessEnv = process.env): string | null {
  const candidatos = [
    env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, "hermes", "bin", "hermes.exe") : "",
    env.USERPROFILE ? path.join(env.USERPROFILE, ".hermes", "bin", "hermes.exe") : "",
  ].filter(Boolean);
  return candidatos.find(c => fs.existsSync(c)) ?? null;
}

/** Uma porta livre no 127.0.0.1, escolhida pelo sistema. */
export function portaLivre(): Promise<number> {
  return new Promise((ok, erro) => {
    const s = net.createServer();
    s.unref();
    s.on("error", erro);
    s.listen(0, "127.0.0.1", () => {
      const porta = (s.address() as net.AddressInfo).port;
      s.close(() => ok(porta));
    });
  });
}

/** Esconde o token do MCP (`/mcp/<token>`) de qualquer texto que vá para log. Pura. */
export function mascararTokenMcp(t: string): string {
  return t.replace(/\/mcp\/[^\s"'/]+/g, "/mcp/***");
}

/** Logo depois de uma atualização, o primeiro comando do Hermes ainda baixa as dependências dele. Pura. */
export function hermesSeAtualizando(erro: string): boolean {
  return /(completing|preparing)[\w -]* dependencies/i.test(erro);
}

/**
 * Roda um comando do Hermes. 22/12: a primeira tarefa depois de uma atualização dele falhava, porque
 * baixar as dependências passa do prazo; nesse caso tenta mais uma vez, com até 10 min.
 */
export async function rodarHermes(exe: string, args: string[], prazoMs = 60_000): Promise<string> {
  try { return await comandoHermes(exe, args, prazoMs); } catch (e) {
    if (!hermesSeAtualizando((e as Error).message)) throw e;
    console.log("[hermes] terminando a própria atualização; esperando");
    return comandoHermes(exe, args, 10 * 60_000);
  }
}

/** Um comando do Hermes, sem shell: os argumentos vão separados. */
function comandoHermes(exe: string, args: string[], prazoMs: number): Promise<string> {
  return new Promise((ok, erro) => {
    execFile(exe, args, { timeout: prazoMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (e, stdout, stderr) => {
      // Segurança (23.2): a mensagem do execFile traz a linha de comando inteira, e o `config set`
      // do MCP leva o token no caminho da URL — mascara antes de virar log.
      if (e) erro(new Error(mascararTokenMcp(`${args.slice(0, 3).join(" ")}: ${String(stderr || e.message).slice(0, 300)}`)));
      else ok(String(stdout));
    });
  });
}

/** O provedor e o modelo do perfil (`hermes -p … config get`). */
export async function lerModeloDoPerfil(exe: string, perfil: string): Promise<{ provider: string; modelo: string }> {
  const [provider, modelo] = await Promise.all([
    rodarHermes(exe, ["-p", perfil, "config", "get", "model.provider"], 30_000),
    rodarHermes(exe, ["-p", perfil, "config", "get", "model.default"], 30_000),
  ]);
  return { provider: provider.trim(), modelo: modelo.trim() };
}

/** Grava provedor e modelo no perfil (a chave do Gemini NÃO vai para arquivo: vem pelo env). */
export async function gravarModeloDoPerfil(exe: string, perfil: string, provider: string, modelo: string): Promise<void> {
  await rodarHermes(exe, ["-p", perfil, "config", "set", "model.provider", provider], 30_000);
  await rodarHermes(exe, ["-p", perfil, "config", "set", "model.default", modelo], 30_000);
}

/**
 * 27/11: a fila de reserva do perfil (`fallback_providers`), lida do YAML que o `config get`
 * imprime ("- provider: x" / "  model: y"). Pura.
 */
export function filaDoYaml(texto: string): Record<string, string>[] {
  const fila: Record<string, string>[] = [];
  for (const linha of texto.split(/\r?\n/)) {
    const m = /^\s*(-\s+)?([A-Za-z_]+):\s*(.*?)\s*$/.exec(linha);
    if (!m) continue;
    if (m[1] || !fila.length) fila.push({});
    fila[fila.length - 1][m[2]] = m[3].replace(/^(['"])(.*)\1$/, "$2");
  }
  return fila.filter((f) => f.provider && f.model);
}

export async function lerFilaDoPerfil(exe: string, perfil: string): Promise<Record<string, string>[]> {
  return filaDoYaml(await rodarHermes(exe, ["-p", perfil, "config", "get", "fallback_providers"], 30_000));
}

/** Grava a fila inteira (o Hermes relê a fila do disco no próximo pedido, sem reiniciar). */
export async function gravarFilaDoPerfil(exe: string, perfil: string, fila: Record<string, string>[]): Promise<void> {
  await rodarHermes(exe, ["-p", perfil, "config", "set", "fallback_providers", JSON.stringify(fila)], 30_000);
}

/**
 * 27/11: a busca do próprio Hermes estava em `nous`, que pede login — cada pesquisa falhava e caía
 * num socorro sem chave, com trecho velho. Fica a `ddgs` (sem chave) como reserva; a busca boa é a
 * do ELYSIUM (Gemini com Google), oferecida pelo MCP.
 */
export async function garantirBuscaDoHermes(exe: string, perfil: string): Promise<void> {
  const atual = (await rodarHermes(exe, ["-p", perfil, "config", "get", "web.backend"], 30_000)).trim();
  if (atual && atual !== "nous") return;
  await rodarHermes(exe, ["-p", perfil, "config", "set", "web.backend", "ddgs"], 30_000);
  console.log(`[hermes] busca do perfil ${perfil}: ddgs (era ${atual || "vazia"})`);
}

/** O perfil existe? Lê a tabela do `hermes profile list` (a primeira coluna é o nome). Pura. */
export function perfilNaLista(saida: string, perfil: string): boolean {
  return saida.split(/\r?\n/).some(l => l.replace(/^[\s◆*]+/, "").split(/\s+/)[0] === perfil);
}

/**
 * Garante o perfil `ely`: cria clonando o perfil ativo (modelo e chave do dono, sem o ELYSIUM ler
 * a chave) e desliga a memória do Hermes nele — a memória pessoal mora só no ELYSIUM.
 */
export async function garantirPerfil(exe: string, perfil = PERFIL_PADRAO): Promise<void> {
  // O perfil do dono sempre existe e é DELE: nada de criar nem de desligar a memória.
  if (perfil === PERFIL_PADRAO) return;
  const lista = await rodarHermes(exe, ["profile", "list"]);
  if (perfilNaLista(lista, perfil)) return;
  console.log(`[hermes] criando o perfil "${perfil}"`);
  await rodarHermes(exe, ["profile", "create", perfil, "--clone", "--no-alias", "--description", "Cerebro da Ely, a assistente do ELYSIUM."], 180_000);
  await rodarHermes(exe, ["-p", perfil, "config", "set", "memory.memory_enabled", "false"]);
  await rodarHermes(exe, ["-p", perfil, "config", "set", "memory.user_profile_enabled", "false"]);
  // A ferramenta de memória escreve o MEMORY.md do perfil mesmo com a injeção desligada.
  await rodarHermes(exe, ["-p", perfil, "tools", "disable", "memory"]).catch(() => "");
}

/**
 * Registra o servidor MCP do ELYSIUM no perfil (bloco 213), se ainda não estiver lá com a URL
 * certa. A URL carrega o token do MCP no caminho e só é atendida vinda do próprio PC.
 */
export async function garantirMcp(exe: string, url: string, perfil = PERFIL_PADRAO): Promise<void> {
  // 🔴 Não use `hermes mcp add`: ele é interativo (pergunta autenticação, quais ferramentas
  // ligar e "sobrescrever?") e trava esperando um teclado que não existe. O `config set` grava a
  // mesma chave do config.yaml do perfil sem perguntar nada.
  const atual = (await rodarHermes(exe, ["-p", perfil, "config", "get", "mcp_servers.elysium.url"]).catch(() => "")).trim();
  if (atual.endsWith(url)) return;
  await rodarHermes(exe, ["-p", perfil, "config", "set", "mcp_servers.elysium.url", url]);
  await rodarHermes(exe, ["-p", perfil, "config", "set", "mcp_servers.elysium.enabled", "true"]);
  console.log("[hermes] ferramentas do ELYSIUM registradas no perfil");
}

/**
 * Encerra o Hermes com os filhos. O `hermes.exe` é um lançador que sobe um `python.exe` (medido
 * em 09/10): `kill()` só fecha o lançador e o Python ficava órfão segurando a porta. No Windows,
 * `taskkill /T` leva a árvore inteira.
 */
export function encerrarArvore(filho: ChildProcess): void {
  if (filho.exitCode !== null || !filho.pid) return;
  if (process.platform === "win32") {
    try { execFile("taskkill", ["/PID", String(filho.pid), "/T", "/F"], { windowsHide: true }, () => {}); return; } catch { /* cai no kill */ }
  }
  try { filho.kill(); } catch { /* já saiu */ }
}

export interface ServidorHermes {
  url: string;
  porta: number;
  filho: ChildProcess;
}

/** Sobe o `hermes serve` do perfil e espera ele atender. */
export async function subirServidor(exe: string, perfil = PERFIL_PADRAO, prazoMs = 60_000, envExtra: Record<string, string> = {}): Promise<ServidorHermes> {
  const porta = await portaLivre();
  const token = crypto.randomBytes(24).toString("base64url");
  const filho = spawn(exe, ["-p", perfil, "serve", "--port", String(porta), "--host", "127.0.0.1", "--skip-build", "--isolated"], {
    env: { ...process.env, ...envExtra, HERMES_DASHBOARD_SESSION_TOKEN: token },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  // A saída do Hermes não vai para o nosso log (pode ter o que ele conversa); só as últimas
  // linhas ficam em memória para explicar uma falha de partida.
  let cauda = "";
  const guardar = (d: Buffer) => { cauda = (cauda + d.toString()).slice(-1500); };
  filho.stdout?.on("data", guardar);
  filho.stderr?.on("data", guardar);
  let morreu: string | null = null;
  filho.on("exit", (c) => { morreu = `saiu com código ${c}`; });

  const inicio = Date.now();
  while (Date.now() - inicio < prazoMs) {
    if (morreu) throw new Error(`o Hermes ${morreu}: ${cauda.replace(/\s+/g, " ").slice(-300)}`);
    try {
      const r = await fetch(`http://127.0.0.1:${porta}/api/status`, { signal: AbortSignal.timeout(3000) });
      if (r.ok) return { url: `ws://127.0.0.1:${porta}/api/ws?token=${encodeURIComponent(token)}`, porta, filho };
    } catch { /* ainda subindo */ }
    await new Promise(r => setTimeout(r, 500));
  }
  encerrarArvore(filho);
  throw new Error("o Hermes não subiu em 60 s");
}
