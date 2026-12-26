import Store from "electron-store";
import * as crypto from "node:crypto";
import { carimbar, type Carimbado } from "./maisRecente";
import { semAcento } from "./texto";

/**
 * Planos (01/12). O dono: "rotina, lembrete e to-do num só, e personalizado — peço 'quero ver os
 * filmes do Tim Burton' e aparece uma aba com os filmes, ano, sinopse, nota, gênero, onde assistir;
 * marco o que vi; me lembra todo dia às 19h. Vale para compras, prova, trabalho, tudo."
 *
 * Um plano é uma coisa que ele quer fazer, com itens que se marcam (filmes, materiais, capítulos,
 * etapas) e, se quiser, um horário em que a Ely lembra do PRÓXIMO item. Os campos de cada item são
 * livres (o que fizer sentido para o tipo): ano, gênero, nota, onde assistir, preço, loja, data…
 */

/**
 * 14/12 (o dono: "não quero que se aplique só ao Xbox; quero modelos prontos, como as telas"):
 * - fichas: cada item é uma ficha (filmes do Tim Burton: ano, nota, onde assistir, resumo);
 * - secoes: um card só e, dentro, seções (Baixar / Comprar / Fazer), com preço e total;
 * - checklist: lista simples de marcar;
 * - etapas: passo a passo com data em cada etapa (estudo, projeto, viagem).
 */
export type ModeloPlano = "fichas" | "secoes" | "checklist" | "etapas";
export const MODELOS: ModeloPlano[] = ["fichas", "secoes", "checklist", "etapas"];
export const ROTULO_MODELO: Record<ModeloPlano, string> = { fichas: "Fichas", secoes: "Seções", checklist: "Checklist", etapas: "Etapas" };

export type TipoPlano = "filmes" | "series" | "livros" | "compras" | "estudo" | "trabalho" | "evento" | "geral";
export const TIPOS: TipoPlano[] = ["filmes", "series", "livros", "compras", "estudo", "trabalho", "evento", "geral"];
const EMOJI: Record<TipoPlano, string> = { filmes: "🎬", series: "📺", livros: "📚", compras: "🛒", estudo: "📝", trabalho: "💼", evento: "📅", geral: "✨" };

export interface ItemPlano extends Carimbado {
  id: string;
  titulo: string;
  feito: boolean;
  feitoEm?: number;
  /** Uma ou duas frases: a sinopse, o que é, por que importa. */
  resumo?: string;
  /** Pares "rótulo → valor" na ordem em que aparecem: { Ano: "1990", Gênero: "Fantasia", … }. */
  campos?: Record<string, string>;
  /** Link útil (onde assistir/comprar). */
  link?: string;
  /** Prazo do item, se tiver (ms). */
  prazo?: number;
  /** 14/12: a seção dentro do plano ("Baixar", "Comprar", "Fazer") — modelo "secoes". */
  secao?: string;
  /** 14/12: preço em reais (para o total do plano). */
  preco?: number;
  /** 14/12: o preço foi estimado pela pesquisa (faixa), não dito por ele. */
  precoEstimado?: string;
}

export interface LembreteDoPlano {
  /** "19:00" */
  hora: string;
  /** Dias da semana (0 = domingo). Vazio = todo dia. */
  dias: number[];
  /** Último dia (AAAA-MM-DD) em que lembrou — não repete no mesmo dia. */
  lembradoEm?: string;
}

/** `mudouEm` aqui é a última mudança que ELE fez (o lembrete que tocou e a pesquisa de preço não contam). */
export interface Plano extends Carimbado {
  id: string;
  titulo: string;
  tipo: TipoPlano;
  emoji: string;
  /** Uma linha: o que é o plano ("na ordem de lançamento", "para a aula de quinta"). */
  descricao?: string;
  itens: ItemPlano[];
  /** Data alvo do plano inteiro (prova, entrega, viagem). */
  prazo?: number;
  lembrete?: LembreteDoPlano;
  criadoEm: number;
  atualizadoEm: number;
  arquivado?: boolean;
  /** 14/12: como o plano se desenha (ver `ModeloPlano`). Sem campo = "fichas" (os planos antigos). */
  modelo?: ModeloPlano;
  /** 14/12: itens de comprar sem preço esperando a pesquisa (tenta de novo como as fichas). */
  precosPendentes?: number;
  /** 01/12: a pesquisa estava sem cota quando ele pediu — as fichas chegam depois (ver `completarFichasPendentes`). */
  pendente?: { pedido: string; jaFez: string[]; tentativas: number };
}

