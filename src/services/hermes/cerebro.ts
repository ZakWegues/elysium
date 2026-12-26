import { marcarMotivoReserva } from "../contextoComando";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { app } from "electron";
import { getConfig, getGeminiKey, getOpenRouterKey, nomeDoUsuario, setOverride } from "../../main/config";
import { filaDoHermes, modeloDoHermes, modelosGemini } from "../gemini";
import { folgaHoje, hermesSemCota } from "../cotaGemini";
import { cadeiaDe } from "../cadeia";
import type { Andamento } from "../segundoPlano";
import { filaDasTarefas, lerResultado, promptDaTarefa } from "./tarefas";
import type { Canal } from "../estiloResposta";
import { modoAtivo } from "../modos";
import { falasRecentes, telaMostrada } from "../brain";
import { buildMemoryBlock } from "../memoryStore";
import { liberacaoAtiva, pedirConfirmacao } from "../confirmacao";
import { ConexaoHermes } from "./conexao";
import { acharHermes, encerrarArvore, garantirBuscaDoHermes, garantirMcp, garantirPerfil, gravarFilaDoPerfil, gravarModeloDoPerfil, lerFilaDoPerfil, lerModeloDoPerfil, subirServidor, ServidorHermes, PERFIL_PADRAO, PERFIL_TELAS, garantirPerfilDeTelas, rodarHermes } from "./processo";
import { contextoDoTurno } from "./persona";
import { FimDoTurno, PRAZO_SINAL_FRIO_MS, PRAZO_SINAL_QUENTE_MS, rodarTurno } from "./sessao";
import { aprovacaoPerigosa, descricaoDaAprovacao, falaDoEsclarecimento, respostaDeRecusa, respostasDoEsclarecimento, tipoDaPergunta } from "./aprovacoes";
import { abrirTrava, jaLiberado } from "./trava";
import { limparParaVoz, promptDePesquisa, separarFontes } from "./pesquisa";
import type { Fonte } from "../contextoComando";
import { blocoDoAppAgora } from "../conhecerOApp";
import { LEITURA } from "../agente";
import { filtroDePromessas, semPromessaVazia } from "../promessa";

/**
 * O Hermes como cérebro da Ely (fase 21, bloco 213): o servidor, a sessão e a ponte com o
 * `executarComando`.
 *
 * - Sobe na partida do app (`iniciarHermes`), uma vez, e cai junto no "Sair".
 * - Uma sessão por conversa: renovada depois do mesmo tempo ocioso que zera o histórico do chat
 *   (`chatIdleResetMs`). A sessão é aberta ANTES do primeiro pedido — o primeiro turno de uma
 *   sessão fria levou 6–11 s nas medições; os seguintes, 2–3 s.
 * - Qualquer falha devolve `null`: quem chama cai no cérebro de sempre e marca "reserva".
 */

export type EstadoHermes = "desligado" | "dormindo" | "sem-hermes" | "subindo" | "pronto" | "erro";

interface Pendente {
  metodo: string;
  params: Record<string, unknown>;
  responder: (r: unknown) => void;
  resto: Promise<FimDoTurno>;
  expiraEm: number;
}

const s = {
  estado: "desligado" as EstadoHermes,
  erro: null as string | null,
  modelo: null as string | null,
  servidor: null as ServidorHermes | null,
  con: null as ConexaoHermes | null,
  sessao: null as { id: string; ultimoUso: number; turnos: number } | null,
  saindo: false,
  tentativas: 0,
  /** Quem recebe as perguntas do servidor no turno que está rodando. */
  aguardando: null as ((metodo: string, params: Record<string, unknown>, responder: (r: unknown) => void) => void) | null,
  /** O pedido do dono no turno atual — a política do MCP compara as ações com ele. */
  pedido: "",
  esclarecimento: null as Pendente | null,
  ultimaLatenciaMs: null as number | null,
  urlMcp: null as string | null,
  /** Fase 23: sessão só de pesquisa (a conversa não fica poluída) e quantas estão rodando. */
  sessaoPesquisa: null as { id: string; ultimoUso: number; turnos: number } | null,
  pesquisando: 0,
  /** 25/11: depois de travar, por quanto tempo nem tenta; e quando trocou de modelo por cota. */
  ruimAte: 0,
  falhasSeguidas: 0,
  trocouModeloEm: 0,
  /** 27/11: o último reinício por modelo (último recurso: no máximo 1 por hora). */
  reiniciouPorModeloEm: 0,
  /** 01/12: o último pedido (conversa ou pesquisa) — 30 min sem nada, o Hermes dorme. */
  ultimoUso: Date.now(),
  /** 21/12: há uma tarefa de segundo plano rodando (não dorme no meio). */
  emTarefa: false,
  mcpDoDonoVisto: false,
};

/**
 * 21/12: fora do modo "Hermes na conversa", ele só acorda para tarefas, num perfil próprio. O perfil do
 * dono tem no fim da fila uma entrada paga; o das tarefas só tem o que é de graça.
 */
