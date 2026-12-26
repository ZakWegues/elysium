import { existsSync } from "node:fs";
import Store from "electron-store";
import { abrirJogo, abrirPastaDoJogo } from "./abrir";
import { capaDoJogo, type Capa } from "./capas";
import { jogosInstalados, type Jogo, type Loja } from "./lojas";
import { desejos, importarDesejos, ofertas, ofertasGuardadas, type Desejo, type JogoGratis, type Ofertas } from "./ofertas";
import { conferirTempo, importarTempos, jogandoAgora, resumoDoJogo, tempos, type Tempos } from "./tempo";

/**
 * O retrato da aba Jogos (25/12): um só, igual para o PC e para o celular. A tela só desenha; quem
 * decide o que vai no topo e em que ordem é aqui.
 */

export interface JogoNaTela {
  id: string; nome: string; loja: Loja; bytes: number | null;
  /** A mais nova entre a que a loja anotou e a que o ELYSIUM viu. */
  ultimaVez: number | null;
  /** Tempo jogado (ms) desde `contaDesde`; nada de antes disso entra. */
  total: number; semana: number; maior: number;
  favorito: boolean; escondido: boolean; aberto: boolean;
}
export type Destaque = { tipo: "jogando" | "ultimo"; id: string } | { tipo: "gratis"; jogo: JogoGratis };
export interface RetratoJogos {
  jogando: { id: string; nome: string; desde: number; ms: number } | null;
  destaque: Destaque | null;
  jogos: JogoNaTela[];
  /** Pastas que parecem jogo e não são de loja nenhuma: só viram jogo quando ele confirma. */
  achados: { id: string; nome: string; pasta: string }[];
  desejos: Desejo[];
  ofertas: Ofertas;
  /** Desde quando o tempo é contado; null = ainda não começou. */
  contaDesde: number | null;
}

interface Escolhas { favoritos: string[]; escondidos: string[]; confirmados: Jogo[]; recusados: string[] }
let store: Store<Escolhas> | null = null;
const loja = (): Store<Escolhas> => (store ??= new Store<Escolhas>({ name: "jogos", defaults: { favoritos: [], escondidos: [], confirmados: [], recusados: [] } }));
const escolhas = (): Escolhas => ({ favoritos: loja().get("favoritos"), escondidos: loja().get("escondidos"), confirmados: loja().get("confirmados"), recusados: loja().get("recusados") });

/** Pura. */
export function montarRetrato(o: { instalados: Jogo[]; achados: Jogo[]; escolhas: Escolhas; tempos: Tempos; aberto: { id: string; desde: number; ms: number } | null; desejos: Desejo[]; ofertas: Ofertas; agora: number }): RetratoJogos {
  const e = o.escolhas;
  const jogos = o.instalados.map((j): JogoNaTela => {
    const t = resumoDoJogo(o.tempos, j.id, o.agora), usos = [t.ultima, j.ultimoUso].filter((x): x is number => !!x);
    return { id: j.id, nome: j.nome, loja: j.loja, bytes: j.bytes, ultimaVez: usos.length ? Math.min(o.agora, Math.max(...usos)) : null, total: t.total, semana: t.semana, maior: t.maior, favorito: e.favoritos.includes(j.id), escondido: e.escondidos.includes(j.id), aberto: o.aberto?.id === j.id };
  }).sort((a, b) => Number(b.favorito) - Number(a.favorito) || (b.ultimaVez ?? 0) - (a.ultimaVez ?? 0) || a.nome.localeCompare(b.nome, "pt-BR"));
  const visiveis = jogos.filter((j) => !j.escondido), aberto = visiveis.find((j) => j.aberto);
  const ultimo = [...visiveis].sort((a, b) => (b.ultimaVez ?? 0) - (a.ultimaVez ?? 0))[0], gratis = o.ofertas.gratis.find((g) => !g.surpresa);
  const destaque: Destaque | null = aberto ? { tipo: "jogando", id: aberto.id } : ultimo?.ultimaVez ? { tipo: "ultimo", id: ultimo.id } : gratis ? { tipo: "gratis", jogo: gratis } : null;
  const fora = new Set([...e.recusados, ...e.confirmados.map((c) => c.id)]);
  return {
    jogando: aberto && o.aberto ? { id: aberto.id, nome: aberto.nome, desde: o.aberto.desde, ms: o.aberto.ms } : null,
    destaque, jogos, achados: o.achados.filter((a) => !fora.has(a.id)).map((a) => ({ id: a.id, nome: a.nome, pasta: a.pasta })),
    desejos: o.desejos, ofertas: o.ofertas, contaDesde: o.tempos.desde,
  };
}

