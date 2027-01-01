/**
 * ELYSIUM RPC — superfície tipada que o Portal (celular) usa para controlar o PC
 * sem passar pelo cérebro Llama.
 *
 * Motivo: até aqui a única porta de comando do mobile era POST /api/command, que joga
 * o texto no LLM. Isso é ótimo pra voz e péssimo pra botão — "matar o processo 4821"
 * não deve depender de o modelo interpretar uma frase. Cada método abaixo é uma
 * chamada determinística, validada e whitelistada.
 *
 * Segurança: métodos marcados `destructive` exigem o header X-Elysium-Confirm, que o
 * app só manda depois de confirmar a identidade do dono por biometria. É uma trava
 * contra chamada acidental/automatizada, não contra um atacante que já tem o token —
 * contra esse, a defesa é o token não vazar e a porta não ser exposta à internet.
 */

import { abrirMare, estadoDoMare, fecharMare } from "./mare";
import { getInsights } from "./telemetryLog";
import { apagarNotificacoes, novaChave, respostaFeita, resumirNotificacoes } from "./notificacoesDoCelular";
import { ajustesComValores, campoRemoto, valorRemotoValido } from "./ajustesRemotos";
import { temaDoCelular, temaParaOCelular } from "./temaJunto";
import { apagarTarefa, concluirTarefa, criarTarefa, desvincularLembrete, editarTarefa, editarTarefaProxima, estaAtrasada, listarPorFiltro, listarTarefas, obterTarefa, reabrirTarefa } from "./tarefas";
import { createReminderAction, criarLembreteComTarefa, proximaDaRepeticao, reagendarTarefa, reavisarTarefa, rotuloDoPrazo } from "../actions/memoryActions";
import { adiarPara, ehCompromisso, interpretarQuando, interpretarTexto, planejarLembretes, type Adiamento } from "./planoDeLembrete";
import { app, clipboard } from "electron";
import { ACOES_VALIDAS } from "./brain";
import { aceitarPadrao, padroesParaOferecer, silenciarPadrao, textoDaOferta } from "./padroes";
import { estadoDoApp } from "./estadoApp";
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";
import { getAllLocalIPv4 } from "../main/network";
import { broadcastNotify, clientesConectados, infoTls } from "./server";
import { adotar } from "./aparelhosTokens";
import { infoDaPonte } from "./ponte";
import { comandoDeMidia, listarSaidas, mudarMicrofone, pularPara, usarSaida } from "./midiaAgora";
import { ATALHOS_PADRAO, estadoParaOCelular, lerAtalhos, salvarAtalhos } from "./mesa";
import { marcarPeloPedido } from "./marcarNaTela";
import { apagarTelaSalva, atualizarEstadoSalvo, listarTelasSalvas, obterTelaSalva, salvarTela } from "./telasSalvas";
import { getConfig, patchDeConfigSeguro, setOverride, type AppConfig } from "../main/config";
import { resumoDosProvedores } from "./cotaProvedores";
import { rankingAtual } from "./cadeia";
import { rodarBancada } from "./bancada";
import { medirProvedores } from "./medirProvedores";
import { sendFileToMobile } from "../actions/sendToMobile";
import { pararTarefa, tarefaDeFundo, tarefasDeFundo } from "./segundoPlano";

function hostnameOf(): string {
  try { return os.hostname(); } catch { return "PC"; }
}
import {
  getDashboardTelemetry, getTopProcesses, getDiskDetails, killProcess, getRunningApps,
} from "../actions/systemInfo";
import { openApp } from "../actions/openApp";
import { closeApp, fecharProcesso } from "../actions/closeApp";
import { appsInstalados, abrirInstalado, iconeDoApp } from "../actions/appsInstalados";
import { nomeDoApp, semSufixo } from "./nomeDoApp";
import { powerControl, PowerOperation } from "../actions/powerControl";
import { mediaControl, MediaOperation } from "../actions/mediaControl";
import { lerVolume, volumeControl } from "../actions/volumeControl";
import { controlarJanela, escolherNavegador, focarNavegador, listarJanelas } from "../actions/janelas";
import { montarDiagnostico } from "./diagnostico";
import { consertarSaude, verificarSaude } from "./saude";
import { LUGAR_NO_PC, verificarConexoes } from "./conexoes";
import { mascarar } from "../main/logArquivo";
import { aceitarSugestao, listarSugestoesDeFato, recusarSugestao } from "./memoryStore";
import { agendaFalada, estadoAgenda, eventosDoDia } from "./agenda";
import { atualizarClassroom, classroomGuardado, conectarClassroom, estadoClassroom, quando } from "./classroom";
import { apostila, atualizarDatas, atualizarLeituras, buscaNoYoutube, corrigirRedacao, editalComDesempenho, copiaDoEstudo, estadoDoEstudo, outraExplicacao, registrarSessao, marcarBloco, marcarLeitura, montarSessao, responderSessao, videosDoTema, type TipoSessao } from "./estudo";
import { diaLocal } from "./hora";
import { semAcento } from "./texto";
import { definirEnderecoNsa, entrarNoNsa, estadoNsa, faltasQueCabem, lerNsa, nsaGuardado, sairDoNsa } from "./nsa";
import { resumoDoDia } from "./resumoDoDia";
import { buscarNasConversas } from "./buscaConversas";
import { estiloValido, MAX_INSTRUCOES } from "./estiloResposta";
import { limparProntas, RESPOSTAS_PRONTAS_PADRAO } from "./respostasRapidas";
import { gerarTela } from "./telaInteligente";
import { geradorDeTelas } from "./geradorDeTelas";
import { modelosDaGroq } from "./catalogoGroq";
import { adicionarNaLista, alternarItem, apagarLista, limparFeitos, listarListas, removerItem, separarItens } from "./listas";
import { campoMudouDepois, horaDaMudanca, mudouDepois } from "./maisRecente";
import { guardarMeuDia } from "./meuDia";
import { anotarNascido, idDoNascido } from "./nascidosNaRua";
import { apagarHabito, apagarMeta, avancarMeta, listarHabitos, listarMetas, marcarHabito, pausarHabito, resumirHabito, salvarHabito, salvarMeta } from "./habitos";
import { fatosDoDia, montarPainelHoje } from "./hoje";
import { limparAtivo, limparVersao } from "./andamento";
import type { TreinoAtivo } from "../compartilhado/treinoAtivo";
import { sessaoAtual, sincronizarAndamento, treinoMarcadoEm, ajustarDescanso, apagarRegistro, apagarCorrida, apagarTreino, apagarTreinoFeito, cancelarSessao, copiaAcademia, limparTreinoDoCelular, salvarTreinoFeito, editarFichaSalvando, estadoAcademia, importarHistorico, importarTreinos, iniciarSessao, lerPerfil, marcarTreino, montarPainelCorpo, pedidoDeCarga, pedidoDeExercicioFeito, pedidoDeSeries, registrarCorrida, registrarPeso, registrarSeries, salvarPerfil, salvarPreferencias, salvarTreino, terminarSessao, voltarFichaAnterior, type EdicaoDaFicha, type TreinoDoCelular, type PerfilCorpo } from "./corpo";
import { fraseDoRegistro, fraseDoResumo, lerFicha, salvarFicha, sincronizarDescanso, type TreinoDaFicha } from "./academia";
import { guardarImagem, lerImagem } from "./imagensExercicios";
import { dicaDoCorpo, ideiaDoDia, marcarTeste } from "./ideiasDoDia";
import { revisaoDaSemana } from "./revisaoSemana";
import { cancelarTimer, criarTimer, listarTimers } from "./timers";
import { apagarComando, listarComandos, rodarComando, salvarComando } from "./comandosIa";
import { resumirLink } from "./leitorDeLink";
import { aberturaDoPedido, comContexto, fontesDoPedido } from "./contextoComando";
import { comecarFoco, estadoFoco, pararFoco, salvarListaFoco } from "./foco";
import { abrirNoPc, AlvoAbrir, AlvoLimpeza, lerArmazenamento, limpar } from "../actions/armazenamento";
import { aguardarDownloads, estadoAtualizacao, instalarAtualizacaoDesktop, registrarVersaoDoCelular, verificarAtualizacoes } from "./atualizacao";
import { captureScreen, listScreens } from "./screenCapture";
import { screenshot } from "../actions/screenshot";
import { inputHost, MouseButton } from "./inputHost";
import { teclasParaVk } from "./inputCanal";
import { addFact, listFacts, removeFactById, editFact } from "./memoryStore";
import { cancelReminder, createReminder, listAll, ReminderKind } from "./scheduler";
import {
  listarRotinas, salvarRotina, apagarRotina, alternarRotina, executarRotina, proximoDisparo, descreverGatilho,
  entregasPendentes, historicoEntregas, confirmarEntregas, enfileirarEntrega, Rotina,
} from "./rotinas";
import { ROTULO_EVENTO } from "./eventos";
import { getPushPrefs, registerToken, setPushPrefs, unregisterToken, PushCategory } from "./push";
import { askAboutImage, askAboutScreen } from "./vision";
import { searchWeb } from "./webSearch";
import { listarSugestoes } from "./sugestoes";
import { jogandoDesde } from "./modoJogo";
import { JOGOS_DO_LUME, jogarComLume, placaresDoLume } from "./biblioteca/comLume";
import { abrirMeuJogo, abrirPastaDoMeuJogo, capaDoMeuJogo, confirmarAchado, marcarJogo, retratoDosJogos } from "./biblioteca/estado";
import { buscarNaSteam, desejar, ofertas, tirarDesejo } from "./biblioteca/ofertas";
import { bolhasDoChat } from "./perguntas";
import { montarPlano } from "./planoEstudo";
import { comecarPomodoro, pararPomodoro, pomodoroParaCliente, pularFase } from "./pomodoro";
import { apagarCartao, cartoesDeHoje, criarCartao, listarCartoes, responderCartao } from "./cartoes";
import { apagarModoMeu, definirModo, listarModos, modoAtivo, modoParaCliente, salvarModoMeu, type ErroModo } from "./modos";
import { climaAgora, limparCacheClima, lugaresDoClima, motivoDaFalha, mudarLugares } from "./clima";
import {
  getAllPresets, getPreset, findPresetKey, savePreset, deletePresetByKey,
} from "./presetsStore";
import { runPreset } from "../actions/runPreset";
import * as spotify from "./spotify";
import { previa as previaDaMusica } from "./deezer";
import { artistasDoEstilo, estadoDosGostos, marcarArtista, marcarEstilo, marcarMusica, musicasParaPerguntar, procurarArtista, sugerir, type Valor } from "./gostos";
import { MOMENTOS } from "./catalogoMusical";
import { tocarMusica, passarMusica } from "./tocar";
import { openUrl } from "../actions/openUrl";
import { apagarEpisodio, apagarTodosEpisodios, definirAnonimo, listarEpisodios, modoAnonimo } from "./episodios";
import { marcarAcompanhado, pendentesDeAcompanhamento } from "./acompanhamento";
import { adiarTarefaPor, concluirTarefaCompleta } from "./operacoes";
import { registrarFalaDaEly } from "./brain";
import { lume, nomesParaOLume } from "./lume/ponte";
import { transcribe } from "./stt";
import { aplicarDespejo, dataValida, interpretarFala, validarItens } from "./despejo";
import {
  listSessions as listChatSessions, getSession as getChatSession,
  mergeSession as mergeChatSession, toggleFavorite as toggleChatFavorite,
  deleteSession as deleteChatSession, renameSession as renameChatSession,
  listDeletedIds as listDeletedChatIds, clearDeleted as clearDeletedChats,
  ChatSession,
} from "./chatSessionsStore";
import {
  clearDeletedMailboxSessions,
  createMailboxSession,
  deleteMailboxMessage,
  deleteMailboxSession,
  listDeletedMailboxSessionIds,
  listMailboxSessions,
  MailboxSession,
  mergeMailboxSession,
  renameMailboxSession,
  setActiveMailboxSession,
  toggleMailboxSessionFavorite,
} from "./mailboxStore";


/** Lista de ids para os `ackDeleted`: aceita só strings, e no máximo um lote razoável. */
function requireIdList(params: Record<string, unknown>, key: string): string[] {
  const raw = params[key];
  if (!Array.isArray(raw)) throw new RpcError(400, `param "${key}" deve ser uma lista de ids`);
  if (raw.length > 500) throw new RpcError(400, `param "${key}" tem itens demais (máx 500)`);
  const ids = raw.filter((x): x is string => typeof x === "string" && x.length > 0);
  return ids;
}

/** Erro com status HTTP embutido, para o servidor traduzir direto na resposta. */
export class RpcError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "RpcError";
  }
}

export interface RpcContext {
  /** true quando o cliente mandou X-Elysium-Confirm (biometria já validada no celular). */
  confirmed: boolean;
  /** Com qual token o pedido veio (celular); sem ele, é o próprio app do PC. */
  aparelho?: { id: string; token: string };
}

type Handler = (params: Record<string, unknown>, ctx: RpcContext) => Promise<unknown>;

interface MethodDef {
  handler: Handler;
  /** Exige confirmação biométrica do lado do celular. */
  destructive?: boolean;
}

// ── presets e rotinas: o que não pode entrar sem confirmação ───────────────────

/**
 * 🔴 08/10. A trava de destrutivos (header X-Elysium-Confirm) era contornável: `presets.save`
 * aceitava qualquer ação — inclusive `power_control` — sem validar nada, e `presets.run`
 * executava sem confirmação. Agora cada ação precisa ser uma ação conhecida do cérebro, e um
 * preset com ação destrutiva só é gravado com a confirmação. Rodar depois não pede de novo:
 * quem confirmou ao criar sabia o que o preset faz.
 */
const ACOES_DESTRUTIVAS = new Set(["power_control", "delete_preset", "forget", "cancel_reminder", "close_app"]);
export const TEXTO_DESTRUTIVO = /\b(deslig|reinici|hibern|suspend|deslog|apag|exclu|format|esvazi|limp[ae] a lixeira)/i;

export function validarAcoesDePreset(acoes: unknown[], confirmado: boolean): void {
  if (acoes.length > 20) throw new RpcError(400, "preset com ações demais (máx 20)");
  for (const a of acoes) {
    const tipo = a && typeof a === "object" ? (a as { action?: unknown }).action : undefined;
    if (typeof tipo !== "string" || !ACOES_VALIDAS.has(tipo)) {
      throw new RpcError(400, `ação inválida no preset: ${String(tipo).slice(0, 40)}`);
    }
    if (ACOES_DESTRUTIVAS.has(tipo) && !confirmado) {
      throw new RpcError(403, `preset com "${tipo}" exige confirmação (header X-Elysium-Confirm)`);
    }
  }
}

// ── validadores de params ─────────────────────────────────────────────────────

/** `musicas: [{titulo, artista}]`, no máximo 20. */
function listaDeMusicas(params: Record<string, unknown>): { titulo: string; artista: string }[] {
  const crua = Array.isArray(params["musicas"]) ? (params["musicas"] as unknown[]) : [];
  const boas = crua.map((m) => m as { titulo?: unknown; artista?: unknown })
    .filter((m) => typeof m?.titulo === "string" && typeof m.artista === "string")
    .map((m) => ({ titulo: String(m.titulo).slice(0, 120), artista: String(m.artista).slice(0, 80) })).slice(0, 20);
  if (!boas.length) throw new RpcError(400, "nenhuma música");
  return boas;
}

function requireString(params: Record<string, unknown>, key: string): string {
  const v = params[key];
  if (typeof v !== "string" || !v.trim()) {
    throw new RpcError(400, `param "${key}" é obrigatório e deve ser uma string não vazia`);
  }
  return v.trim();
}

/** O recado da aba Jogos ("não está na sua lista") vai para a tela como pedido errado, não como defeito do app. */
async function emJogos<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { throw e instanceof RpcError ? e : new RpcError(400, (e as Error).message); }
}

function requireInt(params: Record<string, unknown>, key: string): number {
  const v = params[key];
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new RpcError(400, `param "${key}" é obrigatório e deve ser um inteiro`);
  }
  return v;
}

function optionalString(params: Record<string, unknown>, key: string): string | undefined {
  const v = params[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") throw new RpcError(400, `param "${key}" deve ser uma string`);
  return v;
}

function optionalInt(params: Record<string, unknown>, key: string): number | undefined {
  const v = params[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new RpcError(400, `param "${key}" deve ser um inteiro`);
  }
  return v;
}

function requireNumber(params: Record<string, unknown>, key: string): number {
  const v = params[key];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new RpcError(400, `param "${key}" é obrigatório e deve ser um número`);
  }
  return v;
}

function requireButton(params: Record<string, unknown>): MouseButton {
  // `button` é opcional em toda a família input.*: esquerdo é o caso esmagadoramente
  // comum e exigi-lo só engordaria cada payload de toque.
  const v = params["button"];
  if (v === undefined || v === null) return "left";
  if (v !== "left" && v !== "right" && v !== "middle") {
    throw new RpcError(400, 'param "button" deve ser left, right ou middle');
  }
  return v;
}