const store = new Store<{ planos: Plano[]; celularLembraEm?: number }>({ name: "planos", defaults: { planos: [] } });
let aoMudar: () => void = () => {};
export function avisarQuandoMudarPlanos(f: () => void): void { aoMudar = f; }
function todos(): Plano[] { return store.get("planos"); }
function gravar(ps: Plano[]): void { store.set("planos", ps); aoMudar(); }
const novoId = () => crypto.randomBytes(6).toString("hex");

// ── puros ────────────────────────────────────────────────────────────────────

export function tipoValido(t: unknown): TipoPlano {
  return TIPOS.includes(t as TipoPlano) ? (t as TipoPlano) : "geral";
}

export function modeloValido(m: unknown): ModeloPlano | undefined {
  const t = semAcento(String(m ?? "")).toLowerCase().trim().replace(/^sessoes?$/, "secoes").replace(/^secao$/, "secoes").replace(/^etapa$/, "etapas").replace(/^ficha$/, "fichas");
  return MODELOS.includes(t as ModeloPlano) ? (t as ModeloPlano) : undefined;
}

/** O modelo de um plano (antigo = fichas). Pura. */
export function modeloDe(p: Pick<Plano, "modelo">): ModeloPlano { return p.modelo ?? "fichas"; }

/**
 * O modelo que combina com o pedido, quando ele não disse: filmes/séries/livros → fichas; coisas de
 * naturezas diferentes (baixar + comprar + fazer) → seções; datas ou passo a passo → etapas;
 * o resto → checklist. Pura.
 */
export function modeloDoPedido(texto: string, tipo: TipoPlano, secoes = 0): ModeloPlano {
  const t = semAcento(texto).toLowerCase();
  if (/\b(se[cs]s?o(es)?|sessoes|por categoria|separad[oa]s? por)\b/.test(t) || secoes >= 2) return "secoes";
  if (/\b(checklist|so (pra|para) marcar|lista simples)\b/.test(t)) return "checklist";
  if (/\b(etapas?|passo a passo|cronograma|ate (o )?dia \d|dia \d{1,2}\b|semana que vem|cada semana|por semana|prazo)\b/.test(t)) return "etapas";
  if (tipo === "filmes" || tipo === "series" || tipo === "livros" || /\b(jogos|games|animes?|discos|albuns)\b/.test(t)) return "fichas";
  const naturezas = [
    /\b(baix\w*|instal\w*|download)\b/, /\b(compr\w*|r\$|reais|preco|pendrive|cabo)\b/,
    /\b(fazer|limp\w*|levar|consert\w*|arrum\w*|marcar|agendar|ligar para)\b/,
  ].filter((re) => re.test(t)).length;
  if (naturezas >= 2) return "secoes";
  if (tipo === "estudo" || tipo === "trabalho" || tipo === "evento") return "etapas";
  return "checklist";
}

/** "R$ 30", "30 reais", "uns 150", "R$100,00" → 30 / 150 / 100. Null se não tem número. Pura. */
export function precoDe(t: unknown): number | null {
  if (typeof t === "number") return Number.isFinite(t) && t >= 0 && t < 1e7 ? Math.round(t * 100) / 100 : null;
  const s = String(t ?? "").replace(/\s+/g, " ").trim();
  const NUM = "(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,(\\d{1,2}))?";
  // O número colado no "R$" ou no "reais" ganha; sem isso, só um texto que É o número ("uns 150").
  const m = new RegExp(`r\\$\\s*${NUM}`, "i").exec(s)
    ?? new RegExp(`${NUM}\\s*(?:reais|real|conto|pila)`, "i").exec(s)
    ?? new RegExp(`^(?:uns |umas |por |tipo |~)?${NUM}$`, "i").exec(s);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, "")) + (m[2] ? Number(m[2].padEnd(2, "0")) / 100 : 0);
  return Number.isFinite(n) && n < 1e7 ? n : null;
}

