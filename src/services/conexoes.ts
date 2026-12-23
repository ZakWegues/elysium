import Store from "electron-store";
import { getGeminiKey, getOpenRouterKey, getApiKey } from "../main/config";
import { cadeiaDe } from "./cadeia";
import { cotaEsgotada, horaDaVirada } from "./cotaGemini";
import { modeloBloqueado, resumoDosProvedores } from "./cotaProvedores";
import { estadoClassroom, classroomGuardado } from "./classroom";
import { modelosGemini } from "./gemini";
import { motivoDaFalha } from "./clima";
import { estadoNsa } from "./nsa";
import { estadoDaPonte } from "./ponte";
import { clientesConectados, estadoDoServidor } from "./server";
import { isConnected } from "./spotify";

/**
 * Conexões (23/12): tudo de fora de que a Ely depende, num lugar só. Cada linha diz se funciona ou
 * parou, desde quando, e leva ao conserto.
 *
 * Três estados: "ok", "parado" (estava ligado e não responde) e "desligado" (nunca foi ligado, e tudo
 * bem). `avaliarConexoes` é pura (fatos → linhas); `verificarConexoes` junta os fatos, sem gastar cota:
 * lê o que os pedidos de verdade já mostraram.
 */

export type EstadoConexao = "ok" | "parado" | "desligado";
export interface Conexao {
  id: string;
  titulo: string;
  estado: EstadoConexao;
  detalhe: string;
  /** Quando entrou neste estado (ms). Ausente enquanto só se viu este estado. */
  desde?: number;
  /** "ajuste" abre um assunto dos Ajustes do PC; "consertar" chama `system.saude.consertar`; "rpc", o método. */
  resolver?: { rotulo: string; tipo: "ajuste" | "consertar" | "rpc"; valor: string };
}

export interface FatoIA { chave: boolean; ok: number; /** motivo, se todos os modelos dela estão fora */ fora?: { motivo: string; volta?: string } }
export interface FatosConexoes {
  servidor: { ouvindo: boolean; erro: string | null };
  celulares: number;
  ponte: { configurada: boolean; ligada: boolean; conectada: boolean };
  groq: FatoIA;
  gemini: FatoIA;
  openrouter: FatoIA;
  spotify: boolean;
  clima: string | null;
  classroom: { conectado: boolean; lido: string; /** já tem o cliente do Google guardado: falta só entrar */ configurado?: boolean };
  nsa: { entrou: boolean; lido: string };
}

function linhaDeIA(id: string, titulo: string, f: FatoIA): Conexao {
  const chaves = { rotulo: "Ver a chave", tipo: "ajuste", valor: "chaves" } as const;
  if (!f.chave) return { id, titulo, estado: "desligado", detalhe: "Sem chave", resolver: { ...chaves, rotulo: "Pôr a chave" } };
  if (f.fora) {
    // Cota volta sozinha: só a chave recusada tem o que resolver.
    const daChave = /chave|crédito/.test(f.fora.motivo);
    const detalhe = `${f.fora.motivo.charAt(0).toUpperCase()}${f.fora.motivo.slice(1)}${f.fora.volta && !daChave ? `, volta às ${f.fora.volta}` : ""}`;
    return { id, titulo, estado: "parado", detalhe, ...(daChave ? { resolver: chaves } : {}) };
  }
  return { id, titulo, estado: "ok", detalhe: f.ok ? `${f.ok} ${f.ok === 1 ? "resposta" : "respostas"} hoje` : "Pronto" };
}

export function avaliarConexoes(f: FatosConexoes): Conexao[] {
  const c: Conexao[] = [];
  c.push(f.servidor.ouvindo
    ? { id: "celular", titulo: "Celular", estado: "ok", detalhe: f.celulares ? "Conectado agora" : "Esperando o celular" }
    : { id: "celular", titulo: "Celular", estado: "parado", detalhe: f.servidor.erro ?? "O servidor não subiu", resolver: { rotulo: "Ver a conexão", tipo: "ajuste", valor: "celular" } });
  if (!f.ponte.configurada) c.push({ id: "ponte", titulo: "Fora de casa", estado: "desligado", detalhe: "Sem ponte configurada" });
  else if (!f.ponte.ligada) c.push({ id: "ponte", titulo: "Fora de casa", estado: "desligado", detalhe: "Ponte desligada", resolver: { rotulo: "Ligar", tipo: "consertar", valor: "ponte" } });
  else if (!f.ponte.conectada) c.push({ id: "ponte", titulo: "Fora de casa", estado: "parado", detalhe: "A ponte não conectou", resolver: { rotulo: "Reconectar", tipo: "consertar", valor: "ponte" } });
  else c.push({ id: "ponte", titulo: "Fora de casa", estado: "ok", detalhe: "Ponte conectada" });
  c.push(linhaDeIA("groq", "Groq", f.groq), linhaDeIA("gemini", "Gemini", f.gemini), linhaDeIA("openrouter", "OpenRouter", f.openrouter));
  c.push(f.spotify
    ? { id: "spotify", titulo: "Spotify", estado: "ok", detalhe: "Conta ligada" }
    : { id: "spotify", titulo: "Spotify", estado: "desligado", detalhe: "Sem conta", resolver: { rotulo: "Entrar", tipo: "rpc", valor: "spotify.login" } });
  c.push(f.clima === "sem-cidade" ? { id: "clima", titulo: "Clima", estado: "desligado", detalhe: "Sem cidade", resolver: { rotulo: "Escolher", tipo: "ajuste", valor: "voce" } }
    : f.clima ? { id: "clima", titulo: "Clima", estado: "parado", detalhe: "Sem resposta, tenta de novo sozinho" }
    : { id: "clima", titulo: "Clima", estado: "ok", detalhe: "Atualizado" });
  c.push(f.classroom.conectado
    ? { id: "classroom", titulo: "Google Classroom", estado: "ok", detalhe: f.classroom.lido || "Conta ligada" }
    : { id: "classroom", titulo: "Google Classroom", estado: "desligado", detalhe: f.classroom.configurado ? "Falta entrar na conta" : "Falta configurar", resolver: { rotulo: f.classroom.configurado ? "Entrar" : "Configurar", tipo: "ajuste", valor: "escola" } });
  c.push(f.nsa.entrou
    ? { id: "nsa", titulo: "NSA", estado: "ok", detalhe: f.nsa.lido || "Conta ligada" }
    : { id: "nsa", titulo: "NSA", estado: "desligado", detalhe: "Sem conta", resolver: { rotulo: "Entrar", tipo: "ajuste", valor: "escola" } });
  return c;
}

