import { BrowserWindow, session, type WebFrameMain } from "electron";
import Store from "electron-store";
import { getApiKey, getConfig } from "../main/config";
import { callChat, type Provider } from "./llm";

/**
 * NSA (Centro Paula Souza) — notas/menções, faltas e avisos da ETEC (20/12). O dono: "ter algum
 * tipo de acesso ao NSA… nem que usasse o Hermes para entrar pelo navegador do meu computador".
 *
 * Sem API e sem senha guardada: "Entrar no NSA" abre uma janela do ELYSIUM na página do NSA e
 * ELE entra (RM e senha só passam pela página). A sessão fica numa partição só do NSA
 * (`persist:nsa`, sem permissões e sem downloads). Ler = uma janela escondida na mesma partição
 * abre o NSA, clica em Boletim/Frequência/Avisos pelo texto do botão (funciona com link comum e
 * com postback de ASP.NET), junta o texto e um modelo devolve JSON. Só quando ele pede.
 */

export const ENDERECO_PADRAO = "https://nsa.cps.sp.gov.br/";
const PARTICAO = "persist:nsa";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export interface MateriaNsa { nome: string; mencoes: string[]; faltas?: number; aulas?: number; frequencia?: number }
export interface LeituraNsa { materias: MateriaNsa[]; avisos: string[]; lidoEm: number }

const store = new Store<{ endereco: string; entrouEm: number; leitura: LeituraNsa | null }>({ name: "nsa", defaults: { endereco: ENDERECO_PADRAO, entrouEm: 0, leitura: null } });

let sessaoPronta = false;
function sessaoNsa(): Electron.Session {
  const s = session.fromPartition(PARTICAO);
  if (!sessaoPronta) {
    sessaoPronta = true;
    s.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    s.on("will-download", (e) => e.preventDefault());
    s.setUserAgent(UA);
  }
  return s;
}

export function estadoNsa(): { endereco: string; entrou: boolean; lidoEm: number } {
  return { endereco: store.get("endereco"), entrou: store.get("entrouEm") > 0, lidoEm: store.get("leitura")?.lidoEm ?? 0 };
}

/** "nsa.cps.sp.gov.br" → https://…; só http(s). Pura. */
export function enderecoValido(t: string): string | null {
  const s = t.trim();
  if (!s) return null;
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.toString() : null; } catch { return null; }
}

export function definirEnderecoNsa(t: string): string {
  const e = enderecoValido(t);
  if (!e) throw new Error("endereço inválido");
  store.set("endereco", e);
  return e;
}

let janelaDeEntrada: BrowserWindow | null = null;

/** Abre a página do NSA numa janela visível para ELE entrar. Só por pedido dele. */
export function entrarNoNsa(): { ok: boolean; mensagem: string } {
  if (janelaDeEntrada && !janelaDeEntrada.isDestroyed()) { janelaDeEntrada.show(); janelaDeEntrada.focus(); return { ok: true, mensagem: "A janela do NSA já está aberta no PC." }; }
  const j = new BrowserWindow({
    width: 1100, height: 820, autoHideMenuBar: true, title: "NSA — entre com seu RM e senha (o ELYSIUM não vê a senha)",
    webPreferences: { session: sessaoNsa(), sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  janelaDeEntrada = j;
  // Pop-up do site abre na mesma janela.
  j.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) void j.loadURL(url); return { action: "deny" }; });
  j.on("closed", () => { janelaDeEntrada = null; store.set("entrouEm", Date.now()); });
  void j.loadURL(store.get("endereco")).catch(() => { /* a página mostra o erro */ });
  return { ok: true, mensagem: "Abri o NSA numa janela no PC. Entre com seu RM e senha e feche a janela quando terminar." };
}

/** Esquece a sessão do NSA (cookies) e a última leitura. */
export async function sairDoNsa(): Promise<void> {
  await sessaoNsa().clearStorageData();
  store.set("entrouEm", 0);
  store.set("leitura", null);
}

// ── leitura escondida ────────────────────────────────────────────────────────

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

function quadros(j: BrowserWindow): WebFrameMain[] {
  try { return j.webContents.mainFrame.framesInSubtree; } catch { return []; }
}