const PERFIL_TAREFAS = "elysium-tarefas";
const naConversa = () => getConfig().cerebro === "hermes";
/** Dá para mandar tarefa ao Hermes? (instalado, e o dono não desligou) */
export function podeTarefaNoHermes(): boolean {
  return !naConversa() && getConfig().hermesQuando !== "nunca" && !!acharHermes();
}

/**
 * 01/12 (o dono: "o PC puxa muita RAM"; escolheu "dorme sem uso"): o Hermes (~630 MB de Python)
 * dorme depois de 30 min sem pedidos. O pedido seguinte o acorda; enquanto ele sobe (~30 s), a Ely
 * responde pela reserva. Pura a decisão.
 */
export const SONO_DO_HERMES_MS = 30 * 60_000;
export function deveDormir(e: { pronto: boolean; ocupado: boolean; ultimoUso: number; agora: number }): boolean {
  return e.pronto && !e.ocupado && e.agora - e.ultimoUso >= SONO_DO_HERMES_MS;
}
let vigiaDoSono: NodeJS.Timeout | null = null;
function vigiarSono(): void {
  if (vigiaDoSono) return;
  vigiaDoSono = setInterval(() => {
    if (!deveDormir({ pronto: hermesPronto(), ocupado: s.emTarefa || !!s.pedido || s.pesquisando > 0 || !!s.esclarecimento, ultimoUso: s.ultimoUso, agora: Date.now() })) return;
    console.log("[hermes] dormindo (30 min sem pedidos) — acorda no próximo");
    encerrarProcesso();
    s.con = null;
    s.sessao = null;
    s.sessaoPesquisa = null;
    s.estado = "dormindo";
  }, 5 * 60_000);
  vigiaDoSono.unref?.();
}

/** Pausa depois de travar: 1ª vez nada, depois 2, 4… até 15 min. Pura. */
export function pausaDoHermes(falhas: number): number {
  return falhas < 2 ? 0 : Math.min(15 * 60_000, 60_000 * 2 ** (falhas - 1));
}

/**
 * A cota do modelo do Hermes acabou. 27/11 (o dono: "o Hermes reinicia várias vezes"): antes, o
 * processo caía e subia de novo — às vezes no mesmo modelo travado. Agora o perfil ganha outro
 * principal e a fila de reserva é refeita SEM reiniciar; a próxima sessão já abre no modelo novo.
 * Se a sessão nova ainda vier no modelo velho (`abrirSessao`), aí sim reinicia — no máximo 1 vez
 * por hora. No meio do caminho, a fila do próprio Hermes cobre os 429.
 */
async function trocarModeloSemCota(): Promise<void> {
  if (!hermesSemCota(getConfig().geminiModelo) || Date.now() - s.trocouModeloEm < 5 * 60_000) return;
  s.trocouModeloEm = Date.now();
  const exe = acharHermes(), chave = getGeminiKey();
  if (!exe || !chave) return;
  const antes = getConfig().geminiModelo;
  await ajustarModeloDoHermes(exe, perfil(), chave).catch((e) => console.warn("[hermes] modelo Gemini:", e instanceof Error ? e.message : e));
  if (getConfig().geminiModelo !== antes) {
    console.log(`[hermes] ${antes} sem cota; próxima sessão em ${getConfig().geminiModelo}, sem reiniciar`);
    s.sessao = null;
  }
}

/** O modelo da sessão não é o do perfil (o Hermes não releu): reinicia, no máximo 1 vez por hora. */
function conferirModeloDaSessao(modeloDaSessao: string | undefined): void {
  const alvo = getConfig().geminiModelo;
  if (!modeloDaSessao || !alvo || modeloDaSessao === alvo || Date.now() - s.reiniciouPorModeloEm < 60 * 60_000) return;
  s.reiniciouPorModeloEm = Date.now();
  console.log(`[hermes] sessão abriu em ${modeloDaSessao}, o perfil pede ${alvo}; reiniciando (último recurso)`);
  reiniciarHermesPorModelo();
}

export function estadoHermes(): { estado: EstadoHermes; erro: string | null; modelo: string | null; perfil: string; latenciaMs: number | null; ligado: boolean } {
  return { estado: s.estado, erro: s.erro, modelo: s.modelo, perfil: perfil(), latenciaMs: s.ultimaLatenciaMs, ligado: getConfig().cerebro === "hermes" };
}

/** O pedido do turno do Hermes que está rodando ("" fora de um turno). */
export function pedidoDoHermes(): string {
  return s.pedido;
}

function perfil(): string {
  if (!naConversa()) return PERFIL_TAREFAS;
  return (getConfig().hermesPerfil || PERFIL_PADRAO).trim() || PERFIL_PADRAO;
}

export function hermesPronto(): boolean {
  return s.estado === "pronto" && !!s.con?.aberta();
}

/** O endereço do MCP do ELYSIUM, definido pelo servidor da porta 4200 antes da partida. */
export function definirUrlDoMcp(url: string): void {
  s.urlMcp = url;
}

/**
 * 24/10: o chat do Hermes no Gemini (chave do Google AI Studio do dono). Com chave: o perfil vai
 * para `provider: gemini` e o Flash estável mais novo que a chave enxerga (econômico e rápido); o
 * que havia antes fica guardado em `hermesModeloAntes`. Sem chave e o perfil ainda no Gemini: volta
 * ao anterior. Os `fallback_providers` do perfil (OpenRouter grátis) continuam de reserva.
 */
