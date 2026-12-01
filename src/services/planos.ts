import Store from "electron-store";
import * as crypto from "node:crypto";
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

export type TipoPlano = "filmes" | "series" | "livros" | "compras" | "estudo" | "trabalho" | "evento" | "geral";
export const TIPOS: TipoPlano[] = ["filmes", "series", "livros", "compras", "estudo", "trabalho", "evento", "geral"];
const EMOJI: Record<TipoPlano, string> = { filmes: "🎬", series: "📺", livros: "📚", compras: "🛒", estudo: "📝", trabalho: "💼", evento: "📅", geral: "✨" };

export interface ItemPlano {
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
}

export interface LembreteDoPlano {
  /** "19:00" */
  hora: string;
  /** Dias da semana (0 = domingo). Vazio = todo dia. */
  dias: number[];
  /** Último dia (AAAA-MM-DD) em que lembrou — não repete no mesmo dia. */
  lembradoEm?: string;
}

export interface Plano {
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
  /** 01/12: a pesquisa estava sem cota quando ele pediu — as fichas chegam depois (ver `completarFichasPendentes`). */
  pendente?: { pedido: string; jaFez: string[]; tentativas: number };
}

const store = new Store<{ planos: Plano[] }>({ name: "planos", defaults: { planos: [] } });
let aoMudar: () => void = () => {};
export function avisarQuandoMudarPlanos(f: () => void): void { aoMudar = f; }
function todos(): Plano[] { return store.get("planos"); }
function gravar(ps: Plano[]): void { store.set("planos", ps); aoMudar(); }
const novoId = () => crypto.randomBytes(6).toString("hex");

// ── puros ────────────────────────────────────────────────────────────────────

export function tipoValido(t: unknown): TipoPlano {
  return TIPOS.includes(t as TipoPlano) ? (t as TipoPlano) : "geral";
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
    saida.push({ titulo, ...(resumo ? { resumo } : {}), ...(Object.keys(campos).length ? { campos } : {}), ...(link ? { link } : {}) });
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
  const verbo = p.tipo === "filmes" ? "Filme de hoje" : p.tipo === "series" ? "Episódio de hoje" : p.tipo === "livros" ? "Leitura de hoje" : p.tipo === "compras" ? "Falta comprar" : "Próximo passo";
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

export function criarPlano(d: { titulo: string; tipo?: unknown; descricao?: string; itens?: Omit<ItemPlano, "id" | "feito">[]; prazo?: number; lembrete?: { hora: string; dias?: number[] }; pendente?: Plano["pendente"] }): Plano {
  const agora = Date.now();
  const tipo = tipoValido(d.tipo);
  const p: Plano = {
    id: novoId(), titulo: d.titulo.trim().slice(0, 80) || "Plano", tipo, emoji: EMOJI[tipo],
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

function mudar(id: string, f: (p: Plano) => Plano | null): Plano | null {
  const ps = todos();
  const i = ps.findIndex((p) => p.id === id);
  if (i < 0) return null;
  const novo = f(structuredClone(ps[i]));
  if (!novo) return null;
  novo.atualizadoEm = Date.now();
  ps[i] = novo;
  gravar(ps);
  return novo;
}

export function marcarItem(planoId: string, itemId: string, feito: boolean): Plano | null {
  return mudar(planoId, (p) => {
    const it = p.itens.find((x) => x.id === itemId);
    if (!it) return null;
    it.feito = feito;
    if (feito) it.feitoEm = Date.now(); else delete it.feitoEm;
    return p;
  });
}

export function adicionarItens(planoId: string, itens: Omit<ItemPlano, "id" | "feito">[]): Plano | null {
  return mudar(planoId, (p) => {
    const ja = new Set(p.itens.map((x) => semAcento(x.titulo).toLowerCase()));
    for (const i of itens) if (!ja.has(semAcento(i.titulo).toLowerCase())) p.itens.push({ ...i, id: novoId(), feito: false });
    return p;
  });
}

export function removerItem(planoId: string, itemId: string): Plano | null {
  return mudar(planoId, (p) => ({ ...p, itens: p.itens.filter((x) => x.id !== itemId) }));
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

export function editarPlano(id: string, m: { titulo?: string; descricao?: string | null; lembrete?: { hora: string; dias?: number[] } | null; prazo?: number | null; arquivado?: boolean }): Plano | null {
  return mudar(id, (p) => {
    if (m.titulo?.trim()) p.titulo = m.titulo.trim().slice(0, 80);
    if (m.descricao === null) delete p.descricao; else if (m.descricao !== undefined) p.descricao = m.descricao.slice(0, 200);
    if (m.lembrete === null) delete p.lembrete; else if (m.lembrete) p.lembrete = { hora: m.lembrete.hora, dias: m.lembrete.dias ?? [] };
    if (m.prazo === null) delete p.prazo; else if (m.prazo) p.prazo = m.prazo;
    if (m.arquivado !== undefined) p.arquivado = m.arquivado;
    return p;
  });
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
      const marcados = new Set(q.itens.filter((i) => i.feito).map((i) => semAcento(i.titulo).toLowerCase()));
      q.itens = fichas.itens.map(({ feito, ...i }) => ({ ...i, id: novoId(), feito: !!feito || marcados.has(semAcento(i.titulo).toLowerCase()) }));
      if (fichas.descricao && !q.descricao) q.descricao = fichas.descricao;
      delete q.pendente;
      return q;
    });
    if (novo && !novo.pendente && fichas?.itens.length) prontos.push(novo);
  }
  return prontos;
}

/** Marca que o lembrete de hoje já tocou. */
export function marcarLembrado(id: string, agora = Date.now()): void {
  mudar(id, (p) => (p.lembrete ? { ...p, lembrete: { ...p.lembrete, lembradoEm: dia(agora) } } : p));
}

/** Os planos que tocam agora (e já ficam marcados). */
export function lembrarPlanosAgora(agora = Date.now()): { plano: Plano; titulo: string; corpo: string }[] {
  const saida = planosParaLembrar(todos(), agora).map((p) => ({ plano: p, ...fraseDoLembrete(p) }));
  for (const s of saida) marcarLembrado(s.plano.id, agora);
  return saida;
}