async function textoDaJanela(j: BrowserWindow): Promise<string> {
  const partes = await Promise.all(quadros(j).map((f) => f.executeJavaScript("document.body ? document.body.innerText : ''").catch(() => "")));
  return partes.map(String).join("\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

async function temSenha(j: BrowserWindow): Promise<boolean> {
  const r = await Promise.all(quadros(j).map((f) => f.executeJavaScript("!!document.querySelector('input[type=password]')").catch(() => false)));
  return r.some(Boolean);
}

/** Espera o texto parar de mudar. */
async function estabilizar(j: BrowserWindow, prazoMs = 15_000): Promise<string> {
  const fim = Date.now() + prazoMs;
  let anterior = "", estavel = 0, texto = "";
  while (Date.now() < fim) {
    await espera(700);
    texto = await textoDaJanela(j);
    estavel = texto === anterior && !/carregando|aguarde/i.test(texto.slice(0, 2000)) ? estavel + 1 : 0;
    anterior = texto;
    if (estavel >= 2) break;
  }
  return texto;
}

/** Clica no primeiro elemento visível com esse texto curto (link, botão, item de menu). */
async function clicar(j: BrowserWindow, padrao: string): Promise<boolean> {
  const js = `(() => { const re = new RegExp(${JSON.stringify(padrao)}, "i");
    const els = [...document.querySelectorAll('a,button,input[type=submit],input[type=button],[role=button],[role=menuitem],[role=tab],li,td,span')];
    const el = els.find(e => { const t = (e.innerText || e.value || '').trim(); return t && t.length < 40 && re.test(t) && (e.offsetParent !== null || e.getClientRects().length); });
    if (!el) return false; el.click(); return true; })()`;
  for (const f of quadros(j)) if (await f.executeJavaScript(js).catch(() => false)) return true;
  return false;
}

const ALVOS = ["boletim|notas|men[cç](ã|a)o|men[cç][õo]es|avalia[cç]", "frequ[eê]ncia|faltas|aus[eê]ncias", "avisos|recados|comunicados|mensagens|not[ií]cias"];

/** O texto das páginas do NSA (sessão dele). Erro se a sessão venceu. */
async function textosDoNsa(): Promise<string[]> {
  const j = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { session: sessaoNsa(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  j.webContents.setAudioMuted(true);
  j.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) void j.loadURL(url); return { action: "deny" }; });
  try {
    await Promise.race([j.loadURL(store.get("endereco")), espera(25_000).then(() => { throw new Error("o NSA demorou para abrir"); })]);
    const inicio = await estabilizar(j);
    if (await temSenha(j)) throw new Error("a sessão do NSA venceu — entre de novo (Ajustes → Escola → Entrar no NSA)");
    const casa = j.webContents.getURL();
    const textos = [inicio];
    for (const alvo of ALVOS) {
      if (!(await clicar(j, alvo))) continue;
      const t = await estabilizar(j, 12_000);
      if (t && t !== textos[textos.length - 1]) textos.push(t);
      if (j.webContents.getURL() !== casa) { await j.loadURL(casa).catch(() => {}); await estabilizar(j, 8_000); }
    }
    return textos;
  } finally {
    if (!j.isDestroyed()) j.destroy();
  }
}

const PROMPT = `Você extrai dados do NSA (sistema acadêmico das ETECs do Centro Paula Souza) a partir do texto das páginas.
Responda SOMENTE com JSON: {"materias":[{"nome":"...","mencoes":["MB"],"faltas":0,"aulas":0,"frequencia":0}],"avisos":["..."]}
- mencoes: as menções do período na ordem (MB, B, R, I); vazio se não houver.
- faltas: total de faltas; aulas: aulas dadas (ou previstas, se só houver essa); frequencia: % de presença. null quando não aparecer.
- avisos: até 8 avisos/recados recentes, uma frase cada.
Não invente nada que não esteja no texto.`;

const num = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined);