/** Soma dos preços: total, quanto falta (itens não feitos) e quantos itens de comprar estão sem preço. Pura. */
export function totalDoPlano(p: Pick<Plano, "itens" | "tipo">): { total: number; falta: number; semPreco: number; comPreco: number } {
  let total = 0, falta = 0, semPreco = 0, comPreco = 0;
  for (const i of p.itens) {
    if (typeof i.preco === "number") { total += i.preco; comPreco++; if (!i.feito) falta += i.preco; }
    else if (/compr/i.test(semAcento(i.secao ?? "")) || (p.tipo === "compras" && !i.secao && (pistaDeSecao(i) ?? "Comprar") === "Comprar")) semPreco++;
  }
  return { total: Math.round(total * 100) / 100, falta: Math.round(falta * 100) / 100, semPreco, comPreco };
}

/** As seções na ordem em que aparecem (item sem seção vai para "Outros", no fim). Pura. */
export function secoesDoPlano(p: Pick<Plano, "itens">): { nome: string; itens: ItemPlano[] }[] {
  const mapa = new Map<string, ItemPlano[]>();
  for (const i of p.itens) {
    const nome = i.secao?.trim() || "Outros";
    if (!mapa.has(nome)) mapa.set(nome, []);
    mapa.get(nome)!.push(i);
  }
  const lista = [...mapa.entries()].map(([nome, itens]) => ({ nome, itens }));
  return [...lista.filter((s) => s.nome !== "Outros"), ...lista.filter((s) => s.nome === "Outros")];
}