async function ajustarModeloDoHermes(exe: string, p: string, chave: string): Promise<void> {
  const atual = await lerModeloDoPerfil(exe, p);
  const antes = getConfig().hermesModeloAntes ?? {};
  if (chave) {
    // 26/10: o Flash-Lite mais rápido que responde agora (ver modeloDoHermes). 27/11: sem os que
    // o Hermes já viu sem cota.
    const alvo = await modeloDoHermes(chave, fetch, hermesSemCota);
    if (atual.provider !== "gemini") setOverride({ hermesModeloAntes: { ...antes, [p]: atual } });
    if (atual.provider !== "gemini" || atual.modelo !== alvo) {
      await gravarModeloDoPerfil(exe, p, "gemini", alvo);
      console.log(`[hermes] perfil ${p} no Gemini: ${alvo}`);
    }
    setOverride({ geminiModelo: alvo });
    // 27/11: a fila de reserva — os outros Gemini com cota na frente do que já havia.
    const existente = await lerFilaDoPerfil(exe, p).catch(() => []);
    const fila = filaDoHermes(alvo, await modelosGemini(chave), hermesSemCota, existente);
    if (JSON.stringify(fila) !== JSON.stringify(existente)) {
      await gravarFilaDoPerfil(exe, p, fila);
      console.log(`[hermes] fila de reserva: ${fila.slice(0, 5).map((f) => f.model).join(" → ")}${fila.length > 5 ? " → …" : ""}`);
    }
  } else if (atual.provider === "gemini" && antes[p]) {
    await gravarModeloDoPerfil(exe, p, antes[p].provider, antes[p].modelo);
    setOverride({ geminiModelo: "" });
    console.log(`[hermes] perfil ${p} de volta a ${antes[p].provider}`);
  }
}

/** A chave do Gemini mudou: o Hermes sobe de novo para trocar de modelo (e receber a chave). */
export function reiniciarHermesPorModelo(): void {
  if (!naConversa()) return;
  pararHermes();
  setTimeout(() => { s.saindo = false; void iniciarHermes(); }, 1500);
}