/** 23/12: o lugar dos Ajustes do PC onde cada linha se resolve (tocada no celular ou aqui). */
export const LUGAR_NO_PC = {
  celular: { secao: "celular", nome: "Parear o celular" }, ponte: { secao: "conexao", nome: "Conexão e aparelhos" },
  groq: { secao: "chaves", nome: "Chaves" }, gemini: { secao: "chaves", nome: "Chaves" }, openrouter: { secao: "chaves", nome: "Chaves" },
  classroom: { secao: "escola", nome: "Escola" }, nsa: { secao: "escola", nome: "Escola" },
} as const;

type Vistos = Record<string, { estado: EstadoConexao; desde?: number }>;

/** Guarda quando cada linha mudou de estado. A primeira vez fica sem hora: não se sabe desde quando. Pura. */
export function marcarDesde(itens: Conexao[], antes: Vistos, agora: number): { itens: Conexao[]; vistos: Vistos } {
  const vistos: Vistos = {};
  const saida = itens.map((i) => {
    const a = antes[i.id];
    const desde = !a ? undefined : a.estado === i.estado ? a.desde : agora;
    vistos[i.id] = desde === undefined ? { estado: i.estado } : { estado: i.estado, desde };
    return desde === undefined ? i : { ...i, desde };
  });
  return { itens: saida, vistos };
}

const guardado = new Store<{ vistos: Vistos }>({ name: "conexoes", defaults: { vistos: {} } });
const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const lidoEm = (ms: number) => {
  if (!ms) return "";
  const hoje = new Date().toDateString() === new Date(ms).toDateString();
  return hoje ? `Lido às ${hora(ms)}` : `Lido em ${new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`;
};

function fatoDaCadeia(provedor: "groq" | "openrouter", chave: boolean): FatoIA {
  const r = resumoDosProvedores();
  const ok = r.usos[provedor]?.ok ?? 0;
  const elos = cadeiaDe("conversa").filter((e) => e.provider === provedor);
  if (!chave || !elos.length || !elos.every((e) => modeloBloqueado(provedor, e.model))) return { chave, ok };
  const fora = r.fora.filter((x) => x.modelo.startsWith(`${provedor}/`)).sort((a, b) => a.volta - b.volta)[0];
  return { chave, ok, fora: { motivo: fora?.motivo ?? "fora do ar", ...(fora ? { volta: hora(fora.volta) } : {}) } };
}

async function fatoDoGemini(): Promise<FatoIA> {
  const chave = getGeminiKey();
  const r = resumoDosProvedores();
  const ok = r.usos["gemini"]?.ok ?? 0;
  if (!chave) return { chave: false, ok };
  const recusada = r.fora.find((x) => x.modelo.startsWith("gemini/") && x.motivo === "chave recusada");
  if (recusada) return { chave: true, ok, fora: { motivo: recusada.motivo } };
  const m = await modelosGemini(chave).catch(() => null);
  const todos = m ? [...m.flash, ...m.lite] : [];
  return { chave: true, ok, ...(todos.length && todos.every(cotaEsgotada) ? { fora: { motivo: "cota do dia acabou", volta: horaDaVirada() } } : {}) };
}

export async function verificarConexoes(): Promise<Conexao[]> {
  const itens = avaliarConexoes({
    servidor: estadoDoServidor(),
    celulares: clientesConectados(),
    ponte: estadoDaPonte(),
    groq: fatoDaCadeia("groq", !!getApiKey()),
    gemini: await fatoDoGemini(),
    openrouter: fatoDaCadeia("openrouter", !!getOpenRouterKey()),
    spotify: isConnected(),
    clima: motivoDaFalha(),
    classroom: { conectado: estadoClassroom().conectado, configurado: estadoClassroom().configurado, lido: lidoEm(classroomGuardado().lidoEm) },
    nsa: { entrou: estadoNsa().entrou, lido: lidoEm(estadoNsa().lidoEm) },
  });
  const r = marcarDesde(itens, guardado.get("vistos"), Date.now());
  guardado.set("vistos", r.vistos);
  return r.itens;
}