/** "R$ 130" / "R$ 1.250,50". Pura. */
export function reais(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** "19h", "19:00", "7 da noite", "9" → "19:00" / "09:00". Null se não der. Pura. */
export function horaValida(t: unknown): string | null {
  const s = semAcento(String(t ?? "")).toLowerCase().trim();
  const m = /^(\d{1,2})(?:[:h](\d{2})?)?\s*(?:h|hs|horas)?\s*(da (?:noite|tarde)|pm)?$/.exec(s.replace(/\s+da\s+manha$/, ""));
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (m[3] && h < 12) h += 12;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** Limpa os itens que vêm do modelo: título obrigatório, campos curtos, sem repetir. Pura. */
export function itensLimpos(brutos: unknown, max = 40): Omit<ItemPlano, "id" | "feito">[] {
  if (!Array.isArray(brutos)) return [];
  const vistos = new Set<string>();
  const saida: Omit<ItemPlano, "id" | "feito">[] = [];
  for (const b of brutos) {
    const o = (typeof b === "string" ? { titulo: b } : b) as Record<string, unknown>;
    const titulo = String(o?.titulo ?? o?.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    const chave = semAcento(titulo).toLowerCase();
    if (!titulo || vistos.has(chave)) continue;
    vistos.add(chave);
    const campos: Record<string, string> = {};
    const c = (o?.campos && typeof o.campos === "object" ? o.campos : {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(c)) {
      const rot = String(k).trim().slice(0, 24), val = String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (rot && val && val !== "null" && val !== "undefined") campos[rot] = val;
      if (Object.keys(campos).length >= 9) break;
    }
    const resumo = String(o?.resumo ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
    const link = /^https?:\/\/\S+$/.test(String(o?.link ?? "")) ? String(o.link) : undefined;
    // 14/12: seção, preço (dito ou do campo "Preço") e prazo da etapa (AAAA-MM-DD).
    const secao = typeof o?.secao === "string" ? o.secao.replace(/\s+/g, " ").trim().slice(0, 30) : "";
    const preco = precoDe(o?.preco ?? campos["Preço"] ?? campos["Preço médio"] ?? null);
    const precoEstimado = typeof o?.precoEstimado === "string" ? o.precoEstimado.trim().slice(0, 40) : "";
    const prazoTxt = String(o?.prazo ?? "");
    const prazo = /^\d{4}-\d{2}-\d{2}/.test(prazoTxt) ? new Date(prazoTxt.length === 10 ? `${prazoTxt}T12:00` : prazoTxt).getTime() : NaN;
    saida.push({
      titulo, ...(resumo ? { resumo } : {}), ...(Object.keys(campos).length ? { campos } : {}), ...(link ? { link } : {}),
      ...(secao ? { secao: secao.charAt(0).toUpperCase() + secao.slice(1) } : {}), ...(preco !== null ? { preco } : {}),
      ...(precoEstimado ? { precoEstimado } : {}), ...(Number.isFinite(prazo) ? { prazo } : {}),
    });
    if (saida.length >= max) break;
  }
  return saida;
}

/** "ver os filmes do Tim Burton na ordem de lançamento; já vi…" → "Filmes do Tim Burton". Pura. */
export function tituloDoPedido(pedido: string): string {
  let t = pedido.split(/[;.\n]|,\s*(?:j[aá]|mas|e eu)(?![a-z])/i)[0].trim();
  t = t.replace(/^(?:eu\s+)?(?:quero|queria|preciso|vou|tenho que|bora)?\s*(?:de\s+)?(?:ver|assistir|comprar|ler|estudar|fazer|terminar|maratonar)?\s*(?:os|as|o|a|uns|umas)?\s+/i, "");
  t = t.split(/\s+(?:na ordem|em ordem|ate|até|para (?:a|o)\b|pra (?:a|o)\b|antes d)/i)[0].trim();
  t = t.slice(0, 50).trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Plano";
}

/** O próximo item a fazer (o primeiro não feito, na ordem). Pura. */
export function proximoItem(p: Plano): ItemPlano | undefined {
  return p.itens.find((i) => !i.feito);
}

/** "3 de 12" etc. Pura. */
export function progresso(p: Plano): { feitos: number; total: number } {
  return { feitos: p.itens.filter((i) => i.feito).length, total: p.itens.length };
}

const dia = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Os planos cujo lembrete é agora (até 30 min depois da hora), ainda não lembrados hoje e com algo por fazer. Pura. */
export function planosParaLembrar(ps: Plano[], agora = Date.now()): Plano[] {
  const d = new Date(agora);
  return ps.filter((p) => {
    if (p.arquivado || p.pendente || !p.lembrete || !proximoItem(p)) return false;
    const l = p.lembrete;
    if (l.dias.length && !l.dias.includes(d.getDay())) return false;
    if (l.lembradoEm === dia(agora)) return false;
    const [h, m] = l.hora.split(":").map(Number);
    const alvo = new Date(d); alvo.setHours(h, m, 0, 0);
    return agora >= alvo.getTime() && agora - alvo.getTime() < 30 * 60_000;
  });
}

/** A frase do lembrete: o próximo item com o que importa dele. Pura. */
export function fraseDoLembrete(p: Plano): { titulo: string; corpo: string } {
  const prox = proximoItem(p);
  if (!prox) return { titulo: `${p.emoji} ${p.titulo}`, corpo: "Hora do seu plano." };
  const c = prox.campos ?? {};
  const extra = [c["Ano"], c["Onde assistir"] ?? c["Onde comprar"] ?? c["Onde"]].filter(Boolean).join(" · ");
  const verbo = p.tipo === "filmes" ? "Filme de hoje" : p.tipo === "series" ? "Episódio de hoje" : p.tipo === "livros" ? "Leitura de hoje" : p.tipo === "compras" && secaoDoItem(prox, p.tipo) === "Comprar" && (prox.secao ?? "Comprar") === "Comprar" ? "Falta comprar" : "Próximo";
  const { feitos, total } = progresso(p);
  return { titulo: `${p.emoji} ${p.titulo} (${feitos}/${total})`, corpo: `${verbo}: ${prox.titulo}${extra ? ` — ${extra}` : ""}` };
}

/** Acha um plano pelo nome falado ("tim burton" → "Filmes do Tim Burton"). Pura. */
export function acharPlano(ps: Plano[], trecho: string): Plano | undefined {
  const t = semAcento(trecho).toLowerCase().trim();
  if (!t) return undefined;
  const ativos = ps.filter((p) => !p.arquivado);
  return ativos.find((p) => semAcento(p.titulo).toLowerCase() === t)
    ?? ativos.find((p) => semAcento(p.titulo).toLowerCase().includes(t))
    ?? ativos.find((p) => t.split(/\s+/).filter((w) => w.length >= 4).some((w) => semAcento(p.titulo).toLowerCase().includes(w)));
}

/** Acha itens pelo nome ("edward" → "Edward Mãos de Tesoura"). Pura. */
export function acharItens(p: Plano, trechos: string[]): ItemPlano[] {
  const achados: ItemPlano[] = [];
  for (const tr of trechos) {
    const t = semAcento(tr).toLowerCase().trim();
    if (!t) continue;
    const i = p.itens.find((x) => semAcento(x.titulo).toLowerCase() === t) ?? p.itens.find((x) => semAcento(x.titulo).toLowerCase().includes(t));
    if (i && !achados.includes(i)) achados.push(i);
  }
  return achados;
}

// ── com o disco ──────────────────────────────────────────────────────────────

export function listarPlanos(incluirArquivados = false): Plano[] {
  return todos().filter((p) => incluirArquivados || !p.arquivado).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}
export function obterPlano(id: string): Plano | undefined { return todos().find((p) => p.id === id); }

export function criarPlano(d: { titulo: string; tipo?: unknown; modelo?: ModeloPlano; descricao?: string; itens?: Omit<ItemPlano, "id" | "feito">[]; prazo?: number; lembrete?: { hora: string; dias?: number[] }; pendente?: Plano["pendente"] }): Plano {
  const agora = Date.now();
  const tipo = tipoValido(d.tipo);
  const p: Plano = {
    id: novoId(), titulo: d.titulo.trim().slice(0, 80) || "Plano", tipo, emoji: EMOJI[tipo],
    ...(d.modelo ? { modelo: d.modelo } : {}),
    ...(d.descricao?.trim() ? { descricao: d.descricao.trim().slice(0, 200) } : {}),
    itens: (d.itens ?? []).map((i) => ({ ...i, id: novoId(), feito: false })),
    ...(d.prazo ? { prazo: d.prazo } : {}),
    ...(d.lembrete ? { lembrete: { hora: d.lembrete.hora, dias: d.lembrete.dias ?? [] } } : {}),
    ...(d.pendente ? { pendente: d.pendente } : {}),
    criadoEm: agora, atualizadoEm: agora,
  };
  gravar([...todos(), p]);
  return p;
}

/** `em`: a hora da mudança dele; null = foi o app (não conta como mudança dele). */
function mudar(id: string, f: (p: Plano) => Plano | null, em: number | null = Date.now()): Plano | null {
  const ps = todos();
  const i = ps.findIndex((p) => p.id === id);
  if (i < 0) return null;
  const novo = f(structuredClone(ps[i]));
  if (!novo) return null;
  if (em === null) novo.mudouEm ??= ps[i].atualizadoEm; else novo.mudouEm = Math.max(novo.mudouEm ?? 0, em);
  novo.atualizadoEm = Date.now();
  ps[i] = novo;
  gravar(ps);
  return novo;
}

export function marcarItem(planoId: string, itemId: string, feito: boolean, em = Date.now()): Plano | null {
  return mudar(planoId, (p) => {
    const it = p.itens.find((x) => x.id === itemId);
    if (!it) return null;
    it.feito = feito;
    if (feito) it.feitoEm = em; else delete it.feitoEm;
    carimbar(it, ["feito"], em);
    return p;
  }, em);
}

export function adicionarItens(planoId: string, itens: Omit<ItemPlano, "id" | "feito">[], em = Date.now()): Plano | null {
  return mudar(planoId, (p) => {
    const ja = new Set(p.itens.map((x) => semAcento(x.titulo).toLowerCase()));
    for (const i of itens) if (!ja.has(semAcento(i.titulo).toLowerCase())) p.itens.push({ ...i, id: novoId(), feito: false, mudouEm: em });
    return p;
  }, em);
}

/**
 * 20/12: itens que vêm de fora (o Classroom) e voltam a cada leitura: o link é a identidade.
 * O que já existe tem título, seção, prazo, resumo e campos atualizados; "feito" só passa a
 * true (entregou lá) — se ele marcou à mão aqui, a leitura não desmarca. Novos entram no fim.
 */
export function sincronizarItens(planoId: string, itens: (Omit<ItemPlano, "id" | "feito"> & { link: string; feito: boolean })[]): { plano: Plano | null; novos: number } {
  let novos = 0;
  const plano = mudar(planoId, (p) => {
    const porLink = new Map(p.itens.filter((x) => x.link).map((x) => [x.link, x]));
    for (const i of itens) {
      const ja = porLink.get(i.link);
      const agora = Date.now();
      if (!ja) { p.itens.push({ ...i, id: novoId(), ...(i.feito ? { feitoEm: agora } : {}), mudouEm: agora }); novos++; continue; }
      const antes = JSON.stringify([ja.titulo, ja.secao, ja.prazo, ja.resumo, ja.campos, ja.feito]);
      ja.titulo = i.titulo;
      if (i.secao) ja.secao = i.secao;
      if (i.prazo) ja.prazo = i.prazo; else delete ja.prazo;
      if (i.resumo) ja.resumo = i.resumo;
      if (i.campos) ja.campos = i.campos;
      if (i.feito && !ja.feito) { ja.feito = true; ja.feitoEm = agora; }
      if (JSON.stringify([ja.titulo, ja.secao, ja.prazo, ja.resumo, ja.campos, ja.feito]) !== antes) ja.mudouEm = agora;
    }
    return p;
  });
  return { plano, novos };
}

/** 14/12: muda título, seção, preço ou prazo de um item ("põe o cabo em Comprar, uns 40"). */
export function editarItem(planoId: string, itemId: string, m: { titulo?: string; secao?: string | null; preco?: number | null; precoEstimado?: string | null; link?: string | null; prazo?: number | null }, em = Date.now()): Plano | null {
  return mudar(planoId, (p) => {
    const it = p.itens.find((x) => x.id === itemId);
    if (!it) return null;
    const antes = { ...it };
    if (m.titulo?.trim()) it.titulo = m.titulo.trim().slice(0, 120);
    if (m.secao === null) delete it.secao; else if (m.secao?.trim()) it.secao = m.secao.trim().slice(0, 30);
    if (m.preco === null) { delete it.preco; delete it.precoEstimado; } else if (typeof m.preco === "number" && Number.isFinite(m.preco)) it.preco = m.preco;
    if (m.precoEstimado === null) delete it.precoEstimado; else if (m.precoEstimado) it.precoEstimado = m.precoEstimado.slice(0, 40);
    if (m.link === null) delete it.link; else if (m.link && /^https?:\/\/\S+$/.test(m.link)) it.link = m.link;
    if (m.prazo === null) delete it.prazo; else if (m.prazo) it.prazo = m.prazo;
    carimbar(it, (["titulo", "secao", "preco", "link", "prazo"] as const).filter((c) => it[c] !== antes[c]), em);
    return p;
  }, em);
}

/** 14/12: quantas vezes a pesquisa de preço já tentou (0 = nada pendente). */
export function definirPrecosPendentes(id: string, n: number): void {
  mudar(id, (p) => { if (n > 0) p.precosPendentes = n; else delete p.precosPendentes; return p; }, null);
}

/** Os planos com preço esperando a pesquisa. */
export function planosComPrecoPendente(): Plano[] {
  return todos().filter((p) => !p.arquivado && (p.precosPendentes ?? 0) > 0);
}

export function removerItem(planoId: string, itemId: string, em = Date.now()): Plano | null {
  return mudar(planoId, (p) => ({ ...p, itens: p.itens.filter((x) => x.id !== itemId) }), em);
}

export function moverItem(planoId: string, itemId: string, para: number): Plano | null {
  return mudar(planoId, (p) => {
    const i = p.itens.findIndex((x) => x.id === itemId);
    if (i < 0) return null;
    const [it] = p.itens.splice(i, 1);
    p.itens.splice(Math.max(0, Math.min(para, p.itens.length)), 0, it);
    return p;
  });
}

/**
 * 15/12: a seção de um item que veio sem ela, pelo nome ("Pendrive 64GB" → Comprar). Ao trocar um
 * plano para "Seções" (pela pílula ou pela voz), o que estava em fichas ia todo para "Outros". Pura.
 */
export function secaoDoItem(i: Pick<ItemPlano, "titulo" | "preco">, tipo?: TipoPlano): string {
  return pistaDeSecao(i) ?? (tipo === "compras" ? "Comprar" : "Fazer");
}

/** A seção que o nome indica, ou null se ele não diz nada ("Series 360"). Pura. */
export function pistaDeSecao(i: Pick<ItemPlano, "titulo" | "preco">): string | null {
  const t = semAcento(i.titulo).toLowerCase();
  if (/\b(baix\w*|download|instal\w*|tema|app|aplicativo|jogo|rom|iso|god'?s?|loja|emulador|mod|patch|atualiza\w*|orbita|xcloud)\b/.test(t)) return "Baixar";
  // Serviço com preço (a limpeza de R$100) é de fazer, não de comprar.
  if (/\b(limp\w*|consert\w*|arrum\w*|lav\w*|levar|marcar|agend\w*|ligar|organiz\w*|servico|manutencao|formatar|trocar a|pagar)\b/.test(t)) return "Fazer";
  if (typeof i.preco === "number" || /\b(compr\w*|pendrive|cabo|hdmi|controle|fone|carregador|cartao|ssd|hd|memoria|mouse|teclado|monitor|r\$|preco)\b/.test(t)) return "Comprar";
  return null;
}

/** Seções para os itens que não têm: pela pista do nome; sem pista, a do item de cima (ele fala em blocos). Pura. */
export function secoesSugeridas(itens: Pick<ItemPlano, "titulo" | "preco" | "secao">[], tipo?: TipoPlano): string[] {
  const pistas = itens.map((i) => i.secao ?? pistaDeSecao(i));
  return pistas.map((s, k) => s ?? pistas.slice(0, k).reverse().find(Boolean) ?? pistas.slice(k + 1).find(Boolean) ?? (tipo === "compras" ? "Comprar" : "Fazer"));
}

/** O plano como está agora (para desfazer uma mudança da Ely). */
export function retratoDoPlano(id: string): Plano | undefined {
  const p = obterPlano(id);
  return p ? structuredClone(p) : undefined;
}

/** Volta o plano ao retrato (ou o recria, se foi apagado depois). */
export function restaurarPlano(r: Plano): void {
  const ps = todos();
  const i = ps.findIndex((p) => p.id === r.id);
  if (i >= 0) ps[i] = { ...r, atualizadoEm: Date.now() }; else ps.push({ ...r, atualizadoEm: Date.now() });
  gravar(ps);
}

export function editarPlano(id: string, m: { titulo?: string; descricao?: string | null; lembrete?: { hora: string; dias?: number[] } | null; prazo?: number | null; arquivado?: boolean; modelo?: ModeloPlano }, em = Date.now()): Plano | null {
  return mudar(id, (p) => {
    carimbar(p, Object.keys(m).filter((k) => m[k as keyof typeof m] !== undefined), em);
    if (m.modelo) p.modelo = m.modelo;
    // 15/12: virou seções → cada item sem seção ganha a sua pelo nome.
    if (m.modelo === "secoes") { const sug = secoesSugeridas(p.itens, p.tipo); p.itens.forEach((it, k) => { it.secao ??= sug[k]; }); }
    if (m.titulo?.trim()) p.titulo = m.titulo.trim().slice(0, 80);
    if (m.descricao === null) delete p.descricao; else if (m.descricao !== undefined) p.descricao = m.descricao.slice(0, 200);
    if (m.lembrete === null) delete p.lembrete; else if (m.lembrete) p.lembrete = { hora: m.lembrete.hora, dias: m.lembrete.dias ?? [] };
    if (m.prazo === null) delete p.prazo; else if (m.prazo) p.prazo = m.prazo;
    if (m.arquivado !== undefined) p.arquivado = m.arquivado;
    return p;
  }, em);
}

export function apagarPlano(id: string): boolean {
  const ps = todos();
  if (!ps.some((p) => p.id === id)) return false;
  gravar(ps.filter((p) => p.id !== id));
  return true;
}

/**
 * As fichas que ficaram para depois: tenta de novo (até 12 vezes). Com fichas, os itens viram os da
 * pesquisa — mantendo marcado o que ele já tinha marcado — e o plano sai de "pendente".
 */
export async function completarFichasPendentes(enriquecer: (pedido: string, tipo: TipoPlano, jaFez: string[]) => Promise<{ descricao?: string; itens: (Omit<ItemPlano, "id" | "feito"> & { feito?: boolean })[] } | null>): Promise<Plano[]> {
  const prontos: Plano[] = [];
  for (const p of todos().filter((x) => x.pendente && !x.arquivado)) {
    const pend = p.pendente!;
    const fichas = await enriquecer(pend.pedido, p.tipo, pend.jaFez).catch(() => null);
    const novo = mudar(p.id, (q) => {
      if (!fichas?.itens.length) {
        q.pendente = pend.tentativas >= 11 ? undefined : { ...pend, tentativas: pend.tentativas + 1 };
        return q;
      }
      // O item que já existia mantém o id e a marca: o celular pode estar com uma mudança dele na fila.
      const antigos = new Map(q.itens.map((i) => [semAcento(i.titulo).toLowerCase(), i]));
      q.itens = fichas.itens.map(({ feito, ...i }) => {
        const ja = antigos.get(semAcento(i.titulo).toLowerCase());
        return { ...i, id: ja?.id ?? novoId(), feito: !!feito || !!ja?.feito, ...(ja?.mudouEm ? { mudouEm: ja.mudouEm } : {}), ...(ja?.mudou ? { mudou: ja.mudou } : {}) };
      });
      if (fichas.descricao && !q.descricao) q.descricao = fichas.descricao;
      delete q.pendente;
      return q;
    }, null);
    if (novo && !novo.pendente && fichas?.itens.length) prontos.push(novo);
  }
  return prontos;
}

/** Marca que o lembrete de hoje já tocou. */
export function marcarLembrado(id: string, agora = Date.now()): void {
  mudar(id, (p) => (p.lembrete ? { ...p, lembrete: { ...p.lembrete, lembradoEm: dia(agora) } } : p), null);
}

/**
 * 16/12: o celular agenda o lembrete do plano nele mesmo (toca sem internet). Ele avisa ao ler os
 * planos; enquanto avisar (últimos 7 dias), o PC não manda o push do lembrete — senão tocava duas vezes.
 */
export function marcarCelularLembra(agora = Date.now()): void { store.set("celularLembraEm", agora); }
export function celularLembraPlanos(agora = Date.now()): boolean { return agora - (store.get("celularLembraEm") ?? 0) < 7 * 24 * 3600_000; }

/** Os planos que tocam agora (e já ficam marcados). */
export function lembrarPlanosAgora(agora = Date.now()): { plano: Plano; titulo: string; corpo: string }[] {
  const saida = planosParaLembrar(todos(), agora).map((p) => ({ plano: p, ...fraseDoLembrete(p) }));
  for (const s of saida) marcarLembrado(s.plano.id, agora);
  return saida;
}