export async function iniciarHermes(paraTarefa = false): Promise<void> {
  if (!(naConversa() || paraTarefa) || s.saindo) return;
  vigiarSono();
  s.ultimoUso = Date.now();
  if (s.estado === "subindo" || hermesPronto()) return;
  const exe = acharHermes();
  if (!exe) { s.estado = "sem-hermes"; s.erro = "Hermes não instalado"; return; }
  s.estado = "subindo";
  s.erro = null;
  try {
    await garantirPerfil(exe, perfil());
    if (s.urlMcp) await garantirMcp(exe, s.urlMcp, perfil()).catch(e => console.warn("[hermes] MCP:", e instanceof Error ? e.message : e));
    await garantirBuscaDoHermes(exe, perfil()).catch(e => console.warn("[hermes] busca:", e instanceof Error ? e.message : e));
    // 22/10: o perfil das telas (sem ferramentas). Em segundo plano: não segura a subida do Hermes.
    if (naConversa()) void garantirPerfilDeTelas(exe).catch(e => console.warn("[hermes] perfil das telas:", e instanceof Error ? e.message : e));
    const chaveGemini = getGeminiKey();
    // Nas tarefas a falha não passa: o perfil nasce como cópia do dele, com a entrada paga na fila.
    if (!naConversa()) await ajustarModeloDasTarefas(exe, chaveGemini);
    else await ajustarModeloDoHermes(exe, perfil(), chaveGemini).catch(e => console.warn("[hermes] modelo Gemini:", e instanceof Error ? e.message : e));
    const t0 = Date.now();
    // A chave do Gemini vai só no ambiente do processo (nunca para arquivo do Hermes).
    s.servidor = await subirServidor(exe, perfil(), undefined, { ...(chaveGemini ? { GEMINI_API_KEY: chaveGemini } : {}), ...(!naConversa() && getOpenRouterKey() ? { OPENROUTER_API_KEY: getOpenRouterKey() } : {}) });
    // 01/12: dormir também encerra o processo — isso não é queda.
    const filho = s.servidor.filho;
    filho.on("exit", () => { if (!s.saindo && s.servidor?.filho === filho && s.estado !== "dormindo") reiniciarDepois("o processo do Hermes saiu"); });
    const con = new ConexaoHermes();
    await con.abrir(s.servidor.url);
    con.responderPedidosCom((metodo, params) => tratarPedido(metodo, params));
    con.quandoFechar(() => { if (!s.saindo && s.con === con) reiniciarDepois("a conexão caiu"); });
    await con.chamar("client.capabilities", { server_requests: true });
    s.con = con;
    s.estado = "pronto";
    s.tentativas = 0;
    console.log(`[hermes] pronto em ${Date.now() - t0} ms (perfil ${perfil()})`);
    // O perfil do dono também usa estas ferramentas quando ele abre o Hermes por fora: o endereço
    // (com o token) precisa ser o de agora. Só se já estava registrado lá.
    if (!naConversa() && s.urlMcp && !s.mcpDoDonoVisto) {
      s.mcpDoDonoVisto = true;
      const url = s.urlMcp;
      void rodarHermes(exe, ["-p", PERFIL_PADRAO, "config", "get", "mcp_servers.elysium.url"]).then((v) => /\/mcp\//.test(v) ? garantirMcp(exe, url, PERFIL_PADRAO) : undefined).catch(() => {});
    }
    if (naConversa()) void abrirSessao().catch(e => console.warn("[hermes] sessão:", e instanceof Error ? e.message : e));
  } catch (e) {
    s.estado = "erro";
    s.erro = e instanceof Error ? e.message : String(e);
    console.warn("[hermes] não subiu:", s.erro);
    encerrarProcesso();
    reiniciarDepois(s.erro);
  }
}

function reiniciarDepois(motivo: string): void {
  if (s.saindo) return;
  s.estado = "erro";
  s.erro = motivo;
  s.con = null;
  s.sessao = null;
  encerrarProcesso();
  // Só para tarefas: quem o levanta de novo é a próxima tarefa.
  if (!naConversa()) return;
  // Recuo: 10 s, 30 s, 90 s… até 10 min. Uma chave errada não vira um laço quente.
  const espera = Math.min(600_000, 10_000 * 3 ** Math.min(s.tentativas++, 4));
  setTimeout(() => { void iniciarHermes(); }, espera).unref?.();
}

function encerrarProcesso(): void {
  try { s.con?.fechar(); } catch { /* */ }
  if (s.servidor) encerrarArvore(s.servidor.filho);
  s.servidor = null;
}

export function pararHermes(): void {
  s.saindo = true;
  encerrarProcesso();
  s.con = null;
  s.estado = "desligado";
}

/** Ligado/desligado em Ajustes: sobe ou derruba sem reiniciar o app. */
export function aplicarConfigHermes(): void {
  // O perfil muda junto com o modo: derruba o que estiver de pé e sobe no certo.
  pararHermes();
  s.saindo = false;
  if (naConversa()) void iniciarHermes();
}

async function abrirSessao(): Promise<{ id: string; ultimoUso: number; turnos: number }> {
  const con = s.con;
  if (!con) throw new Error("sem conexão");
  const r = await con.chamar<{ session_id: string; info?: { model?: string } }>("session.create", { title: "ELYSIUM", hidden: false }, 30_000);
  s.modelo = r.info?.model ?? s.modelo;
  s.sessao = { id: r.session_id, ultimoUso: Date.now(), turnos: 0 };
  conferirModeloDaSessao(r.info?.model);
  return s.sessao;
}

async function sessaoAtual(): Promise<{ id: string; ultimoUso: number; turnos: number }> {
  const idle = getConfig().chatIdleResetMs ?? 300_000;
  if (s.sessao && Date.now() - s.sessao.ultimoUso < idle) return s.sessao;
  const velha = s.sessao;
  if (velha) void s.con?.chamar("session.close", { session_id: velha.id }, 5_000).catch(() => {});
  return abrirSessao();
}

/** "Nova conversa" no app também começa uma sessão nova no Hermes. */
export function novaSessaoHermes(): void {
  s.sessao = null;
  if (hermesPronto()) void abrirSessao().catch(() => {});
}

/**
 * 25/12: a trava dos comandos (ver `trava.ts`). Fica de pé com o app, não com o Hermes. A pergunta entra
 * pelo mesmo caminho da licença que o Hermes pede; sem conversa nem tarefa em andamento, ninguém responde.
 */
export async function ligarTravaDoHermes(): Promise<void> {
  if (!acharHermes()) return;
  try {
    await abrirTrava(path.join(app.getPath("userData"), "trava-hermes.json"), async (params) =>
      s.aguardando ? (await tratarPedido("approval", params) as { choice?: string }).choice === "once" : null);
  } catch (e) { console.warn("[hermes] a trava dos comandos não abriu:", e instanceof Error ? e.message : e); }
}

async function tratarPedido(metodo: string, params: Record<string, unknown>): Promise<unknown> {
  // Ele já disse sim a este comando na trava: o Hermes não pergunta outra vez.
  if (metodo === "approval" && jaLiberado(params.command)) return { choice: "once" };
  // Pesquisa não pede aprovação de nada: pergunta do servidor fora de um turno da conversa é recusada.
  if (s.pesquisando > 0 && !s.pedido) return respostaDeRecusa(metodo);
  const fn = s.aguardando;
  if (!fn || tipoDaPergunta(metodo) === "recusar") return respostaDeRecusa(metodo);
  return new Promise((resolver) => {
    let respondido = false;
    fn(metodo, params, (r) => { if (!respondido) { respondido = true; resolver(r); } });
  });
}

export interface RespostaHermes { reply: string; pergunta?: boolean }

/**
 * 13/11 (o dono: "ela não tem memória"): turnos respondidos FORA do Hermes — a resposta rápida, o
 * guia de tela, o escrever no programa — não estavam na sessão dele; "faz de qualquer jeito" logo
 * depois chegava sem saber do quê. Eles vão juntos no próximo turno do Hermes (até 6, de 15 min).
 */
const foraDoHermes: { ele: string; ely: string; em: number }[] = [];
export function registrarForaDoHermes(ele: string, ely: string): void {
  foraDoHermes.push({ ele: ele.slice(0, 600), ely: ely.slice(0, 900), em: Date.now() });
  while (foraDoHermes.length > 6) foraDoHermes.shift();
}
/**
 * 27/11: sessão NOVA no meio da conversa (o modelo trocou por cota, ou a anterior travou): a
 * conversa até aqui vai junto, senão o Hermes começa do zero. Puro.
 */
export function blocoDaConversa(falas: { role: "user" | "assistant"; content: string }[]): string {
  if (!falas.length) return "";
  return `[A CONVERSA ATÉ AGORA — continue dela; o pedido abaixo pode se referir a isto]\n${falas.map((f) => `${f.role === "user" ? "Ele" : "Ely"}: ${f.content}`).join("\n")}\n\n`;
}

/** O bloco com esses turnos (e esvazia a fila). Puro com a lista. */
export function blocoForaDoHermes(agora = Date.now()): string {
  const recentes = foraDoHermes.splice(0).filter((t) => agora - t.em < 15 * 60_000);
  if (!recentes.length) return "";
  return `[O QUE ACONTECEU NA CONVERSA AGORA HÁ POUCO, ANTES DESTE PEDIDO — você não viu, mas faz parte da conversa]\n${recentes.map((t) => `Ele: ${t.ele}\nEly: ${t.ely}`).join("\n")}\n\n`;
}

/** Ferramenta que só olha não é prova de que algo foi feito. Pura. */
export function soOlha(nome: string): boolean {
  const n = nome.replace(/^mcp__elysium__/, "").toLowerCase();
  return LEITURA.has(n) || /search|buscar|procurar|^ler_|olhar|read|list|fetch|extract|snapshot|think|todo|clarify/.test(n);
}

/**
 * Um pedido pelo Hermes. `null` = não deu (fora do ar, demorou, erro do modelo): o chamador cai
 * no cérebro de sempre.
 */
export async function agirViaHermes(texto: string, op: { canal?: Canal; onToken?: (t: string) => void } = {}): Promise<RespostaHermes | null> {
  // 25/11: acabou de travar duas vezes → vai direto à reserva, em vez de esperar o prazo.
  // 27/11: sem cota NÃO pula mais o Hermes: troca o principal (sem reiniciar) e a fila cobre.
  s.ultimoUso = Date.now();
  if (Date.now() < s.ruimAte) { marcarMotivoReserva("hermes-em-pausa"); return null; }
  if (hermesSemCota(getConfig().geminiModelo)) await trocarModeloSemCota();
  if (!hermesPronto()) { marcarMotivoReserva(`hermes-${s.estado}`); if (s.estado === "erro" || s.estado === "desligado" || s.estado === "dormindo") void iniciarHermes(); return null; }
  const con = s.con!;
  let sessao;
  try { sessao = await sessaoAtual(); } catch (e) { console.warn("[hermes] sem sessão:", e instanceof Error ? e.message : e); marcarMotivoReserva("hermes-sem-sessao"); return null; }
  const cfg = getConfig();
  const canal = op.canal ?? "voz";
  const primeiro = sessao.turnos === 0;
  // 27/11: sessão nova com conversa em andamento → a conversa inteira (que já inclui o que foi
  // respondido fora do Hermes); sessão em uso → só o que ele não viu.
  const conversa = primeiro ? falasRecentes() : [];
  const antes = conversa.length ? (blocoForaDoHermes(), blocoDaConversa(conversa)) : blocoForaDoHermes();
  const corpo = antes + contextoDoTurno(texto, canal, {
    nome: nomeDoUsuario(),
    tratamento: cfg.tratamento ?? "",
    estilo: cfg.estiloResposta,
    instrucoes: cfg.instrucoesPessoais,
    modo: modoAtivo(),
    memoria: cfg.hermesContextoPessoal ? buildMemoryBlock(texto) : undefined,
    tela: telaMostrada() ?? undefined,
    app: blocoDoAppAgora(texto) || undefined,
  }, primeiro);
  sessao.turnos++;
  sessao.ultimoUso = Date.now();
  s.pedido = texto;
  const t0 = Date.now();
  let primeiroToken = 0, agiu = false;
  const filtro = op.onToken ? filtroDePromessas(op.onToken, texto, () => agiu) : null;
  const fim = await rodarTurno(con, sessao.id, corpo, {
    onToken: (t) => { if (!primeiroToken) primeiroToken = Date.now(); filtro?.empurrar(t); },
    onFerramenta: (nome) => { if (!soOlha(nome)) agiu = true; },
    prazoSinalMs: primeiro ? PRAZO_SINAL_FRIO_MS : PRAZO_SINAL_QUENTE_MS,
  }, { aguardar: (fn) => { s.aguardando = fn; } });
  if (primeiroToken) s.ultimaLatenciaMs = primeiroToken - t0;
  sessao.ultimoUso = Date.now();
  const r = await tratarFim(fim, true);
  if (!r || r.pergunta) return r;
  r.reply = semPromessaVazia(r.reply, texto, agiu);
  filtro?.fim(r.reply);
  return r;
}

async function tratarFim(fim: FimDoTurno, noTurno: boolean): Promise<RespostaHermes | null> {
  if (fim.tipo === "resposta") { s.pedido = ""; s.falhasSeguidas = 0; return { reply: fim.texto }; }
  if (fim.tipo === "erro") {
    s.pedido = "";
    console.warn(`[hermes] turno falhou: ${fim.motivo}`);
    if (noTurno) marcarMotivoReserva(`hermes-erro: ${fim.motivo}`);
    s.ruimAte = Date.now() + pausaDoHermes(++s.falhasSeguidas);
    void trocarModeloSemCota();
    // Sessão que demorou a começar pode estar presa: a próxima abre outra.
    if (/demorou|não terminou|parou no meio/.test(fim.motivo)) s.sessao = null;
    return noTurno ? null : { reply: "Não consegui terminar isso agora." };
  }
  const antes = fim.texto ? `${fim.texto} ` : "";
  const tipo = tipoDaPergunta(fim.metodo);
  if (tipo === "recusar") {
    fim.responder(respostaDeRecusa(fim.metodo));
    return tratarFim(await fim.resto, noTurno);
  }
  if (tipo === "aprovacao") {
    // 19/10: "pode tudo" vale 15 min — a tarefa segue sem perguntar de novo. 25/12: a resposta
    // vale para UM comando (`once`). Com `session` o Hermes liberava o tipo inteiro ("rodar script")
    // e o resto da conversa nem passava mais por aqui. O Hermes já roda no modo "smart" (o de baixo
    // risco nem chega aqui) e os bloqueios fixos dele valem em qualquer resposta.
    // 14/11: só pergunta o que é sério de verdade (apagar, desinstalar, desligar, pagar…).
    if (liberacaoAtiva() || !aprovacaoPerigosa(fim.params)) {
      fim.responder({ choice: "once" });
      return tratarFim(await fim.resto, noTurno);
    }
    const pergunta = pedirConfirmacao(
      `${descricaoDaAprovacao(fim.params)} (Se for uma tarefa longa, diga "pode tudo" e eu não pergunto de novo.)`,
      async () => {
        fim.responder({ choice: "once" });
        const r = await tratarFim(await fim.resto, false);
        return r?.reply ?? "Feito.";
      },
      Date.now(),
      () => { fim.responder({ choice: "deny" }); void recusarOResto(fim.resto); },
    );
    return { reply: antes + pergunta, pergunta: true };
  }
  // Esclarecimento: a próxima fala do dono é a resposta.
  if (s.esclarecimento) s.esclarecimento.responder({});
  s.esclarecimento = { metodo: fim.metodo, params: fim.params, responder: fim.responder, resto: fim.resto, expiraEm: Date.now() + 90_000 };
  const meu = s.esclarecimento;
  setTimeout(() => { if (s.esclarecimento === meu) { meu.responder({}); s.esclarecimento = null; } }, 91_000).unref?.();
  return { reply: antes + falaDoEsclarecimento(fim.params), pergunta: true };
}

/** Ele disse não, ou não respondeu: o que o agente ainda pedir neste turno também é não, em vez de ficar esperando. */
async function recusarOResto(resto: Promise<FimDoTurno>): Promise<void> {
  for (let f = await resto; f.tipo === "pergunta"; f = await f.resto) f.responder(respostaDeRecusa(f.metodo));
}

/**
 * O Hermes perguntou algo no turno anterior: este pedido é a resposta. Devolve a fala final, ou
 * `null` quando não havia pergunta.
 */
export async function responderEsclarecimentoHermes(texto: string): Promise<string | null> {
  const p = s.esclarecimento;
  if (!p) return null;
  s.esclarecimento = null;
  if (p.expiraEm < Date.now()) { p.responder({}); return null; }
  s.pedido = texto;
  p.responder(respostasDoEsclarecimento(p.params, texto));
  const r = await tratarFim(await p.resto, false);
  return r?.reply ?? null;
}

/**
 * Pesquisa na web pelo Hermes (fase 23). `null` = não deu (fora do ar, demorou, sem resposta):
 * quem chama cai na busca de sempre. A sessão de pesquisa é renovada a cada 10 min ou 8 pesquisas.
 */
export async function pesquisarViaHermes(pergunta: string, canal: Canal, prazoMs = 75_000): Promise<{ texto: string; fontes: Fonte[] } | null> {
  s.ultimoUso = Date.now();
  if (!hermesPronto()) { if (s.estado === "dormindo") void iniciarHermes(); return null; }
  const con = s.con!;
  try {
    const sp = s.sessaoPesquisa;
    if (!sp || Date.now() - sp.ultimoUso > 600_000 || sp.turnos >= 8) {
      if (sp) void con.chamar("session.close", { session_id: sp.id }, 5_000).catch(() => {});
      const r = await con.chamar<{ session_id: string }>("session.create", { title: "ELYSIUM — pesquisa", hidden: true }, 30_000);
      s.sessaoPesquisa = { id: r.session_id, ultimoUso: Date.now(), turnos: 0 };
    }
  } catch (e) {
    console.warn("[hermes] sem sessão de pesquisa:", e instanceof Error ? e.message : e);
    return null;
  }
  const sessao = s.sessaoPesquisa!;
  sessao.turnos++;
  sessao.ultimoUso = Date.now();
  s.pesquisando++;
  const t0 = Date.now();
  try {
    const fim = await rodarTurno(con, sessao.id, promptDePesquisa(pergunta, canal), {
      prazoSinalMs: PRAZO_SINAL_FRIO_MS, prazoTurnoMs: prazoMs, prazoSilencioMs: 40_000,
    }, { aguardar: () => {} });
    if (fim.tipo !== "resposta") {
      console.warn(`[hermes] pesquisa sem resposta: ${fim.tipo === "erro" ? fim.motivo : "pergunta do servidor"}`);
      if (fim.tipo === "pergunta") fim.responder(respostaDeRecusa(fim.metodo));
      s.sessaoPesquisa = null;
      return null;
    }
    const r = separarFontes(fim.texto);
    console.log(`[hermes] pesquisa em ${Date.now() - t0} ms, ${r.fontes.length} fonte(s)`);
    return { texto: canal === "voz" ? limparParaVoz(r.texto) : r.texto, fontes: r.fontes };
  } finally {
    s.pesquisando--;
  }
}

/** O modelo e a fila das tarefas: o Gemini forte se ainda tem folga hoje, senão o Lite; nada pago. */
async function ajustarModeloDasTarefas(exe: string, chave: string): Promise<void> {
  if (!chave) throw new Error("as tarefas precisam da chave do Gemini");
  const modelos = await modelosGemini(chave);
  const alvo = modelos.flash.find((m) => !hermesSemCota(m) && folgaHoje(m) >= 15) ?? modelos.lite.find((m) => !hermesSemCota(m)) ?? modelos.lite[0];
  const atual = await lerModeloDoPerfil(exe, PERFIL_TAREFAS);
  if (atual.provider !== "gemini" || atual.modelo !== alvo) await gravarModeloDoPerfil(exe, PERFIL_TAREFAS, "gemini", alvo);
  const livres = getOpenRouterKey() ? cadeiaDe("ferramentas").filter((e) => e.provider === "openrouter").map((e) => e.model) : [];
  const fila = filaDasTarefas(alvo, modelos, hermesSemCota, livres);
  if (JSON.stringify(fila) !== JSON.stringify(await lerFilaDoPerfil(exe, PERFIL_TAREFAS))) await gravarFilaDoPerfil(exe, PERFIL_TAREFAS, fila);
  // Os serviços de apoio dele (resumir, dar título, aprovar) escolhem modelo sozinhos: só grátis.
  if ((await rodarHermes(exe, ["-p", PERFIL_TAREFAS, "config", "get", "auxiliary.free_only"], 30_000)).trim().toLowerCase() !== "true") {
    await rodarHermes(exe, ["-p", PERFIL_TAREFAS, "config", "set", "auxiliary.free_only", "true"], 30_000);
  }
  s.modelo = alvo;
  console.log(`[hermes] tarefas em ${alvo}; reserva: ${fila.map((f) => f.model).join(" → ") || "nenhuma"}`);
}

/** Onde ficam os arquivos que ela cria, quando ele não diz outro lugar. */
function pastaDasTarefas(): string {
  const p = path.join(app.getPath("documents"), "Ely");
  fs.mkdirSync(p, { recursive: true });
  return p;
}

/**
 * Uma tarefa inteira no Hermes (21/12), em segundo plano: acorda se preciso, abre uma sessão só dela,
 * conta as etapas e só pergunta o que não tem volta. Lança com a causa em português.
 */
export async function tarefaNoHermes(pedido: string, a: Andamento): Promise<{ fala: string; arquivos: string[] }> {
  s.emTarefa = true;
  s.ultimoUso = Date.now();
  let id = "";
  try {
    if (!hermesPronto()) {
      a.etapa("Acordando…");
      await iniciarHermes(true);
      // Outra subida em andamento: espera ela.
      for (let i = 0; i < 120 && s.estado === "subindo" && !a.sinal.aborted; i++) await new Promise((r) => setTimeout(r, 500));
    }
    if (a.sinal.aborted) throw new Error("parada");
    if (!hermesPronto()) throw new Error("Não consegui abrir a parte do app que faz esse tipo de trabalho. Tenta de novo daqui a pouco.");
    const con = s.con!, pasta = pastaDasTarefas();
    id = (await con.chamar<{ session_id: string }>("session.create", { title: `ELYSIUM: ${pedido.slice(0, 50)}`, hidden: false, cwd: pasta, cwd_explicit: true }, 30_000)).session_id;
    s.pedido = pedido;
    a.etapa("Pensando no trabalho…");
    const t0 = Date.now();
    let fim = await rodarTurno(con, id, promptDaTarefa(pedido, { pasta, conversa: blocoDaConversa(falasRecentes(6)), agora: new Date() }), {
      prazoSinalMs: 60_000, prazoTurnoMs: 20 * 60_000, prazoSilencioMs: 4 * 60_000, onEtapa: a.etapa, sinal: a.sinal,
    }, { aguardar: (fn) => { s.aguardando = fn; } });
    while (fim.tipo === "pergunta") {
      const tipo = tipoDaPergunta(fim.metodo);
      if (tipo === "esclarecimento") fim.responder(respostasDoEsclarecimento(fim.params, "Escolha o que achar melhor e siga."));
      else if (tipo === "recusar") fim.responder(respostaDeRecusa(fim.metodo));
      else fim.responder({ choice: !aprovacaoPerigosa(fim.params) || await a.perguntar(descricaoDaAprovacao(fim.params)) ? "once" : "deny" });
      fim = await fim.resto;
    }
    if (fim.tipo === "erro") {
      console.warn(`[hermes] tarefa falhou em ${Date.now() - t0} ms: ${fim.motivo}`);
      throw new Error(fim.motivo === "parada" ? "parada" : /429|quota|RESOURCE_EXHAUSTED/i.test(fim.motivo) ? "Os modelos grátis bateram no limite de hoje no meio do trabalho. Me pede de novo mais tarde." : "Não consegui terminar. Me pede de novo, se der com um pouco mais de detalhe.");
    }
    const r = lerResultado(fim.texto, (c) => fs.existsSync(c));
    console.log(`[hermes] tarefa pronta em ${Math.round((Date.now() - t0) / 1000)} s, ${r.arquivos.length} arquivo(s)`);
    return r;
  } finally {
    s.pedido = "";
    s.emTarefa = false;
    s.ultimoUso = Date.now();
    if (id) void s.con?.chamar("session.close", { session_id: id }, 5_000).catch(() => {});
  }
}

/**
 * Telas inteligentes (Fase 2, 22/10): uma sessão PRÓPRIA, oculta e descartável (o pedido e, se
 * precisar, a correção) — a tela não entra na conversa nem na lista do Hermes. `modelo` fixa o
 * modelo da sessão. `null` = não deu (fora do ar, demorou, sem resposta).
 *
 * 🔴 Na bancada de 22/10 o agente GRAVOU arquivos (.md, .oui) na pasta de trabalho, mesmo com "não
 * use ferramentas" no texto. O gateway não aceita desligar ferramentas por sessão (`toolsets` é
 * recusado; só por perfil). Contenção: a sessão roda com `cwd` numa pasta temporária vazia, apagada
 * no fim; comando de terminal pede permissão e cai na recusa de sempre (`respostaDeRecusa`).
 */
export async function abrirSessaoDeTela(op: { prazoMs?: number; modelo?: string } = {}): Promise<{
  turno: (texto: string) => Promise<{ texto: string; modelo: string | null } | null>;
  fechar: () => void;
} | null> {
  if (!hermesPronto()) return null;
  const con = s.con!;
  let sessao: { session_id: string; info?: { model?: string } };
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-tela-"));
  const apagarPasta = () => { try { fs.rmSync(pasta, { recursive: true, force: true }); } catch { /* o SO limpa depois */ } };
  try {
    sessao = await con.chamar<{ session_id: string; info?: { model?: string } }>("session.create", {
      title: "ELYSIUM — tela", hidden: true, profile: PERFIL_TELAS, cwd: pasta, cwd_explicit: true, close_on_disconnect: true, ...(op.modelo ? { model: op.modelo } : {}),
    }, 30_000);
  } catch (e) {
    apagarPasta();
    console.warn("[UI] Hermes sem sessão para a tela:", e instanceof Error ? e.message : e);
    return null;
  }
  const turno = async (texto: string) => {
    const fim = await rodarTurno(con, sessao.session_id, texto, {
      prazoSinalMs: PRAZO_SINAL_FRIO_MS, prazoTurnoMs: op.prazoMs ?? 90_000, prazoSilencioMs: 45_000,
    }, { aguardar: () => {} });
    if (fim.tipo === "pergunta") fim.responder(respostaDeRecusa(fim.metodo));
    if (fim.tipo !== "resposta") {
      console.warn(`[UI] Hermes sem tela: ${fim.tipo === "erro" ? fim.motivo : "pediu permissão (recusado)"}`);
      return null;
    }
    // O modelo que respondeu: o da sessão (o fallback do Hermes pode ter trocado no meio).
    let modelo = sessao.info?.model ?? null;
    try {
      const info = await con.chamar<{ model?: string; info?: { model?: string } }>("session.info", { session_id: sessao.session_id }, 5_000);
      modelo = info.model ?? info.info?.model ?? modelo;
    } catch { /* fica o da criação */ }
    return { texto: fim.texto, modelo };
  };
  const fechar = () => {
    void con.chamar("session.close", { session_id: sessao.session_id }, 5_000).catch(() => {}).finally(apagarPasta);
  };
  return { turno, fechar };
}

/** A fala foi cortada ("Ely, para", atalho): o turno do Hermes para junto. */
export function interromperHermes(): void {
  const id = s.sessao?.id;
  if (id && s.pedido && s.con?.aberta()) void s.con.chamar("session.interrupt", { session_id: id }, 5_000).catch(() => {});
}