function requireEnum<T extends string>(
  params: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): T {
  const v = requireString(params, key);
  if (!(allowed as readonly string[]).includes(v)) {
    throw new RpcError(400, `param "${key}" deve ser um de: ${allowed.join(", ")}`);
  }
  return v as T;
}

// ── apps.json ─────────────────────────────────────────────────────────────────

interface AppEntry { key: string; command: string }

/**
 * Lê o mesmo dist/config/apps.json que openApp.ts resolve. Sem cache: o arquivo é
 * pequeno e o usuário pode editá-lo com o app rodando (documentado no README).
 */
function listApps(): AppEntry[] {
  try {
    const raw = fs.readFileSync(path.join(__dirname, "../config/apps.json"), "utf-8");
    const map = JSON.parse(raw) as Record<string, string>;
    return Object.entries(map)
      .map(([key, command]) => ({ key, command }))
      .sort((a, b) => a.key.localeCompare(b.key, "pt-BR"));
  } catch {
    return [];
  }
}

// ── tabela de métodos ─────────────────────────────────────────────────────────

const ERROS_DO_MODO: Record<ErroModo, string> = {
  nome: "o nome precisa de pelo menos 2 letras",
  instrucao: "descreva o que o modo faz (pelo menos 10 caracteres)",
  reservado: "esse nome já é de outra coisa (foco, anônimo ou um preset)",
  existe: "já existe um modo com esse nome",
  cheio: "limite de 12 modos criados",
};

/** Jeito de responder como o celular vê (22/10: mais respostas rápidas e telas interativas). */
function perfilDoCelular(c: AppConfig) {
  return {
    estiloResposta: estiloValido(c.estiloResposta), instrucoesPessoais: c.instrucoesPessoais ?? "", tratamento: c.tratamento ?? "chefe",
    respostasRapidas: c.respostasRapidas !== false, respostasProntas: limparProntas(c.respostasProntas ?? RESPOSTAS_PRONTAS_PADRAO),
    respostasInterativas: c.respostasInterativas ?? "perguntar",
    // 05/11: modo sem censura (o celular liga e desliga pelo mesmo perfil).
    semCensura: c.semCensura === true,
    semCensuraSoLocal: c.semCensuraSoLocal === true,
  };
}

/** 12/11: quem aplica um patch de config com os efeitos (o main, o mesmo dos Ajustes do PC). */
let aplicadorDeConfig: ((patch: Partial<AppConfig>) => Promise<void>) | null = null;
/** 23/12: abre os Ajustes do PC num assunto (só o main tem a janela). */
let abridorDeAjustes: ((secao: string) => void) | null = null;
export function definirAbridorDeAjustes(fn: (secao: string) => void): void { abridorDeAjustes = fn; }
/** 26/12: o visual que o celular trocou aparece na hora no painel aberto. */
let pintorDoPainel: ((patch: Partial<AppConfig>) => void) | null = null;
export function definirPintorDoPainel(fn: (patch: Partial<AppConfig>) => void): void { pintorDoPainel = fn; }
export function definirAplicadorDeConfig(fn: (patch: Partial<AppConfig>) => Promise<void>): void { aplicadorDeConfig = fn; }