/** Os das lojas e os que ele confirmou. A pasta confirmada que ganhou loja depois fica só com a loja. */
async function meusJogos(vale?: number): Promise<{ jogos: Jogo[]; achados: Jogo[] }> {
  const v = await jogosInstalados(vale), pastas = new Set(v.jogos.map((j) => j.pasta.toLowerCase()));
  // A pasta confirmada segue o executável de hoje: atualizar o jogo pode trocar o nome dele.
  // A que foi apagada sai da lista; se voltar (disco de fora), ela volta junto.
  const confirmados = escolhas().confirmados.filter((c) => !pastas.has(c.pasta.toLowerCase()) && existsSync(c.pasta)).map((c) => v.achados.find((a) => a.id === c.id) ?? c);
  return { jogos: [...v.jogos, ...confirmados], achados: v.achados };
}

/** A tela está aberta: relê as lojas se a lista tem mais de 10 s. Não espera a internet: as ofertas guardadas vão já, e as novas chegam na próxima (ou em `jogos.ofertas`). */
export async function retratoDosJogos(): Promise<RetratoJogos> {
  const m = await meusJogos(10_000);
  void ofertas().catch(() => {});
  return montarRetrato({ instalados: m.jogos, achados: m.achados, escolhas: escolhas(), tempos: tempos(), aberto: jogandoAgora(), desejos: desejos(), ofertas: ofertasGuardadas(), agora: Date.now() });
}

const horas = (ms: number): string => { const m = Math.round(ms / 60_000), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; };
/** O que a Ely lê para responder sobre os jogos dele. Pura. */
export function resumoParaEly(r: RetratoJogos): string {
  const l = r.jogos.filter((j) => !j.escondido), semana = l.filter((j) => j.semana >= 60_000).sort((a, b) => b.semana - a.semana), ultimo = l.filter((j) => j.ultimaVez).sort((a, b) => b.ultimaVez! - a.ultimaVez!)[0];
  return [
    r.jogando ? `Jogando agora: ${r.jogando.nome}, há ${horas(r.jogando.ms)}.` : "Nenhum jogo aberto agora.",
    semana.length ? `Nos últimos 7 dias: ${horas(semana.reduce((s, j) => s + j.semana, 0))} no total (${semana.slice(0, 6).map((j) => `${j.nome} ${horas(j.semana)}`).join(", ")}).` : "Nenhum tempo de jogo contado nos últimos 7 dias.",
    r.contaDesde ? `O tempo é contado desde ${new Date(r.contaDesde).toLocaleDateString("pt-BR")}, com o ELYSIUM aberto.` : "",
    ultimo ? `Último jogado: ${ultimo.nome}, em ${new Date(ultimo.ultimaVez!).toLocaleDateString("pt-BR")}.` : "",
    l.length ? `Instalados: ${l.slice(0, 30).map((j) => j.nome).join(", ")}.` : "Nenhum jogo encontrado no PC.",
    r.ofertas.gratis.length ? `De graça agora na Epic: ${r.ofertas.gratis.map((g) => `${g.nome} (até ${new Date(g.fim).toLocaleDateString("pt-BR")})`).join(", ")}.` : "Nenhum jogo de graça conhecido agora.",
    r.desejos.length ? `Lista de desejos: ${r.desejos.map((d) => d.nome).join(", ")}.` : "",
  ].filter(Boolean).join("\n");
}