/** O JSON do modelo → leitura limpa. Pura. */
export function interpretarNsa(j: unknown, agora = Date.now()): LeituraNsa {
  const o = (j ?? {}) as { materias?: unknown; avisos?: unknown };
  const materias = (Array.isArray(o.materias) ? o.materias : []).flatMap((m): MateriaNsa[] => {
    const x = m as { nome?: unknown; mencoes?: unknown; faltas?: unknown; aulas?: unknown; frequencia?: unknown };
    const nome = typeof x.nome === "string" ? x.nome.trim().slice(0, 60) : "";
    if (!nome) return [];
    const mencoes = (Array.isArray(x.mencoes) ? x.mencoes : []).map((v) => String(v).trim().toUpperCase()).filter((v) => /^(MB|B|R|I)$/.test(v));
    const faltas = num(x.faltas), aulas = num(x.aulas), frequencia = num(x.frequencia);
    return [{ nome, mencoes, ...(faltas !== undefined ? { faltas } : {}), ...(aulas ? { aulas } : {}), ...(frequencia !== undefined && frequencia <= 100 ? { frequencia } : {}) }];
  });
  const avisos = (Array.isArray(o.avisos) ? o.avisos : []).filter((a): a is string => typeof a === "string" && a.trim().length > 3).map((a) => a.trim().slice(0, 200)).slice(0, 8);
  return { materias, avisos, lidoEm: agora };
}

/**
 * Quantas faltas ainda cabem: a ETEC exige 75% de presença. Com aulas dadas e faltas, a conta é
 * sobre o que já houve (o total do semestre o NSA nem sempre mostra). Pura.
 */
export function faltasQueCabem(m: MateriaNsa): number | null {
  if (m.aulas === undefined || m.faltas === undefined) return null;
  return Math.max(0, Math.floor(m.aulas * 0.25) - m.faltas);
}

/** A frase para a Ely. Pura. */
export function fraseDoNsa(l: LeituraNsa): string {
  if (!l.materias.length && !l.avisos.length) return "Abri o NSA mas não achei boletim nem avisos na página.";
  const linhas = l.materias.map((m) => {
    const cabem = faltasQueCabem(m);
    const freq = m.frequencia !== undefined ? `${m.frequencia}% de presença` : "";
    const faltas = m.faltas !== undefined ? `${m.faltas} falta(s)${m.aulas ? ` em ${m.aulas} aulas` : ""}` : "";
    return `- ${m.nome}: ${m.mencoes.length ? m.mencoes.join(", ") : "sem menção"}${faltas ? `; ${faltas}` : ""}${freq ? `; ${freq}` : ""}${cabem !== null ? `; ainda cabem ${cabem} falta(s) para não passar de 25%` : ""}`;
  });
  const risco = l.materias.filter((m) => m.mencoes.at(-1) === "I" || (faltasQueCabem(m) ?? 99) <= 2).map((m) => m.nome);
  return [
    linhas.length ? `NSA (lido ${new Date(l.lidoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}):\n${linhas.join("\n")}` : "",
    risco.length ? `Atenção em: ${risco.join(", ")}.` : "",
    l.avisos.length ? `Avisos:\n${l.avisos.map((a) => `- ${a}`).join("\n")}` : "",
    "A regra da ETEC é 75% de presença por componente; menções MB/B/R aprovam, I reprova.",
  ].filter(Boolean).join("\n");
}

/** Abre o NSA escondido, extrai e guarda. É o que a Ely e o botão Atualizar chamam. */
export async function lerNsa(): Promise<LeituraNsa> {
  const textos = await textosDoNsa();
  const corpo = textos.join("\n\n=====\n\n").slice(0, 14_000);
  const cfg = getConfig();
  const provider: Provider = getApiKey() ? "groq" : "ollama";
  let bruto = "";
  try {
    bruto = await callChat({ provider, model: provider === "ollama" ? cfg.ollamaChatModel : cfg.brainModel, json: true, messages: [{ role: "system", content: PROMPT }, { role: "user", content: corpo }], temperature: 0, maxTokens: 1500, timeoutMs: 45_000 });
  } catch {
    const { gerarGemini } = await import("./gemini");
    bruto = (await gerarGemini({ sistema: PROMPT, mensagens: [{ papel: "user", texto: corpo }], maxTokens: 1500, leve: true }))?.texto ?? "";
  }
  let j: unknown = {};
  try { j = JSON.parse(bruto.replace(/^```(json)?|```$/g, "").trim()); } catch { throw new Error("não consegui entender o boletim do NSA"); }
  const l = interpretarNsa(j);
  store.set("leitura", l);
  return l;
}

export function nsaGuardado(): LeituraNsa | null { return store.get("leitura"); }