const METHODS: Record<string, MethodDef> = {
  // — sistema —
  "system.telemetry": {
    handler: async () => getDashboardTelemetry(),
  },
  // 09/12: com o nome de gente ("Antivírus do Windows (Defender)", não "MsMpEng") e sem o "#2".
  "system.processes": {
    handler: async () => ({
      processes: (await getTopProcesses()).map((p) => ({ ...p, name: semSufixo(p.name), app: nomeDoApp(p.name, p.descricao) })),
    }),
  },
  "system.disks": {
    handler: async () => ({ disks: await getDiskDetails() }),
  },
  "system.killProcess": {
    destructive: true,
    handler: async (params) => {
      const pid = requireInt(params, "pid");
      if (pid <= 0) throw new RpcError(400, "pid inválido");
      await killProcess(pid);
      return { ok: true };
    },
  },

  // — apps —
  // 09/12: `instalados` é o que o Menu Iniciar mostra (o celular novo usa esse); `apps` continua o
  // catálogo dos comandos de voz, para o celular antigo.
  "apps.list": {
    handler: async (params) => ({ apps: listApps(), instalados: await appsInstalados(params.forcar === true) }),
  },
  "apps.icone": {
    handler: async (params) => ({ png: await iconeDoApp(requireString(params, "appId")) }),
  },
  // Processos COM JANELA — o que "aberto" quer dizer para quem olha a tela. Diferente de
  // `system.processes`, que é o top-15 por CPU e deixava o Chrome ocioso de fora.
  "apps.running": {
    handler: async () => ({ apps: await getRunningApps() }),
  },
  "apps.open": {
    handler: async (params) => {
      const appId = optionalString(params, "appId");
      if (appId) {
        try { return { ok: true, message: await abrirInstalado(appId) }; }
        catch (e) { throw new RpcError(404, e instanceof Error ? e.message : String(e)); }
      }
      const name = requireString(params, "name");
      return { ok: true, message: await openApp(name) };
    },
  },
  "apps.close": {
    destructive: true,
    handler: async (params) => {
      const processo = optionalString(params, "processo");
      if (processo) return { ok: true, message: await fecharProcesso(processo, optionalString(params, "name") ?? processo) };
      const name = requireString(params, "name");
      return { ok: true, message: await closeApp(name) };
    },
  },

  // — área de transferência —
  "clipboard.get": {
    handler: async () => ({ text: clipboard.readText() }),
  },
  "clipboard.set": {
    handler: async (params) => {
      const text = optionalString(params, "text") ?? "";
      clipboard.writeText(text);
      return { ok: true, length: text.length };
    },
  },

  // — energia —
  // Todos destrutivos, inclusive `cancel`: a confirmação é o que impede um toque
  // acidental no celular de derrubar o PC com trabalho aberto.
  "power.control": {
    destructive: true,
    handler: async (params) => {
      const operation = requireEnum<PowerOperation>(
        params, "operation", ["shutdown", "restart", "sleep", "lock", "cancel"],
      );
      const delaySeconds = optionalInt(params, "delaySeconds");
      if (delaySeconds !== undefined && (delaySeconds < 0 || delaySeconds > 86400)) {
        throw new RpcError(400, "delaySeconds deve estar entre 0 e 86400");
      }
      return { ok: true, message: await powerControl(operation, delaySeconds) };
    },
  },

  // — mídia e volume —
  "media.control": {
    handler: async (params) => {
      const operation = requireEnum<MediaOperation>(
        params, "operation", ["play", "pause", "skip", "previous", "volume_up", "volume_down"],
      );
      return { ok: true, message: await mediaControl(operation) };
    },
  },
  // — espelhamento de tela —
  "screen.list": {
    handler: async () => ({ screens: await listScreens() }),
  },
  "screen.capture": {
    handler: async (params) => captureScreen({
      sourceId: optionalString(params, "sourceId"),
      maxWidth: optionalInt(params, "maxWidth"),
      quality:  optionalInt(params, "quality"),
    }),
  },
  // `screen.capture` devolve o quadro e não guarda nada — é o espelho. Este salva um PNG
  // na Área de Trabalho e abre, que é o que "tirar um print" significa para quem pede.
  // O botão da aba Programas chamava `screen.capture` e jogava a imagem fora.
  "screen.screenshot": {
    handler: async (params) => ({ ok: true, message: await screenshot(optionalString(params, "filename")) }),
  },

  // — entrada remota (mouse e teclado) —
  // Não marcados como destrutivos: exigir biometria a cada movimento de cursor
  // tornaria o trackpad inutilizável. A trava fica na entrada da tela, no app.
  // Chamado quando a tela de trackpad abre: sobe o host e paga o custo de compilar
  // o C# (~480 ms, uma vez) antes do primeiro toque, em vez de durante.
  "input.ping": {
    handler: async () => {
      await inputHost.ping();
      return { ok: true };
    },
  },
  "input.move": {
    handler: async (params) => {
      await inputHost.move(requireNumber(params, "dx"), requireNumber(params, "dy"));
      return { ok: true };
    },
  },
  "input.click": {
    handler: async (params) => {
      await inputHost.click(requireButton(params));
      return { ok: true };
    },
  },
  "input.doubleClick": {
    handler: async (params) => {
      await inputHost.doubleClick(requireButton(params));
      return { ok: true };
    },
  },
  "input.buttonDown": {
    handler: async (params) => {
      await inputHost.buttonDown(requireButton(params));
      return { ok: true };
    },
  },
  "input.buttonUp": {
    handler: async (params) => {
      await inputHost.buttonUp(requireButton(params));
      return { ok: true };
    },
  },
  "input.scroll": {
    handler: async (params) => {
      await inputHost.scroll(requireNumber(params, "notches"));
      return { ok: true };
    },
  },
  "input.type": {
    handler: async (params) => {
      const text = requireString(params, "text");
      if (text.length > 5000) throw new RpcError(400, "texto longo demais (máx 5000 caracteres)");
      await inputHost.type(text);
      return { ok: true };
    },
  },
  // Fase 22: combinação por tecla virtual (Win+D, Ctrl+Shift+Esc) e rolagem horizontal.
  "input.combo": {
    handler: async (params) => {
      const keys = params["keys"];
      if (!Array.isArray(keys) || keys.length === 0 || keys.length > 8 || !keys.every(k => typeof k === "string")) {
        throw new RpcError(400, "keys deve ser uma lista de 1 a 8 nomes de tecla");
      }
      const vks = teclasParaVk(keys as string[]);
      if (!vks) throw new RpcError(400, "tecla desconhecida");
      await inputHost.keys(vks);
      return { ok: true };
    },
  },
  "input.hscroll": {
    handler: async (params) => {
      const amount = requireNumber(params, "amount");
      if (Math.abs(amount) > 100) throw new RpcError(400, "amount fora do intervalo (±100 marcas)");
      await inputHost.hwheel(Math.round(amount * 120));
      return { ok: true };
    },
  },
  "input.key": {
    handler: async (params) => {
      const sequence = requireString(params, "sequence");
      if (sequence.length > 200) throw new RpcError(400, "sequência longa demais");
      // Segurança (23.2): o host lê uma linha por comando — quebra de linha aqui injetava outro.
      if (/[ -]/.test(sequence)) throw new RpcError(400, "sequência com caractere de controle");
      await inputHost.key(sequence);
      return { ok: true };
    },
  },

  // — Spotify —
  "spotify.status": {
    handler: async () => ({ connected: spotify.isConnected() }),
  },
  "spotify.login": {
    // Abre o navegador NO PC. Pelo celular isso parece não fazer nada, então o app
    // precisa explicar que a autorização acontece na tela do computador.
    handler: async () => {
      spotify.beginLogin();
      return { ok: true, message: "Abri o login do Spotify no navegador do PC." };
    },
  },
  "spotify.logout": {
    handler: async () => {
      spotify.disconnect();
      return { ok: true };
    },
  },
  "spotify.nowPlaying": {
    handler: async () => ({ nowPlaying: await spotify.getNowPlaying() }),
  },
  "spotify.command": {
    handler: async (params) => {
      const op = requireEnum(params, "operation", ["play", "pause", "next", "previous"] as const);
      if (op === "play") await spotify.play();
      else if (op === "pause") await spotify.pause();
      else if (op === "next") await spotify.next();
      else await spotify.previous();
      return { ok: true };
    },
  },
  "spotify.volume": {
    handler: async (params) => {
      const percent = requireNumber(params, "percent");
      if (percent < 0 || percent > 100) throw new RpcError(400, "percent deve estar entre 0 e 100");
      await spotify.setVolume(percent);
      return { ok: true };
    },
  },
  "spotify.seek": {
    handler: async (params) => {
      await spotify.seek(requireNumber(params, "positionMs"));
      return { ok: true };
    },
  },
  "spotify.playSearch": {
    handler: async (params) => ({ playing: await spotify.playSearch(requireString(params, "query")) }),
  },
  "spotify.shuffle": {
    handler: async (params) => {
      const on = params["on"];
      if (typeof on !== "boolean") throw new RpcError(400, 'param "on" deve ser booleano');
      await spotify.setShuffle(on);
      return { ok: true };
    },
  },
  "spotify.repeat": {
    handler: async (params) => {
      await spotify.setRepeat(requireEnum(params, "state", ["off", "track", "context"] as const));
      return { ok: true };
    },
  },

  // — 25/11: notificações do celular —
  "notif.chave": { handler: async () => novaChave() },
  "notif.respondida": { handler: async (params) => { respostaFeita(requireString(params, "id"), params["ok"] === true); return { ok: true }; } },
  "notif.resumo": { handler: async () => ({ texto: await resumirNotificacoes(null) }) },
  "notif.apagar": { handler: async () => { apagarNotificacoes(); return { ok: true }; } },

  // — 23/11: gostos e sugestões de música —
  "gostos.get": { handler: async () => estadoDosGostos() },
  "gostos.artistas": { handler: async (params) => ({ artistas: await artistasDoEstilo(requireString(params, "estilo")) }) },
  "gostos.buscar": { handler: async (params) => ({ artistas: await procurarArtista(requireString(params, "q").slice(0, 80)) }) },
  "gostos.musicas": { handler: async () => ({ musicas: await musicasParaPerguntar() }) },
  "gostos.marcar": {
    handler: async (params) => {
      const tipo = requireEnum(params, "tipo", ["estilo", "artista", "musica"] as const);
      const v = params["valor"];
      if (v !== null && v !== 1 && v !== -1 && v !== 0) throw new RpcError(400, 'param "valor" deve ser 1, -1, 0 ou null');
      const valor = v as Valor | null;
      if (tipo === "estilo") marcarEstilo(requireString(params, "id"), valor);
      else if (tipo === "artista") marcarArtista(requireString(params, "nome"), valor);
      else marcarMusica(requireNumber(params, "musica"), requireString(params, "titulo"), requireString(params, "artista"), valor);
      return { ok: true, pronto: estadoDosGostos().pronto };
    },
  },
  "gostos.sugestoes": {
    handler: async (params) => {
      const m = optionalString(params, "momento") ?? "geral";
      return sugerir(MOMENTOS.find((x) => x === m) ?? "geral", params["refazer"] === true);
    },
  },
  "gostos.previa": { handler: async (params) => ({ url: await previaDaMusica(requireNumber(params, "musica")) }) },
  "musica.tocar": {
    // Do celular com `abre: true`, o que for para abrir lá volta em `abrir`.
    handler: async (params) => {
      const busca = `${requireString(params, "titulo")} ${optionalString(params, "artista") ?? ""}`.trim().slice(0, 200);
      const no = requireEnum(params, "no", ["pc", "celular"] as const);
      return comContexto("texto", async () => ({ fala: await tocarMusica(busca, null, no), abrir: aberturaDoPedido() ?? null }), undefined, params["abre"] === true ? "celular" : "pc", params["abre"] === true);
    },
  },
  "musica.passar": {
    handler: async (params) => {
      const para = requireEnum(params, "para", ["pc", "celular"] as const);
      return comContexto("texto", async () => ({ fala: await passarMusica(para), abrir: aberturaDoPedido() ?? null }), undefined, params["abre"] === true ? "celular" : "pc", params["abre"] === true);
    },
  },
  "musica.fila": { handler: async (params) => ({ total: await spotify.porNaFila(listaDeMusicas(params)) }) },
  // 21/12: as playlists dele (Academia do celular) e tocar uma no aparelho pedido.
  "musica.playlists": {
    handler: async () => {
      if (!spotify.isConnected()) return { conectado: false, playlists: [] };
      try { return { conectado: true, playlists: await spotify.minhasPlaylists() }; } catch (e) { throw new RpcError(502, (e as Error).message); }
    },
  },
  "musica.tocarPlaylist": {
    handler: async (params) => {
      const uri = requireString(params, "uri");
      if (!/^spotify:playlist:[A-Za-z0-9]{10,40}$/.test(uri)) throw new RpcError(400, "playlist inválida");
      const no = requireEnum(params, "no", ["pc", "celular"] as const);
      return { ok: await spotify.tocarNo(no, { contexto: uri }) };
    },
  },
  "musica.playlist": { handler: async (params) => spotify.criarPlaylist((optionalString(params, "nome") ?? "Sugestões da Ely").slice(0, 80), listaDeMusicas(params)) },

  // — visão e busca —
  "vision.ask": {
    handler: async (params) => {
      const imageBase64 = requireString(params, "imageBase64");
      // ~8 MB de base64. Acima disso a chamada estoura o limite do modelo de qualquer
      // jeito, e o erro daqui é mais claro que o da API.
      if (imageBase64.length > 8_000_000) throw new RpcError(400, "imagem grande demais");
      const question = optionalString(params, "question") ?? "";
      return { answer: await askAboutImage(imageBase64, question) };
    },
  },
  "vision.screen": {
    handler: async (params) => ({
      answer: await askAboutScreen(optionalString(params, "question") ?? ""),
    }),
  },
  "web.search": {
    // Fase 23: pedido por tela é texto (sem números por extenso) e devolve as fontes.
    handler: async (params) => comContexto("texto", async () => ({ answer: await searchWeb(requireString(params, "query")), fontes: fontesDoPedido() })),
  },

  /**
   * Endereços atuais do PC.
   *
   * Existe porque o celular só aprendia os endereços no momento do pareamento. Instalar
   * o túnel depois disso não adiantava nada: o app nunca ficava sabendo do endereço
   * novo e continuava só funcionando em casa, obrigando a reparear. Agora ele reconsulta
   * sempre que está conectado e absorve endereços novos sozinho.
   */
  /**
   * Em que pé está o ELYSIUM no PC (08/10): janela na tela, minimizada ou na bandeja, tela
   * bloqueada, há quanto tempo o PC está ligado e como terminou a sessão anterior.
   */
  "pc.estado": {
    handler: async () => ({ estado: estadoDoApp() }),
  },
  "pairing.endpoints": {
    handler: async () => {
      const endpoints = getAllLocalIPv4();
      return {
        endpoints: endpoints.map(e => e.address),
        // `tunnel` diz ao app se existe caminho de fora; sem nenhum, ele explica por
        // que só funciona em casa em vez de só falhar.
        hasTunnel: endpoints.some(e => e.tunnel),
        hostname: hostnameOf(),
        port: getConfig().serverPort ?? 4200,
        // Quantos clientes estão com o WebSocket aberto agora. O dashboard usa isto para
        // o orbe de conexão; ter token gravado não prova que o celular está por perto.
        conectados: clientesConectados(),
        // O celular usa na saudação (fase 13): o nome mora na config do PC, não no código.
        nome: (getConfig().nomeDoUsuario || "").trim(),
        // Fase 16: como a Ely chama o dono — a saudação do celular usa antes do nome.
        tratamento: (getConfig().tratamento ?? "").trim(),
        // Bloco 128: a faixa do celular só fala em Tailscale se o dono ligou o acesso remoto.
        acessoRemoto: Boolean(getConfig().acessoRemotoNaSaude),
      };
    },
  },

  // — conversas (sincronização com o celular) —
  // O PC é a autoridade: o app manda o que mudou e depois adota a lista devolvida
  // por `chat.list`. Sem um lado mandando, cada um devolveria ao outro o que ele
  // acabou de podar.
  // 🔴 `deleted` VAI JUNTO DA LISTA, e não numa chamada própria. O celular precisa das
  // duas metades no mesmo instante: o que existe e o que deixou de existir. Em duas
  // chamadas haveria uma janela em que ele adotaria a lista sem saber das exclusões.
  // Um app antigo simplesmente ignora o campo — o contrato continua compatível.
  "chat.list": {
    handler: async () => ({ sessions: listChatSessions(), deleted: listDeletedChatIds() }),
  },
  // O celular confirma que apagou a cópia dele. Só aqui a lápide do PC sai: limpar antes
  // deixaria a exclusão sem registro num aparelho que ainda tem a conversa, e o próximo
  // `chat.save` a ressuscitaria.
  "chat.ackDeleted": {
    handler: async (params) => ({ cleared: clearDeletedChats(requireIdList(params, "ids")) }),
  },
  "chat.rename": {
    handler: async (params) => ({
      session: renameChatSession(requireString(params, "id"), requireString(params, "title")),
    }),
  },
  "chat.get": {
    handler: async (params) => ({ session: getChatSession(requireString(params, "id")) }),
  },
  "chat.save": {
    handler: async (params) => {
      const raw = params["session"];
      if (!raw || typeof raw !== "object") {
        throw new RpcError(400, 'param "session" é obrigatório e deve ser um objeto');
      }
      const s = raw as Partial<ChatSession>;
      if (typeof s.id !== "string" || !s.id) throw new RpcError(400, "session.id é obrigatório");
      if (!Array.isArray(s.messages)) throw new RpcError(400, "session.messages deve ser uma lista");
      if (s.messages.length > 500) throw new RpcError(400, "conversa longa demais (máx 500 mensagens)");

      return {
        session: mergeChatSession({
          id: s.id,
          title: typeof s.title === "string" ? s.title : "",
          createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
          updatedAt: typeof s.updatedAt === "number" ? s.updatedAt : Date.now(),
          favorite: !!s.favorite,
          // 31/10: a versão que vence aqui veio do celular — o PC oferece "Continuar do celular".
          aparelho: "celular",
          messages: s.messages as ChatSession["messages"],
        }),
      };
    },
  },
  "chat.favorite": {
    handler: async (params) => ({ favorite: toggleChatFavorite(requireString(params, "id")) }),
  },
  // 08/10: apagar conversa, memória, tarefa e comando de IA também pede confirmação — no
  // celular a pergunta já existia na tela; no PC o diálogo do rpcBridge passa a valer.
  "chat.delete": {
    destructive: true,
    handler: async (params) => ({ deleted: deleteChatSession(requireString(params, "id")) }),
  },


  // — conversas do lado PC (a Caixa) —
  //
  // Mesmo desenho das conversas da IA logo acima: o celular empurra o que mudou, o PC
  // aplica a retencao e devolve a lista, o celular adota o resultado. O que muda e que
  // aqui as MENSAGENS ja moram no PC (elas chegam pelo POST /api/mailbox/messages);
  // o que sincroniza e so a metade de metadados das conversas.
  "mailbox.sessions.list": {
    handler: async () => ({
      sessions: listMailboxSessions(),
      deleted: listDeletedMailboxSessionIds(),
    }),
  },
  "mailbox.sessions.ackDeleted": {
    handler: async (params) => ({
      cleared: clearDeletedMailboxSessions(requireIdList(params, "ids")),
    }),
  },
  "mailbox.sessions.create": {
    handler: async (params) => ({ session: createMailboxSession(optionalString(params, "title")) }),
  },
  "mailbox.sessions.rename": {
    handler: async (params) => ({
      session: renameMailboxSession(requireString(params, "id"), requireString(params, "title")),
    }),
  },
  "mailbox.sessions.favorite": {
    handler: async (params) => ({ favorite: toggleMailboxSessionFavorite(requireString(params, "id")) }),
  },
  "mailbox.sessions.open": {
    handler: async (params) => ({ ok: setActiveMailboxSession(requireString(params, "id")) }),
  },
  "mailbox.sessions.save": {
    handler: async (params) => {
      const raw = params["session"];
      if (!raw || typeof raw !== "object") {
        throw new RpcError(400, 'param "session" e obrigatorio e deve ser um objeto');
      }
      const s = raw as Partial<MailboxSession>;
      if (typeof s.id !== "string" || !s.id) throw new RpcError(400, "session.id e obrigatorio");
      if (s.title !== undefined && typeof s.title !== "string") {
        throw new RpcError(400, "session.title deve ser uma string");
      }
      return {
        session: mergeMailboxSession({
          id: s.id,
          title: typeof s.title === "string" ? s.title.slice(0, 60) : "",
          createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
          updatedAt: typeof s.updatedAt === "number" ? s.updatedAt : Date.now(),
          favorite: !!s.favorite,
        }),
      };
    },
  },
  // 🔴 DESTRUTIVOS. Apagar conversa leva junto os recados e os anexos em disco, e nao
  // tem desfazer — entra na mesma trava dos outros destrutivos (header X-Elysium-Confirm,
  // biometria validada no celular). O §16 registrava a falta deste DELETE como C15.
  "mailbox.sessions.delete": {
    destructive: true,
    handler: async (params) => ({ deleted: deleteMailboxSession(requireString(params, "id")) }),
  },
  "mailbox.messages.delete": {
    destructive: true,
    handler: async (params) => ({ deleted: deleteMailboxMessage(requireString(params, "id")) }),
  },
  // — memória de longo prazo —
  "memory.list": {
    handler: async () => ({ facts: listFacts() }),
  },
  "memory.add": {
    handler: async (params) => {
      const { fact, created, antes } = addFact(requireString(params, "text"));
      return { fact, created, antes };
    },
  },
  "memory.edit": {
    handler: async (params) => {
      const f = editFact(requireString(params, "id"), requireString(params, "text"));
      if (!f) throw new RpcError(404, "fato não encontrado");
      return { fact: f };
    },
  },
  "memory.remove": {
    destructive: true,
    handler: async (params) => ({ removed: removeFactById(requireString(params, "id")) }),
  },

  // — sugestões da tela Início —
  //
  // Um método só, e ele serve os dois lados: o dashboard e o celular recebem exatamente
  // as mesmas bolhas, sorteadas no mesmo lugar. Fosse cada lado montar as suas, seriam
  // duas heurísticas para manter em par.
  "suggestions.list": {
    handler: async () => ({ suggestions: await listarSugestoes() }),
  },
  // 22/12: o que só o PC sabe para o palco da Início do celular (o resto o celular já tem).
  "inicio.agora": {
    handler: async () => ({ telaCheiaDesde: await jogandoDesde() }),
  },

  // — perguntas de partida do chat —
  //
  // Sorteadas no mesmo lugar que as do desktop. Fosse cada lado montar as suas, seriam
  // duas heurísticas de frequência para manter em par — e só o desktop vê o que você
  // pergunta, porque é ele que fala com o cérebro.
  "chat.starters": {
    handler: async () => ({ starters: bolhasDoChat(4) }),
  },

  // — clima —
  "weather.now": {
    handler: async () => {
      const clima = await climaAgora();
      // O motivo vai junto para o card distinguir "você não definiu a cidade" de "a
      // consulta falhou" — duas situações com soluções bem diferentes.
      return clima ?? { erro: motivoDaFalha() ?? "sem-cidade" };
    },
  },
  // 22/12: o lugar de agora e os salvos; trocar num aparelho troca no outro.
  "clima.lugares": { handler: async () => lugaresDoClima() },
  "clima.lugares.guardar": {
    handler: async (params) => {
      const patch = mudarLugares(params);
      if (aplicadorDeConfig) await aplicadorDeConfig(patch);
      else { setOverride(patchDeConfigSeguro(patch)); limparCacheClima(); }
      return lugaresDoClima();
    },
  },

  // — presets —
  //
  // O `presetsStore` existia desde o início e nunca foi exposto aqui. Sem isto, a tela de
  // presets do celular só tinha um caminho: montar a frase "executa o preset X" e mandar
  // para o LLM em /api/command — lento e não-determinístico para um comando já conhecido.
  "presets.list": {
    handler: async () => ({
      presets: Object.entries(getAllPresets()).map(([name, p]) => ({
        name, description: p.description, icon: p.icon, actions: p.actions.length,
      })),
    }),
  },
  "presets.run": {
    handler: async (params) => {
      const nome = requireString(params, "name");
      const preset = getPreset(nome);
      if (!preset) throw new RpcError(404, `não encontrei o preset "${nome}"`);
      const reply = await runPreset(nome);
      return { ran: findPresetKey(nome), reply };
    },
  },
  "presets.save": {
    handler: async (params, ctx) => {
      const nome = requireString(params, "name");
      const acoes = params?.actions;
      if (!Array.isArray(acoes) || !acoes.length) {
        throw new RpcError(400, 'param "actions" deve ser uma lista não vazia');
      }
      validarAcoesDePreset(acoes, ctx.confirmed);
      savePreset(nome, {
        description: optionalString(params, "description") ?? nome,
        icon: optionalString(params, "icon"),
        actions: acoes as never,
      });
      return { saved: nome };
    },
  },
  "presets.delete": {
    destructive: true,
    handler: async (params) => {
      const chave = findPresetKey(requireString(params, "name"));
      if (!chave) throw new RpcError(404, "preset não encontrado");
      deletePresetByKey(chave);
      return { deleted: chave };
    },
  },

  // — lembretes —
  "reminders.list": {
    handler: async () => ({ reminders: listAll() }),
  },
  "reminders.create": {
    handler: async (params) => {
      const text = requireString(params, "text");
      const dueAt = requireNumber(params, "dueAt");
      const kind = (optionalString(params, "kind") ?? "once") as ReminderKind;
      if (kind !== "once" && kind !== "weekly") {
        throw new RpcError(400, 'param "kind" deve ser once ou weekly');
      }
      if (kind === "once" && dueAt <= Date.now()) {
        throw new RpcError(400, "dueAt já passou");
      }
      // De uma vez: o mesmo planejador da voz e do Hoje (véspera para compromisso, tarefa na
      // lista) — antes este caminho criava só o aviso cru (08/10).
      if (kind === "once") {
        const d = new Date(dueAt);
        const p = (n: number) => String(n).padStart(2, "0");
        const r = criarLembreteComTarefa(text, `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`, false, false, { usarPedido: false });
        if (!r.ok) throw new RpcError(400, r.mensagem);
        const ids = r.tarefa?.lembreteIds ?? [];
        const principal = listAll().find(x => x.id === ids[ids.length - 1]);
        return { reminder: principal ?? null, mensagem: r.mensagem };
      }
      const reminder = createReminder({
        text,
        dueAt,
        kind,
        weekday: kind === "weekly" ? new Date(dueAt).getDay() : undefined,
      });
      return { reminder };
    },
  },
  "reminders.cancel": {
    handler: async (params) => {
      const id = requireString(params, "id");
      const cancelled = cancelReminder(id);
      if (cancelled) desvincularLembrete(id);
      return { cancelled };
    },
  },

  // — rotinas (automações agendadas) e entregas para o celular — bloco 68 —
  "rotinas.list": {
    handler: async () => ({
      rotinas: listarRotinas().map(r => ({ ...r, proxima: proximoDisparo(r), quando: descreverGatilho(r) })),
      // Os gatilhos possíveis, com rótulo, para o formulário do celular não hardcodar.
      eventos: Object.entries(ROTULO_EVENTO).map(([id, rotulo]) => ({ id, rotulo })),
    }),
  },
  "rotinas.save": {
    handler: async (params, ctx) => {
      // Rotina que desliga/reinicia o PC roda sozinha depois, sem ninguém olhando: criar uma
      // pede a mesma confirmação de desligar agora (08/10).
      if (TEXTO_DESTRUTIVO.test(requireString(params, "texto")) && !ctx.confirmed) {
        throw new RpcError(403, "rotina que desliga, reinicia ou apaga exige confirmação (header X-Elysium-Confirm)");
      }
      const dias = Array.isArray(params.dias) ? (params.dias as unknown[]).map(Number) : [];
      const entregar = Array.isArray(params.entregar) ? (params.entregar as string[]) : ["pc", "celular"];
      const rotina = salvarRotina({
        id: optionalString(params, "id"),
        nome: requireString(params, "nome"),
        texto: requireString(params, "texto"),
        hora: requireString(params, "hora"),
        dias,
        entregar: entregar as Rotina["entregar"],
        falar: params.falar === true,
        ativa: typeof params.ativa === "boolean" ? params.ativa : undefined,
        gatilho: params.gatilho as Rotina["gatilho"],
        condicao: optionalString(params, "condicao"),
      });
      return { rotina: { ...rotina, proxima: proximoDisparo(rotina), quando: descreverGatilho(rotina) } };
    },
  },
  // 31/10: telas salvas (telasSalvas.ts) — guardar uma tela com o estado e reabrir no PC ou no celular.
  "telas.salvas.listar": { handler: async () => ({ telas: listarTelasSalvas() }) },
  "telas.salvas.obter": {
    handler: async (params) => {
      const t = obterTelaSalva(requireString(params, "id"));
      if (!t) throw new RpcError(404, "tela não encontrada");
      return { tela: t };
    },
  },
  "telas.salvas.salvar": {
    handler: async (params) => {
      const programa = requireString(params, "programa");
      if (programa.length > 60_000) throw new RpcError(400, "tela grande demais");
      const estado = params.estado && typeof params.estado === "object" ? params.estado as Record<string, unknown> : undefined;
      const t = salvarTela(programa, estado, optionalString(params, "titulo"));
      return { tela: { id: t.id, titulo: t.titulo, em: t.em } };
    },
  },
  "telas.salvas.estado": {
    handler: async (params) => {
      const estado = params.estado && typeof params.estado === "object" ? params.estado as Record<string, unknown> : null;
      if (!estado) throw new RpcError(400, "estado ausente");
      return { ok: atualizarEstadoSalvo(requireString(params, "id"), estado) };
    },
  },
  "telas.salvas.apagar": {
    handler: async (params) => ({ deleted: apagarTelaSalva(requireString(params, "id")) }),
  },
  "telas.salvas.mandar": {
    // Avisa o celular (notificação + fila de entregas): a tela fica no Hoje → Telas salvas.
    handler: async (params) => {
      const t = obterTelaSalva(requireString(params, "id"));
      if (!t) throw new RpcError(404, "tela não encontrada");
      broadcastNotify(enfileirarEntrega({ tipo: "aviso", titulo: "Tela do PC", corpo: `“${t.titulo}” está no Hoje → Telas salvas.`, ref: `tela:${t.id}` }));
      return { ok: true };
    },
  },
  // 31/10: rotinas aprendidas (padroes.ts) — a oferta do Início e do Hoje.
  // 31/10: a porta TLS e a impressão do certificado, assinadas com o token (o celular fixa e passa
  // a usar https/wss). null = o servidor seguro não subiu.
  "tls.info": { handler: async (_p, ctx) => ({ tls: infoTls(ctx.aparelho?.token) }) },
  // — 25/11: Modo Mesa (o celular como central de controle ao lado do PC) —
  "mesa.estado": { handler: async () => ({ estado: await estadoParaOCelular() }) },
  "midia.comando": {
    handler: async (params) => ({ ok: await comandoDeMidia(requireEnum(params, "operation", ["alternar", "proxima", "anterior"] as const)) }),
  },
  "midia.pular": { handler: async (params) => ({ ok: await pularPara(requireNumber(params, "segundos")) }) },
  "saida.listar": { handler: async () => ({ saidas: await listarSaidas() }) },
  "saida.usar": { handler: async (params) => ({ ok: await usarSaida(requireString(params, "id")) }) },
  "microfone.mudo": {
    handler: async (params) => {
      if (typeof params["mudo"] !== "boolean") throw new RpcError(400, "mudo (true/false) é obrigatório");
      await mudarMicrofone(params["mudo"]);
      return { ok: true };
    },
  },
  "mesa.atalhos": { handler: async () => ({ atalhos: lerAtalhos(), padrao: ATALHOS_PADRAO }) },
  "mesa.atalhos.salvar": { handler: async (params) => ({ atalhos: salvarAtalhos(params["atalhos"]) }) },
  "mesa.por": {
    // "Pôr no PC": música ou vídeo pelo nome, no Spotify (ou no YouTube, se pedir).
    handler: async (params) => {
      const texto = requireString(params, "texto").trim().slice(0, 200);
      const onde = params["onde"] === "youtube" ? "youtube" : null;
      const fala = await comContexto("texto", () => tocarMusica(texto, onde, "pc", undefined, texto), undefined, "pc", false);
      if (onde) void focarNavegador(/youtube/i).catch(() => {});
      return { fala };
    },
  },
  "mesa.abrir": {
    handler: async (params) => {
      const url = requireString(params, "url");
      if (!/^https?:\/\/[^\s]+$/i.test(url) || url.length > 500) throw new RpcError(400, "só link http(s)");
      const fala = await openUrl(url);
      void focarNavegador(/youtube\./i.test(url) ? /youtube/i : undefined).catch(() => {});
      return { fala };
    },
  },
  "midia.telaCheia": {
    // O "f" do YouTube: traz a janela dele para a frente e aperta. Sem YouTube aberto, não aperta nada.
    handler: async () => {
      const yt = escolherNavegador(await listarJanelas(), /youtube/i);
      if (!yt || !/youtube/i.test(yt.titulo)) throw new RpcError(404, "Não achei o YouTube aberto no PC.");
      if (!yt.emFoco) { await controlarJanela(yt.hwnd, "focar"); await new Promise((r) => setTimeout(r, 200)); }
      await inputHost.keys(teclasParaVk(["f"]) ?? []);
      return { ok: true };
    },
  },

  // — 25/11: usar fora de casa (ponte) e um token por aparelho —
  "ponte.info": { handler: async () => ({ ponte: infoDaPonte() }) },
  "aparelho.adotar": {
    handler: async (params, ctx) => {
      if (!ctx.aparelho) throw new RpcError(400, "só para um celular pareado");
      return adotar(ctx.aparelho.id, typeof params["nome"] === "string" ? params["nome"] : "");
    },
  },
  "padroes.listar": {
    handler: async () => ({ padroes: padroesParaOferecer().map(p => ({ ...p, texto: textoDaOferta(p) })) }),
  },
  "padroes.aceitar": {
    handler: async (params) => {
      const r = aceitarPadrao(requireString(params, "chave"));
      if (!r) throw new RpcError(404, "esse padrão não existe mais");
      return { rotina: { ...r, proxima: proximoDisparo(r), quando: descreverGatilho(r) } };
    },
  },
  "padroes.silenciar": {
    handler: async (params) => { silenciarPadrao(requireString(params, "chave")); return { ok: true }; },
  },
  "rotinas.delete": {
    destructive: true,
    handler: async (params) => ({ deleted: apagarRotina(requireString(params, "id")) }),
  },
  "rotinas.toggle": {
    handler: async (params) => {
      const r = alternarRotina(requireString(params, "id"), typeof params.ativa === "boolean" ? params.ativa : undefined);
      if (!r) throw new RpcError(404, "rotina não encontrada");
      return { rotina: { ...r, proxima: proximoDisparo(r), quando: descreverGatilho(r) } };
    },
  },
  "rotinas.run": {
    // "Rodar agora" pula a condição: quem clica quer ver o resultado.
    handler: async (params) => ({ resultado: await executarRotina(requireString(params, "id"), { forcar: true }) }),
  },
  "notify.pending": {
    handler: async () => ({ entregas: entregasPendentes() }),
  },
  "notify.history": {
    handler: async () => ({ entregas: historicoEntregas().slice(0, 40) }),
  },
  "notify.ack": {
    handler: async (params) => {
      const ids = Array.isArray(params.ids) ? (params.ids as unknown[]).map(String) : [];
      return { acked: confirmarEntregas(ids) };
    },
  },

  // — notificações push —
  "push.register": {
    handler: async (params) => ({ added: registerToken(requireString(params, "token")) }),
  },
  "push.unregister": {
    handler: async (params) => ({ removed: unregisterToken(requireString(params, "token")) }),
  },
  "push.getPrefs": {
    handler: async () => {
      // Os tokens não voltam: são identificadores de aparelho e o app não precisa
      // deles de volta pra desenhar a tela de preferências.
      const { tokens, ...rest } = getPushPrefs();
      return { ...rest, deviceCount: tokens.length };
    },
  },
  "push.setPrefs": {
    handler: async (params) => {
      const muted = params["muted"];
      if (muted !== undefined) {
        const allowed: PushCategory[] = ["reminder", "anomaly", "mailbox", "pc"];
        if (!Array.isArray(muted) || muted.some(m => !allowed.includes(m as PushCategory))) {
          throw new RpcError(400, `param "muted" deve ser uma lista de: ${allowed.join(", ")}`);
        }
      }
      const next = setPushPrefs({
        muted: muted as PushCategory[] | undefined,
        quietFrom: optionalInt(params, "quietFrom"),
        quietTo: optionalInt(params, "quietTo"),
      });
      const { tokens, ...rest } = next;
      return { ...rest, deviceCount: tokens.length };
    },
  },

  // Janelas, uma por uma (bloco 87). `window.control` não é destrutivo: "fechar" é o X da
  // janela (WM_CLOSE) — o programa pergunta se quer salvar — e não matar o processo.
  "window.list": {
    handler: async () => ({ janelas: await listarJanelas() }),
  },
  "window.control": {
    handler: async (params) => {
      const hwnd = requireString(params, "hwnd");
      if (!/^\d{1,20}$/.test(hwnd)) throw new RpcError(400, "hwnd inválido");
      const operacao = requireEnum(params, "operacao", ["focar", "minimizar", "maximizar", "restaurar", "fechar", "so_esta"] as const);
      return { ok: true, message: await controlarJanela(hwnd, operacao) };
    },
  },
  // O que há de novo nas releases (bloco 95). O celular compara `celular.versao` com a
  // versão nativa dele e, se for mais nova, baixa por GET /api/update/apk. Sem caminhos de
  // arquivo: o celular não tem o que fazer com eles.
  "update.status": {
    handler: async (params) => {
      // 27/11: o celular conta a versão nativa dele — o PC não guarda APK que ele já tem.
      if (typeof params["versaoNativa"] === "string") registrarVersaoDoCelular({ versao: params["versaoNativa"], versionCode: typeof params["versionCode"] === "number" ? params["versionCode"] : undefined });
      if (params["verificar"] === true) await verificarAtualizacoes();
      // `aguardar`: só para diagnóstico e teste — espera o download terminar antes de responder.
      if (params["aguardar"] === true) await aguardarDownloads();
      const e = estadoAtualizacao();
      const resumo = (x?: { versao: string; notas: string; publicadaEm: string; tamanho: number; pronto: boolean; progresso: number; versionCode?: number }) =>
        x ? { versao: x.versao, notas: x.notas, publicadaEm: x.publicadaEm, tamanho: x.tamanho, pronto: x.pronto, progresso: x.progresso, versionCode: x.versionCode } : null;
      // `semToken` vai junto (07/10): sem ele o celular dizia "versão mais nova" quando o PC
      // nem conseguia perguntar ao GitHub.
      return { pc: e.atual, verificadoEm: e.verificadoEm ?? null, erro: e.erro ?? null, semToken: !!e.semToken, desktop: resumo(e.desktop), celular: resumo(e.celular) };
    },
  },
  // Armazenamento (fase 12): o que ocupa o disco e o que dá para liberar sem risco.
  "storage.info": {
    handler: async (params) => lerArmazenamento(params["forcar"] === true),
  },
  // Esvaziar a Lixeira e limpar a pasta temporária não têm desfazer: destrutivo.
  "storage.clean": {
    destructive: true,
    handler: async (params) => {
      const alvo = requireEnum<AlvoLimpeza>(params, "alvo", ["lixeira", "temp"]);
      return limpar(alvo);
    },
  },
  "storage.open": {
    handler: async (params) => {
      const alvo = requireEnum<AlvoAbrir>(params, "alvo", ["downloads", "temp", "limpeza", "configuracoes", "arquivo"]);
      const nome = typeof params["nome"] === "string" ? params["nome"] : undefined;
      return abrirNoPc(alvo, nome);
    },
  },
  // Instalar no PC a versão já baixada, do celular (bloco 95). Destrutivo: fecha o app por
  // alguns segundos e derruba o que estiver em curso — passa pela biometria como desligar.
  "update.install": {
    destructive: true,
    handler: async () => instalarAtualizacaoDesktop(),
  },
  // 24/12: o Lume pelo celular. O pedido volta na hora; o andamento sai em lume.estado.
  "lume.pedir": {
    destructive: true,
    handler: async (p) => {
      const pedido = String((p as { pedido?: unknown })?.pedido ?? "").trim();
      if (!pedido) throw new RpcError(400, "Faltou dizer o que fazer.");
      // `decidir`: ele falou com o próprio Lume, que entende, conversa ou faz.
      void ((p as { decidir?: unknown }).decidir === true ? lume().atender(pedido.slice(0, 2000)) : lume().usar(pedido.slice(0, 2000), true)).catch((e) => console.error("[lume]", e));
      return { ok: true, lume: true };
    },
  },
  // O Lume nos apps do celular: o app começa a tarefa e volta para buscar cada ordem.
  "lume.celular": { destructive: true, handler: async (p) => lume().celular((p ?? {}) as Record<string, unknown>) },
  // A bolota do celular grava lá e transcreve aqui, igual ao Chat.
  "lume.ouvir": {
    destructive: true,
    handler: async (p) => {
      const audio = requireString(p, "audioBase64");
      if (audio.length > 6_000_000) throw new RpcError(400, "áudio grande demais");
      return { texto: await transcribe(new Uint8Array(Buffer.from(audio, "base64")), nomesParaOLume()) };
    },
  },
  "lume.estado": { handler: async () => lume().estado() },
  // 26/12: os botões da tela do PC na mão dele, sem IA; e parar o que está sendo vigiado.
  "lume.tela": { handler: async () => lume().tela() },
  // 01/01: a tela do PC na conversa ao vivo do celular. Espera mudar; no máximo uma imagem por segundo.
  "lume.olhar": { handler: async (p) => ({ olhada: await lume().olhar((p as { fechar?: unknown } | undefined)?.fechar === true) }) },
  "lume.tocar": {
    destructive: true,
    handler: async (p) => {
      const o = (p ?? {}) as { nome?: unknown; x?: unknown; y?: unknown };
      if (typeof o.nome !== "string" || !o.nome.trim() || typeof o.x !== "number" || typeof o.y !== "number") throw new RpcError(400, "Faltou dizer qual botão.");
      return lume().tocar(o.nome.slice(0, 90), o.x, o.y);
    },
  },
  "lume.vigia": { handler: async (p) => { const id = (p as { parar?: unknown } | undefined)?.parar; return { ok: lume().pararDeVigiar(typeof id === "string" && id ? id : undefined) }; } },
  "lume.parar": { handler: async (p) => { lume().parar((p ?? {}) as { id?: unknown; motivo?: unknown }); return { ok: true }; } },
  "lume.recado": { destructive: true, handler: async (p) => ({ ok: lume().recado(String((p as { texto?: unknown })?.texto ?? "").trim().slice(0, 1000)) }) },
  "lume.responder": { destructive: true, handler: async (p) => ({ ok: lume().responder((p as { sim?: unknown })?.sim === true) }) },
  "lume.ajustes": { destructive: true, handler: async (p) => lume().ajustes(p && typeof p === "object" && Object.keys(p).length ? p as Record<string, unknown> : undefined) },
  "lume.tarefas": { destructive: true, handler: async (p) => lume().tarefas(p && typeof p === "object" && Object.keys(p).length ? p : undefined) },
  "lume.caminhos": { destructive: true, handler: async (p) => lume().caminhos((p as { apagar?: unknown } | undefined)?.apagar !== undefined ? { apagar: (p as { apagar: unknown }).apagar } : undefined) },
  "lume.sugestoes": {
    handler: async (p) => {
      const q = (p ?? {}) as { processo?: unknown; titulo?: unknown };
      return lume().sugestoes(typeof q.processo === "string" && q.processo ? { processo: q.processo.slice(0, 120), titulo: typeof q.titulo === "string" ? q.titulo.slice(0, 120) : "" } : undefined);
    },
  },
  "lume.dados": { destructive: true, handler: async (p) => lume().dados((p as { ficha?: unknown } | undefined)?.ficha) },
  // A bateria do Lume em telas de mentira (não mexe no mouse): começa e depois se lê o resultado.
  "lume.provas": {
    handler: async (p) => {
      const o = (p ?? {}) as { comecar?: boolean; nomes?: string[]; grupo?: string; jogos?: boolean; modelo?: string; local?: boolean; celular?: boolean };
      const { andamentoDasProvas, comecarProvas } = await import("./lume/provas");
      if (o.comecar) comecarProvas({ jogos: o.jogos === true, nomes: Array.isArray(o.nomes) ? o.nomes.map(String) : undefined, grupo: o.grupo ? String(o.grupo) : undefined, modelo: o.modelo ? String(o.modelo) : undefined, local: o.local === true, celular: o.celular === true });
      return andamentoDasProvas();
    },
  },
  // Modo foco (fase 12). Começar não é destrutivo: com `fechar`, quem fecha é o foco, e a
  // escolha foi feita por quem começou.
  "foco.status": {
    handler: async () => estadoFoco(),
  },
  "foco.start": {
    handler: async (params) => {
      const minutos = params["minutos"];
      if (typeof minutos !== "number") throw new RpcError(400, "minutos (número) é obrigatório");
      const apps = Array.isArray(params["apps"]) ? (params["apps"] as unknown[]).filter((x): x is string => typeof x === "string") : undefined;
      try { return await comecarFoco({ minutos, apps, fechar: params["fechar"] === true }); }
      catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "foco.stop": {
    handler: async () => pararFoco(),
  },
  "foco.lista": {
    handler: async (params) => {
      if (!Array.isArray(params["apps"])) throw new RpcError(400, "apps (lista de nomes) é obrigatório");
      return { apps: salvarListaFoco((params["apps"] as unknown[]).filter((x): x is string => typeof x === "string")) };
    },
  },
  // Google Agenda, só leitura (bloco 120). Conectar a conta é só no PC (abre o navegador lá).
  "agenda.status": {
    handler: async () => estadoAgenda(),
  },
  "agenda.dia": {
    handler: async (params) => {
      const quando = requireEnum<"hoje" | "amanha">(params, "quando", ["hoje", "amanha"]);
      try { return { eventos: await eventosDoDia(quando === "hoje" ? 0 : 1), frase: await agendaFalada(quando) }; }
      catch (e) { throw new RpcError(502, e instanceof Error ? e.message : String(e)); }
    },
  },
  // 24/12: os avisos do sistema da Início (processo que pesa, CPU alta), também no celular.
  "system.avisos": {
    handler: async () => ({ avisos: getInsights() }),
  },
  // ETEC (20/12): Classroom + NSA. Nada roda sozinho; "atualizar" é o botão/pedido dele.
  "escola.status": {
    handler: async () => {
      const agora = Date.now();
      const { atividades, lidoEm } = classroomGuardado();
      const pendentes = atividades.filter((a) => a.tipo === "atividade" && !a.entregue).sort((a, b) => (a.prazo ?? Infinity) - (b.prazo ?? Infinity))
        .slice(0, 8).map((a) => ({ materia: a.materia, titulo: a.titulo, prazo: a.prazo ?? null, quando: a.prazo ? quando(a.prazo, agora) : "sem prazo", link: a.link, atrasada: Boolean(a.atrasada) }));
      const nsa = nsaGuardado();
      return {
        classroom: { ...estadoClassroom(), lidoEm, pendentes },
        nsa: { ...estadoNsa(), materias: (nsa?.materias ?? []).map((m) => ({ ...m, cabem: faltasQueCabem(m) })), avisos: nsa?.avisos ?? [] },
      };
    },
  },
  "escola.atualizar": {
    handler: async () => {
      const [c, n] = await Promise.allSettled([
        estadoClassroom().conectado ? atualizarClassroom() : Promise.reject(new Error("Classroom não conectado")),
        estadoNsa().entrou ? lerNsa() : Promise.reject(new Error("falta entrar no NSA")),
      ]);
      const erro = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? (r.reason instanceof Error ? r.reason.message : String(r.reason)) : null);
      return { classroom: c.status === "fulfilled" ? { novas: c.value.novas, planoId: c.value.planoId } : null, nsa: n.status === "fulfilled" ? { lidoEm: n.value.lidoEm } : null, erroClassroom: erro(c), erroNsa: erro(n) };
    },
  },
  "escola.entrarNsa": { handler: async () => entrarNoNsa() },
  "escola.sairNsa": { handler: async () => { await sairDoNsa(); return { ok: true }; } },
  "escola.enderecoNsa": {
    handler: async (params) => {
      try { return { endereco: definirEnderecoNsa(requireString(params, "endereco")) }; }
      catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  // Listas compartilhadas (bloco 135).
  "listas.list": { handler: async () => ({ listas: listarListas() }) },
  "listas.add": {
    handler: async (params) => {
      const itens = Array.isArray(params["itens"]) ? (params["itens"] as unknown[]).filter((x): x is string => typeof x === "string") : separarItens(requireString(params, "texto"));
      if (!itens.length) throw new RpcError(400, "nada para pôr na lista");
      // Chegou de novo (a resposta tinha se perdido): não põe outra vez o que ele já tirou aqui.
      const ja = idDoNascido(params["tempId"]);
      if (ja) {
        const lista = listarListas().find((l) => l.id === ja);
        if (!lista) throw new RpcError(404, "lista não existe");
        return { lista, adicionados: [], repetidos: itens };
      }
      const r = adicionarNaLista(typeof params["lista"] === "string" ? params["lista"] : "compras", itens.slice(0, 30), horaDaMudanca(params["em"]));
      anotarNascido(params["tempId"], r.lista.id);
      return { lista: r.lista, adicionados: r.adicionados, repetidos: r.repetidos };
    },
  },
  "listas.toggle": {
    handler: async (params) => {
      const atual = listarListas().find((x) => x.id === params["listaId"]);
      if (atual && mudouDepois(atual.itens.find((i) => i.id === params["itemId"])?.mudouEm, params["em"])) return { lista: atual, ignorado: true };
      const l = alternarItem(requireString(params, "listaId"), requireString(params, "itemId"), params["feito"] === true, horaDaMudanca(params["em"]));
      if (!l) throw new RpcError(404, "lista ou item não existe");
      return { lista: l };
    },
  },
  "listas.remove": {
    handler: async (params) => {
      const atual = listarListas().find((x) => x.id === params["listaId"]);
      if (atual && mudouDepois(atual.itens.find((i) => i.id === params["itemId"])?.mudouEm, params["em"])) return { lista: atual, ignorado: true };
      const l = removerItem(requireString(params, "listaId"), requireString(params, "itemId"));
      if (!l) throw new RpcError(404, "lista não existe");
      return { lista: l };
    },
  },
  "listas.clearDone": { handler: async (params) => ({ removidos: limparFeitos(requireString(params, "lista")) }) },
  "listas.delete": { destructive: true, handler: async (params) => ({ ok: apagarLista(requireString(params, "listaId")) }) },
  // Tarefas (fase 17): os lembretes viram lista de afazeres, com ressalva ao concluir.
  // 01/12: planos — rotina, lista e lembrete num lugar só (services/planos.ts).
  // 01/12: "o que a Ely notou" (services/presenca.ts) — a aba Hoje mostra; dispensar some.
  // 21/12: o controle da Ely puxar conversa (quantas por dia, sobre o quê, gostei / não gostei).
  "iniciativas.get": { handler: async () => ({ controle: (await import("./iniciativa")).controleDosAvisos() }) },
  "iniciativas.salvar": {
    handler: async (params) => {
      const { controleDosAvisos, esquecerAprendido, ligarTipo, limparAssuntos, MAX_POR_DIA } = await import("./iniciativa");
      if (params["esquecerAprendido"] === true) esquecerAprendido();
      const patch: Partial<AppConfig> = {};
      if (params["porDia"] !== undefined) {
        const n = Number(params["porDia"]);
        if (!Number.isInteger(n) || n < 0 || n > MAX_POR_DIA) throw new RpcError(400, "valor inválido");
        patch.iniciativasPorDia = n;
      }
      if (params["semAssuntos"] !== undefined) patch.iniciativasSemAssuntos = limparAssuntos(params["semAssuntos"]);
      if (typeof params["tipo"] === "string" && !ligarTipo(params["tipo"], params["ligado"] === true)) throw new RpcError(400, "tipo desconhecido");
      if (Object.keys(patch).length) { if (aplicadorDeConfig) await aplicadorDeConfig(patch); else setOverride(patchDeConfigSeguro(patch)); }
      return { controle: controleDosAvisos() };
    },
  },
  "iniciativas.opinar": {
    handler: async (params) => {
      const { controleDosAvisos, opinar } = await import("./iniciativa");
      const fala = opinar(params["gostou"] === true ? "gostou" : "nao", Date.now(), requireString(params, "id"));
      if (!fala) throw new RpcError(404, "não achei mais esse aviso");
      return { fala, controle: controleDosAvisos() };
    },
  },
  "presenca.agora": {
    handler: async () => {
      const { oQueNotei } = await import("./presenca");
      return { notados: await oQueNotei() };
    },
  },
  "presenca.dispensar": {
    handler: async (params) => {
      const id = requireString(params, "id");
      const { dispensar } = await import("./presenca");
      dispensar(id);
      if (id.startsWith("r:")) { const { marcarAcompanhado } = await import("./acompanhamento"); marcarAcompanhado(id.slice(2)); }
      return { ok: true };
    },
  },
  "planos.listar": {
    handler: async (params) => {
      const { listarPlanos, marcarCelularLembra } = await import("./planos");
      // 16/12: o celular que agenda os lembretes dos planos nele mesmo avisa aqui (o PC para de mandar o push deles).
      if (params["lembraNoCelular"] === true) marcarCelularLembra();
      return { planos: listarPlanos() };
    },
  },
  "planos.marcar": {
    handler: async (params) => {
      const { marcarItem, obterPlano } = await import("./planos");
      // 16/12: mudança feita no celular sem internet que chega depois — vale a mais recente.
      const antes = obterPlano(requireString(params, "plano"));
      if (antes && campoMudouDepois(antes.itens.find((i) => i.id === params["item"]), "feito", params["em"])) return { plano: antes, ignorado: true };
      const p = marcarItem(requireString(params, "plano"), requireString(params, "item"), params["feito"] !== false, horaDaMudanca(params["em"]));
      if (!p) throw new RpcError(404, "plano ou item não encontrado");
      return { plano: p };
    },
  },
  "planos.mover": {
    handler: async (params) => {
      const { moverItem } = await import("./planos");
      const p = moverItem(requireString(params, "plano"), requireString(params, "item"), requireInt(params, "para"));
      if (!p) throw new RpcError(404, "plano ou item não encontrado");
      return { plano: p };
    },
  },
  "planos.removerItem": {
    handler: async (params) => {
      const { removerItem, obterPlano } = await import("./planos");
      const antes = obterPlano(requireString(params, "plano"));
      if (antes && mudouDepois(antes.itens.find((i) => i.id === params["item"])?.mudouEm, params["em"])) return { plano: antes, ignorado: true };
      const p = removerItem(requireString(params, "plano"), requireString(params, "item"), horaDaMudanca(params["em"]));
      if (!p) throw new RpcError(404, "plano ou item não encontrado");
      return { plano: p };
    },
  },
  // 16/12: pôr um item à mão no plano (o "+ Adicionar" do celular, com ou sem internet).
  "planos.adicionarItem": {
    handler: async (params) => {
      const { adicionarItens, obterPlano, precoDe } = await import("./planos");
      const titulo = requireString(params, "titulo").trim().slice(0, 120);
      if (!titulo) throw new RpcError(400, "o item precisa de um nome");
      const preco = precoDe(params["preco"] ?? undefined);
      const ja = idDoNascido(params["tempId"]), antes = obterPlano(requireString(params, "plano"));
      if (ja && antes) return { plano: antes, item: ja };
      const p = adicionarItens(requireString(params, "plano"), [{ titulo, ...(optionalString(params, "secao") ? { secao: optionalString(params, "secao")!.slice(0, 30) } : {}), ...(preco !== null ? { preco } : {}) }], horaDaMudanca(params["em"]));
      if (!p) throw new RpcError(404, "plano não encontrado");
      // O item pode já estar lá com outra grafia ("Oculos"): o celular passa a usar o id dele.
      const item = p.itens.find((i) => semAcento(i.titulo).toLowerCase() === semAcento(titulo).toLowerCase())?.id;
      if (item) anotarNascido(params["tempId"], item);
      return { plano: p, ...(item ? { item } : {}) };
    },
  },
  "planos.editar": {
    handler: async (params) => {
      const { editarPlano, horaValida, modeloValido, obterPlano } = await import("./planos");
      const l = params["lembrete"];
      let lembrete: { hora: string; dias?: number[] } | null | undefined;
      if (l === null) lembrete = null;
      else if (l && typeof l === "object") {
        const hora = horaValida((l as Record<string, unknown>)["hora"]);
        if (!hora) throw new RpcError(400, "hora inválida");
        const dias = (l as Record<string, unknown>)["dias"];
        lembrete = { hora, dias: Array.isArray(dias) ? dias.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [] };
      }
      const mudou = obterPlano(requireString(params, "id"))?.mudou ?? {};
      const vale = (campo: string) => !mudouDepois(mudou[campo], params["em"]);
      const p = editarPlano(requireString(params, "id"), {
        ...(vale("titulo") ? { titulo: optionalString(params, "titulo") } : {}),
        ...(lembrete !== undefined && vale("lembrete") ? { lembrete } : {}),
        ...(typeof params["arquivado"] === "boolean" && vale("arquivado") ? { arquivado: params["arquivado"] as boolean } : {}),
        ...(modeloValido(params["modelo"]) && vale("modelo") ? { modelo: modeloValido(params["modelo"]) } : {}),
      }, horaDaMudanca(params["em"]));
      if (!p) throw new RpcError(404, "plano não encontrado");
      return { plano: p };
    },
  },
  // 14/12: preço, seção ou nome de um item (o celular edita no próprio plano).
  "planos.editarItem": {
    handler: async (params) => {
      const { editarItem, obterPlano, precoDe } = await import("./planos");
      const atual = obterPlano(requireString(params, "plano"))?.itens.find((i) => i.id === params["item"]);
      const vale = (campo: string) => !campoMudouDepois(atual, campo, params["em"]);
      const preco = params["preco"] === null ? null : precoDe(params["preco"] ?? undefined);
      const p = editarItem(requireString(params, "plano"), requireString(params, "item"), {
        ...(vale("titulo") ? { titulo: optionalString(params, "titulo") } : {}),
        ...(!vale("secao") ? {} : params["secao"] === null ? { secao: null } : optionalString(params, "secao") ? { secao: optionalString(params, "secao") } : {}),
        ...(!vale("preco") ? {} : params["preco"] === null ? { preco: null } : preco !== null ? { preco, precoEstimado: null } : {}),
      }, horaDaMudanca(params["em"]));
      if (!p) throw new RpcError(404, "plano ou item não encontrado");
      return { plano: p };
    },
  },
  "planos.apagar": {
    handler: async (params) => {
      const { apagarPlano, obterPlano } = await import("./planos");
      // Apagado na rua, mas mexido no PC depois: fica (vale o mais recente).
      const antes = obterPlano(requireString(params, "id"));
      if (antes && mudouDepois(antes.mudouEm ?? antes.atualizadoEm, params["em"])) return { ok: true, ignorado: true };
      if (!apagarPlano(requireString(params, "id"))) throw new RpcError(404, "plano não encontrado");
      return { ok: true };
    },
  },
  // O "+" do celular: ele escreve o que quer e escolhe o tipo; a Ely monta as fichas.
  "planos.criar": {
    handler: async (params) => {
      const pedido = requireString(params, "pedido").slice(0, 600);
      const tipo = optionalString(params, "tipo") ?? "geral";
      const { ferramenta } = await import("./ferramentas");
      // 14/12: o modelo escolhido no "+" e o plano montado sem o PC (itens/seções prontos) sobem juntos.
      const extras: Record<string, unknown> = {};
      if (optionalString(params, "modelo")) extras["modelo"] = optionalString(params, "modelo");
      if (optionalString(params, "titulo")) extras["titulo"] = optionalString(params, "titulo");
      if (Array.isArray(params["secoes"])) extras["secoes"] = (params["secoes"] as unknown[]).slice(0, 12);
      if (Array.isArray(params["itens"])) extras["itens"] = (params["itens"] as unknown[]).slice(0, 60);
      if (Array.isArray(params["ja_fez"])) extras["ja_fez"] = (params["ja_fez"] as unknown[]).slice(0, 60);
      const mensagem = await ferramenta("criar_plano")!.executar({ pedido, tipo, ...extras, ...(optionalString(params, "hora") ? { hora_do_lembrete: optionalString(params, "hora") } : {}) });
      const { listarPlanos } = await import("./planos");
      return { mensagem, planos: listarPlanos() };
    },
  },
  "tarefas.list": {
    handler: async (params) => {
      const f = params["filtro"];
      // Sem filtro: a lista do Hoje (pendentes + feitas hoje), como sempre.
      return { tarefas: f === "abertas" || f === "feitas" || f === "todas" ? listarPorFiltro(f) : listarTarefas() };
    },
  },
  "tarefas.criar": {
    handler: async (params) => {
      let texto = requireString(params, "texto");
      let quando = optionalString(params, "quando");
      let semHora = params["semHora"] === true;
      const prioridade = params["prioridade"] === "alta" ? "alta" as const : undefined;
      const repete = params["repete"] === "diaria" || params["repete"] === "semanal" ? params["repete"] : undefined;
      const em = horaDaMudanca(params["em"]), tempId = params["tempId"];
      const pronta = (id: string) => ({ tarefas: listarTarefas(), mensagem: "Anotado.", tarefa: obterTarefa(id) ?? { id } });
      // 26/12: chegou de novo (a resposta tinha se perdido): é a mesma tarefa.
      const ja = idDoNascido(tempId);
      if (ja) return pronta(ja);
      // Fase 18: sem data escolhida, a data pode estar no próprio texto ("prova sexta 14h").
      if (!quando && params["interpretar"] !== false) {
        // "Amanhã" conta a partir de quando ele escreveu.
        const i = interpretarTexto(texto, new Date(em));
        if (i.quando) { texto = i.texto; quando = i.quando; semHora = i.semHora; }
      }
      // A mesma coisa anotada nos dois aparelhos (texto e data iguais) é uma tarefa só.
      if (tempId) {
        const q = quando ? interpretarQuando(quando, semHora) : null;
        const prazo = q ? (planejarLembretes(texto, q, em).filter(a => !a.vespera).at(-1)?.em ?? q.ms) : undefined;
        const igual = listarPorFiltro("abertas").find(t => semAcento(t.texto).toLowerCase() === semAcento(texto.trim()).toLowerCase() && t.prazo === prazo);
        if (igual) { anotarNascido(tempId, igual.id); return pronta(igual.id); }
      }
      // Com data: o mesmo caminho da voz (16h padrão, véspera para prova/consulta).
      if (quando) {
        const r = criarLembreteComTarefa(texto, quando, false, semHora, { prioridade, repete, usarPedido: false, em });
        // Horário que já passou é ERRO (08/10): o app deixa o texto no campo e mostra o motivo.
        if (!r.ok) throw new RpcError(400, r.mensagem);
        if (r.tarefa) anotarNascido(tempId, r.tarefa.id);
        return { tarefas: listarTarefas(), mensagem: r.mensagem, tarefa: r.tarefa };
      }
      try {
        const tarefa = criarTarefa({ texto, prioridade, criadaEm: em });
        anotarNascido(tempId, tarefa.id);
        return { tarefas: listarTarefas(), mensagem: "Anotado.", tarefa };
      } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  // Fase 18: a prévia do quick add — o que a Ely entendeu, antes de gravar. Não grava nada.
  "tarefas.interpretar": {
    handler: async (params) => {
      const i = interpretarTexto(requireString(params, "texto"));
      if (!i.quando) return { texto: i.texto, quando: null };
      const q = interpretarQuando(i.quando, i.semHora);
      if (!q) return { texto: i.texto, quando: null };
      const avisos = planejarLembretes(i.texto, q, Date.now());
      const principal = avisos.find(a => !a.vespera) ?? avisos[avisos.length - 1];
      return {
        texto: i.texto,
        quando: i.quando,
        semHora: i.semHora,
        passou: !avisos.length,
        vespera: avisos.some(a => a.vespera),
        rotulo: principal ? rotuloDoPrazo(principal.em, !q.temHora && ehCompromisso(i.texto)) : null,
      };
    },
  },
  "tarefas.editar": {
    handler: async (params) => {
      const id = requireString(params, "id");
      const t = obterTarefa(id);
      if (!t) throw new RpcError(404, "tarefa não encontrada");
      // 26/12: da fila do celular, campo a campo: o que mudou aqui depois fica.
      const em = horaDaMudanca(params["em"]), vale = (campo: string) => !campoMudouDepois(t, campo, params["em"]);
      const texto = vale("texto") ? optionalString(params, "texto") : undefined;
      // `quando`: string = data nova; null = sem data; ausente = a data fica.
      if (params["quando"] !== undefined && vale("prazo")) {
        const r = reagendarTarefa(id, params["quando"] === null ? null : String(params["quando"]), params["semHora"] === true, texto, em);
        if (!r.ok) throw new RpcError(400, r.mensagem);
      } else if (texto !== undefined) {
        try { editarTarefa(id, { texto }, em); } catch (e) { throw new RpcError(400, (e as Error).message); }
      }
      const extra: Parameters<typeof editarTarefa>[1] = {};
      if (params["prioridade"] !== undefined && vale("prioridade")) extra.prioridade = params["prioridade"] === "alta" ? "alta" : null;
      if (params["repete"] !== undefined && vale("repete")) extra.repete = params["repete"] === "diaria" || params["repete"] === "semanal" ? params["repete"] : null;
      if (params["ressalva"] !== undefined && vale("ressalva")) extra.ressalva = typeof params["ressalva"] === "string" ? params["ressalva"] : null;
      if (Object.keys(extra).length) editarTarefa(id, extra, em);
      return { tarefa: obterTarefa(id), tarefas: listarTarefas() };
    },
  },
  "tarefas.adiar": {
    handler: async (params) => {
      const id = requireString(params, "id");
      const para = requireEnum(params, "para", ["1h", "hoje16", "amanha", "semana"] as const) as Adiamento;
      if (!obterTarefa(id)) throw new RpcError(404, "tarefa não encontrada");
      if (campoMudouDepois(obterTarefa(id), "prazo", params["em"])) return { tarefa: obterTarefa(id), tarefas: listarTarefas(), mensagem: "", ignorado: true };
      const r = adiarTarefaPor(id, para, horaDaMudanca(params["em"]));
      if (!r.ok) throw new RpcError(400, r.mensagem);
      return { tarefa: r.tarefa, tarefas: listarTarefas(), mensagem: r.mensagem };
    },
  },
  // As atrasadas de uma vez (o "Reagendar" do Todoist).
  "tarefas.reagendarAtrasadas": {
    handler: async (params) => {
      const para = requireEnum(params, "para", ["hoje16", "amanha", "semana"] as const) as Adiamento;
      let n = 0;
      for (const t of listarPorFiltro("abertas").filter(x => estaAtrasada(x))) {
        const alvo = adiarPara(t.prazo, !!t.semHora, para);
        if (reagendarTarefa(t.id, alvo.quando, alvo.semHora).ok) n++;
      }
      return { reagendadas: n, tarefas: listarTarefas() };
    },
  },
  "tarefas.concluir": {
    handler: async (params) => {
      // Fase 20: a mesma regra da voz e do agente (`operacoes.ts`) — avisos cancelados e a
      // próxima repetição criada uma vez só.
      if (campoMudouDepois(obterTarefa(requireString(params, "id")), "feita", params["em"]) && !obterTarefa(requireString(params, "id"))?.feita) return { tarefa: obterTarefa(requireString(params, "id")), tarefas: listarTarefas(), ignorado: true };
      const r = concluirTarefaCompleta(requireString(params, "id"), optionalString(params, "ressalva"), horaDaMudanca(params["em"]));
      if (!r) throw new RpcError(404, "tarefa não encontrada");
      return { tarefa: r.tarefa, tarefas: listarTarefas(), ...(r.proxima ? { proxima: r.proxima } : {}) };
    },
  },
  "tarefas.reabrir": {
    handler: async (params) => {
      const antes = obterTarefa(requireString(params, "id"));
      if (campoMudouDepois(antes, "feita", params["em"])) return { tarefa: antes, tarefas: listarTarefas(), ignorado: true };
      const t = reabrirTarefa(requireString(params, "id"), horaDaMudanca(params["em"]));
      if (!t) throw new RpcError(404, "tarefa não encontrada");
      // Desfazer a conclusão de uma tarefa que repete apaga a "próxima" que ela tinha criado.
      if (antes?.proximaId) {
        const p = apagarTarefa(antes.proximaId);
        for (const id of p?.lembreteIds ?? []) cancelReminder(id);
      }
      // Concluir cancelou os avisos; reabrir com o prazo ainda à frente os traz de volta (08/10).
      reavisarTarefa(t.id);
      return { tarefa: obterTarefa(t.id) ?? t, tarefas: listarTarefas() };
    },
  },
  "tarefas.delete": {
    destructive: true,
    handler: async (params) => {
      // Apagada na rua, mas mexida aqui depois: fica.
      if (mudouDepois(obterTarefa(requireString(params, "id"))?.mudouEm, params["em"])) return { ok: true, tarefas: listarTarefas(), ignorado: true };
      const t = apagarTarefa(requireString(params, "id"));
      if (!t) throw new RpcError(404, "tarefa não encontrada");
      for (const id of t.lembreteIds ?? []) cancelReminder(id);
      return { ok: true, tarefas: listarTarefas() };
    },
  },
  // Hábitos e metas (fase 16). A lista já vem com as contas (sequência, recorde, taxa, mapa).
  "habitos.list": { handler: async () => ({ habitos: listarHabitos().map(h => resumirHabito(h)), metas: listarMetas() }) },
  "habitos.save": {
    handler: async (params) => {
      const dias = Array.isArray(params["dias"]) ? (params["dias"] as unknown[]).map(Number) : undefined;
      try {
        return { habito: resumirHabito(salvarHabito({ id: typeof params["id"] === "string" ? params["id"] : undefined, nome: requireString(params, "nome"), icone: typeof params["icone"] === "string" ? params["icone"] : undefined, dias, horaLembrete: typeof params["horaLembrete"] === "string" ? params["horaLembrete"] : undefined, folgasPorSemana: typeof params["folgasPorSemana"] === "number" ? params["folgasPorSemana"] : undefined })) };
      } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "habitos.marcar": {
    handler: async (params) => {
      const dia = typeof params["dia"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params["dia"]) ? params["dia"] : diaLocal();
      const atual = listarHabitos().find((x) => x.id === params["id"]);
      if (atual && mudouDepois(atual.mudou?.[dia], params["em"])) return { habito: resumirHabito(atual), ignorado: true };
      const h = marcarHabito(requireString(params, "id"), params["feito"] !== false, dia, horaDaMudanca(params["em"]));
      if (!h) throw new RpcError(404, "hábito não encontrado");
      return { habito: resumirHabito(h) };
    },
  },
  // Fase 18: "congelar hoje" (viagem, doença) — o dia não conta como falta.
  "habitos.pausar": {
    handler: async (params) => {
      const dia = typeof params["dia"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params["dia"]) ? params["dia"] : undefined;
      const h = pausarHabito(requireString(params, "id"), params["pausar"] !== false, dia);
      if (!h) throw new RpcError(404, "hábito não encontrado");
      return { habito: resumirHabito(h) };
    },
  },
  "habitos.delete": { destructive: true, handler: async (params) => ({ ok: apagarHabito(requireString(params, "id")) }) },
  "metas.save": {
    handler: async (params) => {
      try {
        return { meta: salvarMeta({ id: typeof params["id"] === "string" ? params["id"] : undefined, titulo: requireString(params, "titulo"), alvo: Number(params["alvo"]), unidade: typeof params["unidade"] === "string" ? params["unidade"] : undefined, progresso: typeof params["progresso"] === "number" ? params["progresso"] : undefined, prazo: typeof params["prazo"] === "string" ? params["prazo"] : undefined }) };
      } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "metas.progresso": {
    handler: async (params) => {
      const m = avancarMeta(requireString(params, "id"), Number(params["delta"]));
      if (!m) throw new RpcError(404, "meta não encontrada (ou delta inválido)");
      return { meta: m };
    },
  },
  "metas.delete": { destructive: true, handler: async (params) => ({ ok: apagarMeta(requireString(params, "id")) }) },
  // Central "Hoje" (fase 16): o briefing inteiro numa chamada.
  "hoje.painel": { handler: async () => montarPainelHoje() },
  // 26/12: o dia montado em um toque (`blocos` vazio = desmontar). A tela monta; aqui guarda o de hoje.
  "hoje.guardarDia": {
    handler: async (params) => {
      const dia = requireString(params, "dia");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new RpcError(400, "dia inválido");
      return { meuDia: guardarMeuDia(dia, params["blocos"], horaDaMudanca(params["em"]), params["em"]) };
    },
  },
  // Bloco 191: "A Ely quer saber". Abrir = a pergunta entra na conversa como fala dela (a
  // resposta dele chega com contexto); dispensar = não pergunta mais.
  "acompanhamento.abrir": {
    handler: async (params) => {
      const id = requireString(params, "id");
      const a = pendentesDeAcompanhamento().find(x => x.id === id);
      if (!a) throw new RpcError(404, "essa pergunta não vale mais");
      marcarAcompanhado(id);
      registrarFalaDaEly(a.pergunta);
      return { pergunta: a.pergunta };
    },
  },
  // Bloco 194: despejo — a prévia (não grava) e a gravação do que ele marcou.
  "despejo.interpretar": {
    handler: async (params) => {
      const texto = requireString(params, "texto");
      if (texto.length > 4000) throw new RpcError(400, "texto longo demais (máx 4000)");
      return { itens: await interpretarFala(texto) };
    },
  },
  "despejo.aplicar": {
    handler: async (params) => {
      const itens = validarItens(params.itens);
      if (!itens.length) throw new RpcError(400, "nenhum item válido para anotar");
      return aplicarDespejo(itens);
    },
  },
  "acompanhamento.dispensar": {
    handler: async (params) => { marcarAcompanhado(requireString(params, "id")); return { ok: true }; },
  },
  // Fase 18: "outra ideia" e o checklist "Para testar" do card ELYSIUM.
  "hoje.ideia": {
    handler: async () => {
      const p = await montarPainelHoje();
      return { ideia: await ideiaDoDia(fatosDoDia(p), true) };
    },
  },
  // Fase 18: esconder (ou mostrar de novo) uma seção do Hoje — "não quero ver manchetes".
  "hoje.ocultar": {
    handler: async (params) => {
      const secao = requireString(params, "secao").slice(0, 30);
      const atuais = new Set(getConfig().hojeOcultos ?? []);
      if (params["ocultar"] === false) atuais.delete(secao); else atuais.add(secao);
      setOverride({ hojeOcultos: [...atuais].slice(0, 30) });
      return { ocultos: [...atuais] };
    },
  },
  // Fase 18: a revisão da semana (feitas, atrasadas, hábitos, metas, treino).
  "hoje.revisao": { handler: async () => revisaoDaSemana() },
  "hoje.testar": {
    handler: async (params) => {
      const item = requireString(params, "item").slice(0, 300);
      return { feitos: marcarTeste(app.getVersion(), item, params["feito"] !== false) };
    },
  },
  // Treino, nutrição e corrida (fase 18). Dados pessoais: só no corpo.json do userData.
  "corpo.painel": { handler: async () => montarPainelCorpo() },
  "corpo.dica": { handler: async (params) => ({ dica: await dicaDoCorpo(params["nova"] === true) }) },
  "corpo.perfil": {
    handler: async (params) => ({ perfil: Object.keys(params).length ? salvarPerfil(params as Partial<PerfilCorpo>) : lerPerfil() }),
  },
  "corpo.peso": {
    handler: async (params) => {
      try { return { perfil: registrarPeso(requireNumber(params, "kg")) }; } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "treinos.save": {
    handler: async (params) => {
      if (!Array.isArray(params["exercicios"])) throw new RpcError(400, 'param "exercicios" deve ser uma lista');
      try {
        return { treino: salvarTreino({ id: optionalString(params, "id"), nome: requireString(params, "nome"), exercicios: params["exercicios"] as unknown[], ordem: optionalInt(params, "ordem") }) };
      } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "treinos.importar": {
    destructive: true,
    handler: async (params) => {
      try { return { treinos: importarTreinos(params["treinos"] as { nome: string; exercicios: unknown[] }[]) }; } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "treinos.delete": { destructive: true, handler: async (params) => ({ ok: apagarTreino(requireString(params, "id")) }) },
  "treinos.marcar": {
    handler: async (params) => {
      // 20/12: o celular marca sem internet e manda o dia. 26/12: a marca vale no dia dela (até uma
      // semana), senão o treino de ontem sumia e a rotação repetia.
      const dia = typeof params["dia"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params["dia"]) ? params["dia"] : diaLocal();
      const velho = dia > diaLocal() || dia < diaLocal(new Date(Date.now() - 7 * 86_400_000));
      if (velho || mudouDepois(treinoMarcadoEm(dia), params["em"])) return { treino: null, painel: montarPainelCorpo(), ignorado: true };
      const t = marcarTreino(params["feito"] !== false, optionalString(params, "id"), dia, horaDaMudanca(params["em"]));
      if (!t) throw new RpcError(404, "nenhum treino cadastrado");
      return { treino: t, painel: montarPainelCorpo() };
    },
  },
  "corrida.marcar": {
    handler: async (params) => {
      const km = typeof params["km"] === "number" ? params["km"] : undefined;
      try {
        return { corrida: registrarCorrida(requireNumber(params, "minutos"), km, params["doPlano"] !== false), painel: montarPainelCorpo() };
      } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "corrida.delete": { destructive: true, handler: async (params) => ({ ok: apagarCorrida(requireString(params, "id")), painel: montarPainelCorpo() }) },
  // 30/12: o Maré pela aba PC.
  "mare.estado": { handler: async () => estadoDoMare() },
  "mare.abrir": { handler: async () => abrirMare() },
  "mare.fechar": { destructive: true, handler: async () => fecharMare() },
  // Aba Jogos (25/12): `jogos.estado` é o retrato pronto para os dois aparelhos; as ações devolvem o novo.
  "jogos.estado": { handler: async () => retratoDosJogos() },
  "jogos.capa": { handler: async (params) => capaDoMeuJogo(requireString(params, "id")) },
  "jogos.abrir": { handler: async (params) => emJogos(() => abrirMeuJogo(requireString(params, "id"))) },
  "jogos.abrirPasta": { handler: async (params) => emJogos(() => abrirPastaDoMeuJogo(requireString(params, "id"))) },
  "jogos.marcar": {
    handler: async (params) => {
      const sim = (k: string): boolean | undefined => (typeof params[k] === "boolean" ? params[k] as boolean : undefined);
      return emJogos(async () => { await marcarJogo(requireString(params, "id"), { favorito: sim("favorito"), escondido: sim("escondido") }); return retratoDosJogos(); });
    },
  },
  "jogos.confirmarAchado": { handler: async (params) => emJogos(async () => { await confirmarAchado(requireString(params, "id"), params["sim"] === true); return retratoDosJogos(); }) },
  "jogos.ofertas": { handler: async (params) => ofertas(params["denovo"] === true) },
  "jogos.buscar": { handler: async (params) => ({ jogos: await buscarNaSteam(requireString(params, "termo")).catch(() => { throw new RpcError(502, "Não consegui falar com a Steam."); }) }) },
  // Sem `alvo`, avisa em qualquer desconto.
  "jogos.desejar": { handler: async (params) => emJogos(async () => ({ desejos: await desejar(requireInt(params, "appid"), params["alvo"] == null ? null : requireNumber(params, "alvo")) })) },
  // Sem confirmar: o pedido é sempre uma destas frases prontas, nunca um texto de fora.
  "jogos.jogarComLume": { handler: async (params) => emJogos(async () => jogarComLume(requireEnum(params, "jogo", [...JOGOS_DO_LUME]), { ensinar: params["ensinar"] === true, facil: params["facil"] === true })) },
  "jogos.placarDoLume": { handler: async () => ({ placares: placaresDoLume() }) },
  "jogos.tirarDesejo": { handler: async (params) => ({ desejos: tirarDesejo(requireInt(params, "appid")) }) },
  // Academia (20/12, Fase 4): o treino da vez com a última vez e o recorde de cada exercício,
  // o registro das séries ("supino 4x10 com 40") e a ficha por foto ou texto.
  "academia.estado": { handler: async () => estadoAcademia() },
  "academia.registrar": {
    handler: async (params) => {
      const texto = requireString(params, "texto").slice(0, 600);
      const uma = pedidoDeCarga(texto) ?? pedidoDeExercicioFeito(texto);
      const series = pedidoDeSeries(texto) ?? (uma ? [uma] : null);
      if (!series) throw new RpcError(400, 'não entendi — escreva assim: "supino 4x10 com 40" ou "peguei 45 no supino"');
      const r = registrarSeries(series);
      sincronizarDescanso();
      return { ...r, frase: fraseDoRegistro(r), estado: estadoAcademia() };
    },
  },
  // 20/12: a sessão (cronômetro + descanso automático), a série marcada na tela, a edição da ficha e o histórico.
  "academia.iniciar": {
    handler: async (params) => {
      try { iniciarSessao(optionalString(params, "treino")); } catch (e) { throw new RpcError(400, (e as Error).message); }
      return estadoAcademia();
    },
  },
  "academia.terminar": {
    handler: async () => {
      const r = terminarSessao();
      sincronizarDescanso();
      return { resumo: r, frase: r ? fraseDoResumo(r) : null, estado: estadoAcademia() };
    },
  },
  "academia.cancelar": { handler: async () => { cancelarSessao(); sincronizarDescanso(); return estadoAcademia(); } },
  "academia.descanso": {
    handler: async (params) => {
      const acao = requireString(params, "acao");
      if (acao !== "pular" && acao !== "mais30") throw new RpcError(400, "acao: pular ou mais30");
      ajustarDescanso(acao);
      sincronizarDescanso();
      return estadoAcademia();
    },
  },
  "academia.serie": {
    handler: async (params) => {
      const exercicio = requireString(params, "exercicio").slice(0, 80);
      const reps = Number(params["reps"]);
      const kg = params["kg"] === undefined || params["kg"] === null || params["kg"] === "" ? undefined : Number(params["kg"]);
      if (!Number.isInteger(reps) || reps < 1 || reps > 100) throw new RpcError(400, "repetições inválidas");
      if (kg !== undefined && (!Number.isFinite(kg) || kg < 0 || kg > 500)) throw new RpcError(400, "carga inválida");
      const r = registrarSeries([{ exercicio, series: 1, reps, ...(kg ? { kg } : {}) }]);
      sincronizarDescanso();
      return { ...r, frase: fraseDoRegistro(r), estado: estadoAcademia() };
    },
  },
  "academia.editar": {
    handler: async (params) => {
      const acao = requireString(params, "acao");
      if (!["mudar", "adicionar", "remover", "trocar"].includes(acao)) throw new RpcError(400, "acao: mudar, adicionar, remover ou trocar");
      const op: EdicaoDaFicha = { acao: acao as EdicaoDaFicha["acao"], exercicio: requireString(params, "exercicio") };
      for (const k of ["treino", "novoNome", "reps", "carga", "obs"] as const) if (typeof params[k] === "string") op[k] = params[k] as string;
      if (typeof params["series"] === "number") op.series = params["series"];
      if (typeof params["descanso"] === "number") op.descanso = params["descanso"];
      try { return { frase: editarFichaSalvando(op), estado: estadoAcademia() }; } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  // 21/12: a Academia do celular (tela cheia, offline): a cópia para usar sem o PC e o treino feito.
  "academia.copia": { handler: async () => copiaAcademia() },
  // 21/12: um treino em andamento para os dois aparelhos (vale a versão mais alta).
  "academia.andamento": {
    handler: async (params) => {
      let treino: TreinoAtivo | undefined;
      try { if (params["treino"]) treino = limparAtivo(params["treino"]); } catch (e) { throw new RpcError(400, (e as Error).message); }
      const antes = sessaoAtual()?.descansoAte;
      const r = sincronizarAndamento({ treino, encerrou: optionalString(params, "encerrou") });
      // A tela do PC liga o descanso como timer (avisa aqui e no celular). O celular já agenda o dele:
      // daqui só sai o timer velho.
      if (r.andamento?.descansoAte !== antes) sincronizarDescanso(params["de"] !== "pc");
      return r;
    },
  },
  "academia.salvarTreino": {
    handler: async (params) => {
      let t: TreinoDoCelular;
      try { t = limparTreinoDoCelular(params["treino"]); } catch (e) { throw new RpcError(400, (e as Error).message); }
      const resumo = salvarTreinoFeito(t, { versao: limparVersao(params["versao"]), ...(params["em"] !== undefined ? { em: horaDaMudanca(params["em"]) } : {}) });
      sincronizarDescanso();
      return { resumo, frase: fraseDoResumo(resumo), copia: copiaAcademia() };
    },
  },
  "academia.apagarTreino": {
    destructive: true,
    handler: async (params) => ({ ok: apagarTreinoFeito(requireString(params, "id"), params["em"] !== undefined ? horaDaMudanca(params["em"]) : undefined), copia: copiaAcademia() }),
  },
  // 21/12: barra, anilhas e a faixa de séries por músculo (o mesmo nos dois aparelhos).
  "academia.preferencias": { handler: async (params) => ({ preferencias: salvarPreferencias(params["preferencias"], params["base"]) }) },
  "academia.voltarFicha": {
    handler: async () => {
      if (!voltarFichaAnterior()) throw new RpcError(404, "não há ficha anterior guardada");
      return estadoAcademia();
    },
  },
  "academia.importar": {
    handler: async (params) => {
      const csv = requireString(params, "csv");
      if (csv.length > 8_000_000) throw new RpcError(400, "arquivo grande demais");
      try { return { ...importarHistorico(csv), estado: estadoAcademia() }; } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  // 20/12: a imagem de cada exercício do catálogo (null = sem imagem; a tela mostra o mapa dos músculos).
  "academia.imagem": { handler: async (params) => lerImagem(requireString(params, "id")) },
  "academia.guardarImagem": {
    handler: async (params) => {
      try { guardarImagem(requireString(params, "id"), requireString(params, "mime"), requireString(params, "base64")); } catch (e) { throw new RpcError(400, (e as Error).message); }
      return { ok: true };
    },
  },
  "academia.apagar": {
    handler: async (params) => {
      if (!apagarRegistro(requireString(params, "id"))) throw new RpcError(404, "registro não encontrado");
      return estadoAcademia();
    },
  },
  "academia.ficha": {
    handler: async (params) => {
      const texto = optionalString(params, "texto");
      const b64 = optionalString(params, "imagem");
      const mime = optionalString(params, "mime") ?? "image/jpeg";
      if (b64 && !/^image\/(jpeg|png|webp|heic|heif)$/.test(mime)) throw new RpcError(400, "a foto precisa ser JPG, PNG ou WebP");
      if (b64 && b64.length > 14_000_000) throw new RpcError(400, "foto grande demais");
      try { return { treinos: await lerFicha({ texto, imagem: b64 ? { mime, base64: b64 } : undefined }) }; } catch (e) { throw new RpcError(400, (e as Error).message); }
    },
  },
  "academia.salvarFicha": {
    handler: async (params) => {
      if (!Array.isArray(params["treinos"])) throw new RpcError(400, 'param "treinos" deve ser uma lista');
      try { salvarFicha(params["treinos"] as TreinoDaFicha[], Array.isArray(params["base"]) ? params["base"] as TreinoDaFicha[] : undefined); } catch (e) { throw new RpcError(400, (e as Error).message); }
      return estadoAcademia();
    },
  },
  // Timers com nome (bloco 136).
  "timers.list": { handler: async () => ({ timers: listarTimers(), agora: Date.now() }) },
  "timers.start": {
    handler: async (params) => {
      const minutos = Number(params["minutos"]);
      if (!Number.isFinite(minutos) || minutos <= 0 || minutos > 24 * 60) throw new RpcError(400, "minutos inválido");
      return { timer: criarTimer(Math.round(minutos * 60_000), typeof params["nome"] === "string" ? params["nome"].slice(0, 40) : "") };
    },
  },
  "timers.cancel": {
    handler: async (params) => {
      const t = cancelarTimer(requireString(params, "id"));
      if (!t) throw new RpcError(404, "timer não existe");
      return { timer: t };
    },
  },
  // Comandos de IA sobre texto (bloco 137) e "resume este link" (bloco 138).
  "comandos.list": { handler: async () => ({ comandos: listarComandos() }) },
  "comandos.run": {
    handler: async (params) => {
      try { return await rodarComando(requireString(params, "comando"), requireString(params, "texto")); }
      catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "comandos.save": {
    handler: async (params) => {
      try { return { comando: salvarComando({ id: optionalString(params, "id"), nome: requireString(params, "nome"), instrucao: requireString(params, "instrucao") }) }; }
      catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "comandos.delete": { destructive: true, handler: async (params) => ({ ok: apagarComando(requireString(params, "id")) }) },
  "link.resumir": {
    handler: async (params) => {
      try { return { resumo: await comContexto("texto", () => resumirLink(requireString(params, "url"))) }; }
      catch (e) { throw new RpcError(502, e instanceof Error ? e.message : String(e)); }
    },
  },
  // Telas inteligentes (Fase 2, 22/10): gera a tela de um pedido (a bancada e, na Fase 3, o app).
  // 22/10: os modelos que a conta da Groq tem agora (só os ids; a chave não sai do PC).
  "groq.modelos": { handler: async () => ({ modelos: await modelosDaGroq() }) },
  "ui.gerar": {
    handler: async (params) => {
      const pergunta = typeof params["pergunta"] === "string" ? params["pergunta"].trim().slice(0, 2000) : "";
      if (!pergunta) throw new RpcError(400, "pergunta obrigatória");
      const resposta = typeof params["resposta"] === "string" ? params["resposta"].slice(0, 6000) : "";
      const forcar = params["provedor"] === "groq" ? "groq" : undefined;
      const modelo = typeof params["modelo"] === "string" && /^[\w./:-]{3,120}$/.test(params["modelo"]) ? params["modelo"] : undefined;
      const gerador = geradorDeTelas(forcar, modelo);
      if (!gerador) throw new RpcError(503, "sem a chave do Gemini para gerar a tela");
      const registro: unknown[] = [];
      const tela = await gerarTela(pergunta, resposta, gerador, (r) => registro.push(r));
      return { tela, registro };
    },
  },
  // Jeito de responder (bloco 134): o celular lê e muda o que o PC usa nos prompts.
  "perfil.get": {
    handler: async () => {
      const c = getConfig();
      return perfilDoCelular(c);
    },
  },
  "perfil.set": {
    handler: async (params) => {
      const patch: { estiloResposta?: string; instrucoesPessoais?: string; tratamento?: string; respostasRapidas?: boolean; respostasProntas?: unknown; respostasInterativas?: unknown; semCensura?: boolean; semCensuraSoLocal?: boolean } = {};
      if (typeof params["tratamento"] === "string") patch.tratamento = params["tratamento"].trim().slice(0, 30);
      if (params["estiloResposta"] !== undefined) patch.estiloResposta = estiloValido(params["estiloResposta"]);
      // 22/10: respostas rápidas e telas interativas (saneadas no patchDeConfigSeguro).
      if (typeof params["respostasRapidas"] === "boolean") patch.respostasRapidas = params["respostasRapidas"];
      if (typeof params["semCensura"] === "boolean") patch.semCensura = params["semCensura"];
      if (typeof params["semCensuraSoLocal"] === "boolean") patch.semCensuraSoLocal = params["semCensuraSoLocal"];
      if (params["respostasProntas"] !== undefined) patch.respostasProntas = params["respostasProntas"];
      if (params["respostasInterativas"] !== undefined) patch.respostasInterativas = params["respostasInterativas"];
      if (typeof params["instrucoesPessoais"] === "string") patch.instrucoesPessoais = params["instrucoesPessoais"].trim().slice(0, MAX_INSTRUCOES);
      setOverride(patchDeConfigSeguro(patch as Partial<AppConfig>));
      const c = getConfig();
      return perfilDoCelular(c);
    },
  },
  // 12/11: os Ajustes do PC no celular (ajustesRemotos.ts) — o esquema com os valores e a gravação
  // pelo mesmo caminho dos Ajustes do PC (com os efeitos de lá).
  "pc.ajustes": { handler: async () => ({ grupos: ajustesComValores(getConfig()) }) },
  "pc.ajustes.set": {
    handler: async (params) => {
      const campo = campoRemoto(params["chave"]);
      if (!campo) throw new RpcError(400, "esse ajuste não muda pelo celular");
      const valor = valorRemotoValido(campo, params["valor"]);
      if (valor === undefined) throw new RpcError(400, "valor inválido");
      const patch = { [campo.chave]: valor } as Partial<AppConfig>;
      if (aplicadorDeConfig) await aplicadorDeConfig(patch);
      else setOverride(patchDeConfigSeguro(patch));
      return { grupos: ajustesComValores(getConfig()) };
    },
  },
  // 26/12: o mesmo visual nos dois aparelhos; a troca mais nova ganha (temaJunto.ts).
  "tema.junto": { handler: async () => temaParaOCelular(getConfig()) },
  "tema.junto.set": {
    handler: async (params) => {
      const patch = temaDoCelular(params, getConfig(), Date.now());
      if (Object.keys(patch).length) {
        if (aplicadorDeConfig) await aplicadorDeConfig(patch); else setOverride(patchDeConfigSeguro(patch));
        pintorDoPainel?.(patch);
      }
      return temaParaOCelular(getConfig());
    },
  },
  // Busca dentro das conversas salvas (bloco 133): paleta do PC e, no futuro, o celular.
  "chat.search": {
    handler: async (params) => ({ achados: buscarNasConversas(listChatSessions(), requireString(params, "q")) }),
  },
  // Card "Hoje" (bloco 126): o mesmo texto do "bom dia", montado sem modelo — PC e celular.
  "resumo.dia": {
    handler: async () => ({ texto: await resumoDoDia() }),
  },
  // Memória que aprende (bloco 118): o que o cérebro sugeriu guardar, e a decisão do dono.
  "memory.sugestoes": {
    handler: async () => ({ sugestoes: listarSugestoesDeFato() }),
  },
  "memory.aceitar": {
    handler: async (params) => {
      const f = aceitarSugestao(requireString(params, "id"));
      if (!f) throw new RpcError(404, "sugestão não encontrada");
      return { fact: f };
    },
  },
  "memory.recusar": {
    handler: async (params) => ({ recusada: recusarSugestao(requireString(params, "id")) }),
  },
  // Conversas que a Ely lembra (bloco 190): ver, apagar uma, apagar todas, e o modo anônimo.
  "episodios.list": {
    handler: async () => ({ episodios: listarEpisodios() }),
  },
  "episodios.delete": {
    destructive: true,
    handler: async (params) => ({ removed: apagarEpisodio(requireString(params, "id")) }),
  },
  "episodios.clear": {
    destructive: true,
    handler: async () => ({ removidos: apagarTodosEpisodios() }),
  },
  // Plano de estudo (fase 20): só a PRÉVIA; gravar é o `despejo.aplicar` com os escolhidos.
  "estudo.planejar": {
    handler: async (params) => {
      const dia = optionalString(params, "dia");
      const hora = optionalString(params, "hora");
      if (dia && !dataValida(dia)) throw new RpcError(400, "dia no formato AAAA-MM-DD");
      if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new RpcError(400, "hora no formato HH:MM");
      const assuntos = Array.isArray(params["assuntos"]) ? (params["assuntos"] as unknown[]).filter((x): x is string => typeof x === "string").map(s => s.trim().slice(0, 60)).filter(Boolean).slice(0, 14) : [];
      return montarPlano({ materia: requireString(params, "materia").slice(0, 60), assuntos, dia, hora });
    },
  },
  // Pomodoro (fase 20). O card mostra a fase e o tempo; `fimEm` + `agora` acertam o relógio.
  "pomodoro.get": { handler: async () => pomodoroParaCliente() },
  "pomodoro.start": {
    handler: async (params) => {
      const n = (k: string) => (typeof params[k] === "number" ? params[k] as number : undefined);
      await comecarPomodoro({ foco: n("foco"), pausa: n("pausa"), longa: n("longa"), ciclos: n("ciclos") });
      return pomodoroParaCliente();
    },
  },
  "pomodoro.stop": { handler: async () => { pararPomodoro(); return pomodoroParaCliente(); } },
  "pomodoro.skip": { handler: async () => { await pularFase(); return pomodoroParaCliente(); } },
  // Cartões de revisão (fase 20): a tela vira o cartão e marca "acertei"/"errei".
  "cartoes.list": {
    handler: async () => ({ cartoes: listarCartoes(), vencidos: cartoesDeHoje().map(c => c.id) }),
  },
  "cartoes.responder": {
    handler: async (params) => {
      // 21/12: "nota" de 1 (Errei) a 4 (Fácil); "acertou" é o do celular antigo.
      const nota = params["nota"] ?? params["acertou"];
      if (typeof nota !== "boolean" && nota !== 1 && nota !== 2 && nota !== 3 && nota !== 4) throw new RpcError(400, "\"nota\" precisa ser de 1 a 4 (ou \"acertou\" true ou false)");
      const c = responderCartao(requireString(params, "id"), nota, new Date(), optionalString(params, "dia"), optionalString(params, "op"));
      if (!c) throw new RpcError(404, "cartão não encontrado");
      return { cartao: c, restantes: cartoesDeHoje().length };
    },
  },
  "cartoes.criar": {
    handler: async (params) => {
      const c = criarCartao(requireString(params, "frente"), requireString(params, "verso"), "manual");
      if (!c) throw new RpcError(400, "frente e verso são obrigatórios");
      return { cartao: c };
    },
  },
  "cartoes.delete": { destructive: true, handler: async (params) => ({ ok: apagarCartao(requireString(params, "id")) }) },
  // Aba Estudo (20/12): Fuvest, Enem e Provão Paulista no motor do Rumo ao Estágio.
  "estudo.status": { handler: async () => estadoDoEstudo(cartoesDeHoje().length) },
  "estudo.edital": { handler: async () => ({ materias: editalComDesempenho() }) },
  "estudo.questoes": {
    handler: async (params) => {
      const tipo = requireString(params, "tipo") as TipoSessao;
      // 21/12: "gerar" é o "mais questões" — sem ele, tudo sai do que já está pronto.
      if (!["tema", "materia", "mini", "simulado", "erros"].includes(tipo)) throw new RpcError(400, "tipo: tema, materia, mini, simulado ou erros");
      const prova = optionalString(params, "prova");
      if (prova && !["fuvest", "enem", "provao"].includes(prova)) throw new RpcError(400, "prova: fuvest, enem ou provao");
      try {
        return await montarSessao({ tipo, tema: optionalString(params, "tema"), materia: optionalString(params, "materia"), prova: prova as "fuvest" | "enem" | "provao" | undefined, gerar: params["gerar"] === true });
      } catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "estudo.responder": {
    handler: async (params) => {
      const lista = Array.isArray(params["respostas"]) ? params["respostas"] as { id?: unknown; resposta?: unknown }[] : [];
      const respostas = lista.filter((r) => typeof r?.id === "string").map((r) => ({ id: r.id as string, resposta: typeof r.resposta === "number" ? r.resposta : null }));
      try { return responderSessao(requireString(params, "sessao"), respostas); } catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  // 21/12: o celular estuda sem o PC. A cópia leva o desempenho; o registro soma a sessão corrigida lá.
  "estudo.copia": {
    handler: async () => {
      const semana = diaLocal(new Date(Date.now() + 7 * 86_400_000));
      return copiaDoEstudo(listarCartoes().filter((c) => c.proxima <= semana || c.ultimo === diaLocal()).sort((a, b) => a.proxima.localeCompare(b.proxima)).slice(0, 400), cartoesDeHoje().length);
    },
  },
  "estudo.registrar": {
    handler: async (params) => {
      try { return registrarSessao(params); } catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "estudo.outraExplicacao": {
    handler: async (params) => {
      try { return { texto: await outraExplicacao(requireString(params, "tema")) }; } catch (e) { throw new RpcError(502, e instanceof Error ? e.message : String(e)); }
    },
  },
  "estudo.apostila": {
    handler: async (params) => {
      try { return { texto: await apostila(requireString(params, "tema"), params["refazer"] === true) }; } catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "estudo.videos": {
    handler: async (params) => {
      const tema = requireString(params, "tema");
      const videos = await videosDoTema(tema, params["refazer"] === true).catch(() => []);
      return { videos, busca: buscaNoYoutube(tema) };
    },
  },
  "estudo.marcar": {
    handler: async (params) => {
      // 20/12: o celular marca sem internet e manda o dia; marcação de outro dia não vale mais.
      if (typeof params["dia"] !== "string" || params["dia"] === diaLocal()) marcarBloco(requireString(params, "bloco"), params["feito"] !== false);
      return estadoDoEstudo(cartoesDeHoje().length);
    },
  },
  // `id` evita corrigir ou guardar a mesma duas vezes; `pronta` é a nota que o celular deu sem o PC.
  "estudo.redacao": {
    handler: async (params) => {
      const prova = requireString(params, "prova");
      if (prova !== "fuvest" && prova !== "enem") throw new RpcError(400, "prova: fuvest ou enem");
      const img = params["imagem"] as { mime?: unknown; base64?: unknown } | undefined;
      const imagem = img && typeof img.base64 === "string" && typeof img.mime === "string" && /^image\//.test(img.mime) ? { mime: img.mime, base64: img.base64 } : undefined;
      if (imagem && imagem.base64.length > 14_000_000) throw new RpcError(400, "foto grande demais");
      try { return await corrigirRedacao({ prova, texto: optionalString(params, "texto"), tema: optionalString(params, "tema"), imagem, id: optionalString(params, "id"), pronta: params["pronta"], em: Number(params["em"]) || undefined }); } catch (e) { throw new RpcError(400, e instanceof Error ? e.message : String(e)); }
    },
  },
  "estudo.leituras": {
    handler: async () => {
      try { await atualizarLeituras(); } catch (e) { throw new RpcError(502, e instanceof Error ? e.message : String(e)); }
      return estadoDoEstudo(cartoesDeHoje().length);
    },
  },
  "estudo.marcarLeitura": {
    handler: async (params) => { marcarLeitura(requireString(params, "id"), params["lida"] !== false); return estadoDoEstudo(cartoesDeHoje().length); },
  },
  "estudo.datas": {
    handler: async () => {
      try { await atualizarDatas(); } catch (e) { throw new RpcError(502, e instanceof Error ? e.message : String(e)); }
      return estadoDoEstudo(cartoesDeHoje().length);
    },
  },
  // Modos da Ely (fase 20). `modos.set` com id null sai do modo.
  "modos.list": {
    handler: async () => ({ modos: listarModos().map(m => ({ id: m.id, nome: m.nome, icone: m.icone, resumo: m.resumo, meu: !!m.meu, ...(m.meu ? { instrucao: m.instrucao } : {}) })), ativo: modoParaCliente(modoAtivo()) }),
  },
  "modos.get": { handler: async () => ({ ativo: modoParaCliente(modoAtivo()) }) },
  "modos.set": {
    handler: async (params) => {
      const id = params["id"];
      if (id !== null && typeof id !== "string") throw new RpcError(400, "\"id\" precisa ser o id do modo ou null");
      if (typeof id === "string" && !listarModos().some(m => m.id === id)) throw new RpcError(404, "modo não encontrado");
      return { ativo: modoParaCliente(definirModo(id)) };
    },
  },
  "modos.save": {
    handler: async (params) => {
      const r = salvarModoMeu({ id: optionalString(params, "id"), nome: requireString(params, "nome"), instrucao: requireString(params, "instrucao"), icone: optionalString(params, "icone") });
      if (typeof r === "string") throw new RpcError(400, ERROS_DO_MODO[r]);
      return { modo: { id: r.id, nome: r.nome, icone: r.icone, resumo: r.resumo, meu: true, instrucao: r.instrucao } };
    },
  },
  "modos.delete": { destructive: true, handler: async (params) => ({ ok: apagarModoMeu(requireString(params, "id")) }) },
  "memoria.anonimo.get": {
    handler: async () => ({ anonimo: modoAnonimo() }),
  },
  "memoria.anonimo.set": {
    handler: async (params) => {
      if (typeof params.ligar !== "boolean") throw new RpcError(400, "\"ligar\" precisa ser true ou false");
      return { anonimo: definirAnonimo(params.ligar) };
    },
  },
  // O celular conta como algo se comportou (bloco 116: o pedido por voz, para calibrar os
  // limiares). Cai no log do PC — o único log que existe; o celular não tem onde guardar.
  // Teto de 20 linhas × 300 caracteres e passa pelo `mascarar`: um cliente com o token não
  // pode encher o disco nem gravar segredo no log.
  "diag.registrar": {
    handler: async (params) => {
      const origem = typeof params["origem"] === "string" ? params["origem"].replace(/[^\w.-]/g, "").slice(0, 30) : "";
      const linhas = Array.isArray(params["linhas"]) ? (params["linhas"] as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 20) : [];
      if (!origem || !linhas.length) throw new RpcError(400, "origem e linhas são obrigatórios");
      for (const l of linhas) console.log(`[celular] ${origem}: ${mascarar(l.replace(/\s+/g, " ").slice(0, 300))}`);
      return { registradas: linhas.length };
    },
  },
  // 14/11: "circula o YouTube no PC" pelo celular — o Lume marca na tela dele.
  "bolota.marcar": {
    handler: async (params) => {
      const texto = typeof params.texto === "string" ? params.texto.trim().slice(0, 300) : "";
      if (!texto) throw new RpcError(400, "\"texto\" é obrigatório");
      const r = await marcarPeloPedido(texto);
      if (!r) throw new RpcError(400, "isso não é um pedido de marcar na tela (ex.: \"circula o YouTube\")");
      return r;
    },
  },
  // "Saúde do ELYSIUM" (fase 12): o que está quebrado, com o conserto de um clique.
  "system.saude": {
    handler: async () => ({ itens: await verificarSaude() }),
  },
  // 10/12: a cadeia de provedores — o que respondeu hoje, o que está fora e a medição de velocidade.
  "cerebro.status": {
    handler: async () => ({ ...resumoDosProvedores(), ranking: rankingAtual() }),
  },
  // 21/12: as tarefas de segundo plano — o cartão com a etapa, Parar, Sim/Não e o resultado.
  "tarefas.fundo": { handler: async () => ({ tarefas: tarefasDeFundo() }) },
  "tarefas.fundo.parar": { handler: async (params) => ({ ok: pararTarefa(requireString(params, "id")), tarefas: tarefasDeFundo() }) },
  // Só arquivo que a própria tarefa criou, pela posição dele: nenhum caminho vem de fora.
  "tarefas.fundo.arquivo": {
    handler: async (params) => {
      const caminho = tarefaDeFundo(requireString(params, "id"))?.arquivos[Number(params["indice"]) || 0];
      if (!caminho || !fs.existsSync(caminho)) throw new RpcError(404, "Não achei mais esse arquivo.");
      if (params["para"] === "celular") {
        if (fs.statSync(caminho).isDirectory()) throw new RpcError(400, "Isso é uma pasta. Abra no PC.");
        const e = await sendFileToMobile(caminho);
        return { message: `Mandei "${e.nome}" para a Caixa.` };
      }
      const { shell } = await import("electron");
      const { abreDireto } = await import("./documentos");
      const indice = fs.statSync(caminho).isDirectory() ? path.join(caminho, "index.html") : caminho;
      if (abreDireto(indice) && fs.existsSync(indice)) { const erro = await shell.openPath(indice); if (erro) throw new RpcError(500, "O Windows não conseguiu abrir."); }
      else shell.showItemInFolder(caminho);
      return { message: "Abri no PC." };
    },
  },
  // 10/12: a Ely do celular sem o PC (chavesCelular.ts) — só depois do OK nos Ajustes do PC.
  "celular.chaves": {
    handler: async () => {
      const { entregarChaves } = await import("./chavesCelular");
      const chaves = entregarChaves();
      if (!chaves) throw new RpcError(403, "Libere no PC: Ajustes → Gemini → Mandar chaves ao celular.");
      return { chaves };
    },
  },
  // 10/12: bancada do Gemini Live (liveGemini.ts) — a sessão toda, sem microfone.
  "aoVivo.testar": {
    handler: async (p) => (await import("./liveGemini")).testarAoVivo(optionalString(p, "pedido"), { lume: p["lume"] === true }, optionalString(p, "aviso")),
  },
  // 22/12: o ao vivo do celular usando o PC. A sessão é de lá; daqui saem as regras, as ferramentas e
  // o resultado de cada uma, com a mesma política e as mesmas confirmações do PC.
  "aoVivo.instrucoes": {
    handler: async (p) => (await import("./liveGemini")).instrucoesDoAoVivo({ lume: p["lume"] === true, celular: p["celular"] === true }),
  },
  // O que o Lume tem para contar enquanto trabalha; sem nada novo, espera até 20 s.
  "aoVivo.avisos": {
    handler: async (p) => (await import("./lume/aoVivo")).avisosDesde(typeof p["desde"] === "number" ? p["desde"] : undefined),
  },
  "aoVivo.ferramenta": {
    handler: async (params) => {
      const args = params["args"];
      const { ferramentaPeloCelular } = await import("./liveGemini");
      return ferramentaPeloCelular(requireString(params, "nome"), args && typeof args === "object" && !Array.isArray(args) ? args as Record<string, unknown> : {}, (optionalString(params, "ouvido") ?? "").slice(0, 2000));
    },
  },
  "aoVivo.resposta": {
    handler: async (params) => ({ resultado: await (await import("./liveGemini")).responderAoVivo(requireString(params, "ouvido").slice(0, 500)) }),
  },
  // 23/12: 60 conversas fixas com nota de jeito e de velocidade (`scripts/bancada.mjs`).
  "cerebro.bancada": {
    handler: async () => rodarBancada(),
  },
  // 25/12: tempo até o primeiro som de cada voz, sem tocar (`scripts/medirVoz.mjs`).
  "voz.medir": {
    handler: async (p) => {
      const voz = requireString(p, "voz");
      if (!["studio", "gemini", "edge"].includes(voz)) throw new RpcError(400, "voz desconhecida");
      return (await import("./tts")).medirVoz(requireString(p, "texto").slice(0, 600), voz);
    },
  },
  "cerebro.medir": {
    handler: async (params) => ({ medidas: await medirProvedores({ comOpenRouter: params["openrouter"] === true }) }),
  },
  // 23/12: tudo de fora de que a Ely depende, num lugar só (Ajustes dos dois).
  "system.conexoes": {
    handler: async () => ({ itens: await verificarConexoes() }),
  },
  // 23/12: tocou numa linha de Conexões no celular. O login do Google e o do NSA já abrem no ponto
  // certo; o resto abre o assunto nos Ajustes.
  "system.conexoes.abrir": {
    handler: async (params) => {
      const id = requireEnum(params, "id", ["celular", "ponte", "groq", "gemini", "openrouter", "classroom", "nsa"] as const);
      const c = estadoClassroom();
      if (id === "classroom" && c.configurado && !c.conectado) {
        void conectarClassroom().catch((e) => console.error("[classroom] login:", e instanceof Error ? e.message : e));
        return { message: "Abri o login do Google no navegador do PC. Escolha a conta e aceite." };
      }
      if (id === "nsa" && !estadoNsa().entrou) return { message: entrarNoNsa().mensagem };
      if (!abridorDeAjustes) throw new RpcError(503, "a janela do ELYSIUM ainda não está pronta");
      abridorDeAjustes(LUGAR_NO_PC[id].secao);
      return { message: `Abri Ajustes › ${LUGAR_NO_PC[id].nome} no PC.` };
    },
  },
  "system.saude.consertar": {
    handler: async (params) => ({ message: await consertarSaude(requireEnum(params, "item", ["ollama", "inicio", "tailscale", "ponte"] as const)) }),
  },
  // O mesmo "copiar diagnóstico" dos Ajustes do PC, para o Sobre do celular (bloco 97).
  "system.diagnostico": {
    handler: async () => ({ texto: await montarDiagnostico() }),
  },
  // Leitura real do volume (bloco 86) — o que torna possível um slider honesto.
  "volume.get": {
    handler: async () => lerVolume(),
  },
  "volume.set": {
    handler: async (params) => {
      const raw = params["level"];
      if (typeof raw === "number") {
        if (!Number.isInteger(raw) || raw < 0 || raw > 100) {
          throw new RpcError(400, "level numérico deve ser um inteiro entre 0 e 100");
        }
        return { ok: true, message: await volumeControl(raw) };
      }
      const named = requireEnum(params, "level", ["up", "down", "mute", "unmute"] as const);
      return { ok: true, message: await volumeControl(named) };
    },
  },
};

/** Nomes disponíveis, para a rota de descoberta e para mensagens de erro. */
export function listRpcMethods(): { method: string; destructive: boolean }[] {
  return Object.entries(METHODS)
    .map(([method, def]) => ({ method, destructive: def.destructive === true }))
    .sort((a, b) => a.method.localeCompare(b.method));
}

export async function handleRpc(
  method: unknown,
  params: unknown,
  ctx: RpcContext,
): Promise<unknown> {
  if (typeof method !== "string" || !method) {
    throw new RpcError(400, "campo \"method\" é obrigatório");
  }

  // `hasOwn`: "toString" ou "constructor" não são métodos — antes viravam um 500 confuso.
  const def = Object.prototype.hasOwnProperty.call(METHODS, method) ? METHODS[method] : undefined;
  if (!def) throw new RpcError(404, `método desconhecido: ${method}`);

  if (def.destructive && !ctx.confirmed) {
    throw new RpcError(403, `método "${method}" exige confirmação (header X-Elysium-Confirm)`);
  }

  const safeParams: Record<string, unknown> =
    params && typeof params === "object" && !Array.isArray(params)
      ? (params as Record<string, unknown>)
      : {};

  try {
    return await def.handler(safeParams, ctx);
  } catch (e) {
    if (e instanceof RpcError) throw e;
    // Erros dos executores (ex: appNotFoundError) viram 500 com a mensagem preservada.
    throw new RpcError(500, e instanceof Error ? e.message : String(e));
  }
}