/** O nome do último que ele jogou (null = nenhum ainda). */
export async function ultimoJogo(): Promise<string | null> {
  const t = tempos(), agora = Date.now(), fora = escolhas().escondidos;
  const usado = (j: Jogo): number => Math.max(resumoDoJogo(t, j.id, agora).ultima ?? 0, j.ultimoUso ?? 0);
  const j = (await meusJogos()).jogos.filter((x) => !fora.includes(x.id)).sort((a, b) => usado(b) - usado(a))[0];
  return j && usado(j) ? j.nome : null;
}

export async function abrirMeuJogo(id: string): Promise<{ nome: string }> {
  return { nome: (await abrirJogo(id, (await meusJogos()).jogos)).nome };
}
export async function abrirPastaDoMeuJogo(id: string): Promise<{ nome: string }> {
  return { nome: (await abrirPastaDoJogo(id, (await meusJogos()).jogos)).nome };
}
export async function capaDoMeuJogo(id: string): Promise<Capa | null> {
  const j = (await meusJogos()).jogos.find((x) => x.id === id);
  return j ? capaDoJogo(j) : null;
}

const comOuSem = (l: string[], id: string, sim: boolean): string[] => [...l.filter((x) => x !== id), ...(sim ? [id] : [])];
/** Favoritar e esconder. Esconder não desinstala nem mexe na pasta. */
export async function marcarJogo(id: string, m: { favorito?: boolean; escondido?: boolean }): Promise<void> {
  if (!(await meusJogos()).jogos.some((j) => j.id === id)) throw new Error("Esse jogo não está na sua lista.");
  const e = escolhas();
  if (m.favorito !== undefined) loja().set("favoritos", comOuSem(e.favoritos, id, m.favorito));
  if (m.escondido !== undefined) loja().set("escondidos", comOuSem(e.escondidos, id, m.escondido));
}
/** "É jogo" põe na lista; "não é" some dos achados. Vale mudar de ideia. */
export async function confirmarAchado(id: string, sim: boolean): Promise<void> {
  const e = escolhas(), a = (await jogosInstalados()).achados.find((x) => x.id === id) ?? e.confirmados.find((x) => x.id === id);
  if (!a) throw new Error("Essa pasta não está mais aí.");
  loja().set("confirmados", [...e.confirmados.filter((x) => x.id !== id), ...(sim ? [a] : [])]);
  loja().set("recusados", comOuSem(e.recusados, id, !sim));
}

/** O que vai na cópia de segurança. A pasta que ele confirmou não vai: o caminho é deste PC. */
export interface CopiaDosJogos { favoritos: string[]; escondidos: string[]; desejos: Desejo[]; tempos: Tempos }
export const exportarJogos = (): CopiaDosJogos => ({ favoritos: escolhas().favoritos, escondidos: escolhas().escondidos, desejos: desejos(), tempos: { ...tempos(), aberta: null } });
/** Soma, sem trocar o que já está aqui. Devolve quantos favoritos e desejos entraram. */
export function importarJogos(c: Partial<CopiaDosJogos>): number {
  let n = 0;
  for (const k of ["favoritos", "escondidos"] as const) {
    const antes = escolhas()[k], novos = [...new Set((Array.isArray(c[k]) ? c[k] : []).filter((x) => typeof x === "string" && x.length < 300))].filter((x) => !antes.includes(x));
    if (novos.length) loja().set(k, [...antes, ...novos]);
    if (k === "favoritos") n += novos.length;
  }
  importarTempos(c.tempos);
  return n + importarDesejos(c.desejos);
}

/** De minuto em minuto, pelo relógio do app. */
export const contarTempo = async (): Promise<void> => conferirTempo((await meusJogos()).jogos);
