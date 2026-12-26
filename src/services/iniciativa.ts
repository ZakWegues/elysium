import Store from "electron-store";
import { getConfig } from "../main/config";
import { pendentesDeAcompanhamento, marcarAcompanhado } from "./acompanhamento";
import { assuntosDoBriefing } from "./assuntosDoBriefing";
import { climaAgora } from "./clima";
import { conversasNovas, importancia } from "./notificacoesDoCelular";
import { novidadesEmCache } from "./novidades";
import { listarTarefas } from "./tarefas";
import { eventosDoDia } from "./agenda";
import { semAcento } from "./texto";

/**
 * A Ely puxa conversa (25/11 — "só o fato do Elysium iniciar uma conversa já me deixa feliz"). De
 * tempos em tempos ela olha o que sabe e escolhe, no máximo, UMA coisa que vale dizer. As regras vêm
 * do que irrita nos outros assistentes: poucas vezes por dia, espaçadas, nunca sobre o que já foi
 * dito ou feito, nada em jogo, foco ou de noite; e o tipo que ele dispensa para de aparecer. Ela só
 * conversa e oferece: agir continua precisando do sim dele. Tudo puro, menos o fim do arquivo.
 */
export type TipoDeIniciativa = "compromisso" | "tarefa" | "acompanhamento" | "mensagem" | "novidade" | "clima" | "saudade";
export interface Iniciativa {
  id: string; tipo: TipoDeIniciativa; texto: string;
  /** Por que ela está falando disso (aparece embaixo). */
  porque: string;
  /** Um próximo passo pronto: o que aparece no botão e o pedido que ele manda. */
  passo?: { rotulo: string; pedido: string };
  peso: number;
  /** 21/12: o assunto que dá para bloquear sozinho ("nunca mais sobre X"). */
  assunto?: string;
}

export interface Fatos {
  agora: Date;
  eventos: { titulo: string; inicio: number }[];
  tarefas: { id: string; texto: string; prazo?: number; feita: boolean }[];
  acompanhamentos: { id: string; pergunta: string }[];
  /** Conversas do celular importantes e paradas (quem mandou e há quantos minutos). */
  mensagens: { quem: string; app: string; em: number }[];
  novidades: { tema: string; topicos: string[] }[];
  chuvaEm: { hora: number; texto: string } | null;
  ultimaConversa: number;
}

const MIN = 60_000;
const minutos = (ms: number) => Math.max(1, Math.round(ms / MIN));
const semFim = (t: string) => t.replace(/[.!?]+$/, "");

/** Tudo o que daria para dizer agora, sem filtro. Pura. */
export function candidatas(f: Fatos): Iniciativa[] {
  const t = f.agora.getTime(), dia = f.agora.toDateString(), h = f.agora.getHours();
  const saida: Iniciativa[] = [];
  for (const e of f.eventos) {
    const falta = e.inicio - t;
    if (falta > 20 * MIN && falta < 75 * MIN) saida.push({ id: `c:${e.inicio}:${e.titulo}`, tipo: "compromisso", peso: 10, texto: `Daqui a ${minutos(falta)} minutos você tem ${semFim(e.titulo)}. Quer que eu te lembre dez minutos antes?`, porque: "está na sua agenda", passo: { rotulo: "Lembra, sim", pedido: `me lembra de ${semFim(e.titulo)} em ${Math.max(5, minutos(falta) - 10)} minutos` } });
  }
  if (h >= 17) {
    const deHoje = f.tarefas.filter((x) => !x.feita && x.prazo && x.prazo > t - 12 * 60 * MIN && new Date(x.prazo).toDateString() === f.agora.toDateString());
    if (deHoje.length) saida.push({ id: `t:${dia}:${deHoje[0].id}`, tipo: "tarefa", peso: 7, texto: deHoje.length === 1 ? `Ainda falta “${semFim(deHoje[0].texto)}” para hoje. Faz agora ou passo para amanhã?` : `Faltam ${deHoje.length} tarefas para hoje, a primeira é “${semFim(deHoje[0].texto)}”. Quer que eu passe alguma para amanhã?`, porque: "vence hoje", passo: { rotulo: "Passa para amanhã", pedido: `adia ${semFim(deHoje[0].texto)} para amanhã` } });
  }
  for (const a of f.acompanhamentos.slice(0, 1)) saida.push({ id: a.id, tipo: "acompanhamento", peso: 6, texto: a.pergunta, porque: "você tinha me contado" });
  for (const m of f.mensagens) {
    const ha = t - m.em;
    if (ha > 40 * MIN && ha < 6 * 60 * MIN) saida.push({ id: `m:${semAcento(m.quem)}:${dia}`, tipo: "mensagem", peso: 8, texto: `${m.quem} te mandou mensagem no ${m.app} há ${ha < 90 * MIN ? `${minutos(ha)} minutos` : `${Math.round(ha / (60 * MIN))} horas`} e parece importante. Quer que eu leia?`, porque: "é de alguém importante, e você ainda não viu", passo: { rotulo: "Lê para mim", pedido: `o que ${m.quem} me mandou` } });
  }
  for (const n of f.novidades) {
    const topico = n.topicos[0];
    if (topico) saida.push({ id: `n:${semAcento(topico).slice(0, 60)}`, tipo: "novidade", peso: 4, assunto: n.tema, texto: `Vi uma coisa sobre ${n.tema}: ${semFim(topico)}. Quer que eu conte mais?`, porque: `você acompanha ${n.tema}`, passo: { rotulo: "Conta mais", pedido: `conta mais sobre: ${semFim(topico)}` } });
  }
  if (f.chuvaEm && f.chuvaEm.hora > h && f.chuvaEm.hora - h <= 3 && h >= 8) saida.push({ id: `w:${dia}`, tipo: "clima", peso: 5, texto: `Vem ${f.chuvaEm.texto} lá pelas ${f.chuvaEm.hora}h. Se for sair, leva guarda-chuva.`, porque: "a previsão mudou" });
  // Um oi no fim da tarde, se passou o dia sem se falar. Vale pouco: só quando não há mais nada.
  if (h >= 18 && h < 21 && t - f.ultimaConversa > 9 * 60 * MIN) saida.push({ id: `s:${dia}`, tipo: "saudade", peso: 1, texto: "Hoje a gente quase não se falou. Como foi o seu dia?", porque: "passou o dia sem conversa" });
  return saida;
}

/** Fala de algum assunto que ele não quer? Palavra inteira, sem ligar para acento. Pura. */
export function falaDeAssunto(i: Pick<Iniciativa, "texto" | "porque">, assuntos: string[]): boolean {
  const t = ` ${semAcento(`${i.texto} ${i.porque}`).replace(/[^a-z0-9]+/g, " ")} `;
  return assuntos.some((a) => { const n = semAcento(a).replace(/[^a-z0-9]+/g, " ").trim(); return n.length > 1 && t.includes(` ${n} `); });
}

export interface EstadoDaIniciativa {
  /** Quando ela falou por iniciativa própria (só hoje interessa). `texto` e `op` (21/12): para rever e avaliar depois. */
  ditas: { id: string; tipo: TipoDeIniciativa; em: number; texto?: string; assunto?: string; op?: "gostou" | "nao" }[];
  /** Quanto ele gosta de cada tipo: começa em 1; 👎 corta pela metade, 👍 sobe um pouco. */
  gosto: Partial<Record<TipoDeIniciativa, number>>;
  /** O mesmo peso por assunto ("futebol", sem acento) e por parte do dia: "não gostei" às 9h ensina a hora também. */
  gostoAssunto?: Record<string, number>;
  gostoHora?: Partial<Record<Faixa, number>>;
}

export type Faixa = "manha" | "tarde" | "noite";
export const faixaDe = (d: Date): Faixa => (d.getHours() < 12 ? "manha" : d.getHours() < 18 ? "tarde" : "noite");

export const GOSTO_MINIMO = 0.3;
const INTERVALO_MS = 90 * MIN;

/** A que vale dizer agora, ou nenhuma. Pura. */
export function escolher(cands: Iniciativa[], e: EstadoDaIniciativa, o: { agora: Date; porDia: number; ocupado: boolean; semAssuntos?: string[] }): Iniciativa | null {
  const t = o.agora.getTime(), h = o.agora.getHours() + o.agora.getMinutes() / 60;
  if (o.porDia <= 0 || o.ocupado || h < 8 || h >= 22.5) return null;
  const hoje = e.ditas.filter((d) => new Date(d.em).toDateString() === o.agora.toDateString());
  if (hoje.length >= o.porDia) return null;
  const ultima = Math.max(0, ...e.ditas.map((d) => d.em));
  const jaDitas = new Set(e.ditas.map((d) => d.id));
  const doAssunto = (c: Iniciativa) => (c.assunto ? e.gostoAssunto?.[semAcento(c.assunto)] ?? 1 : 1);
  // Compromisso tem a hora dele: o que se aprende do horário não vale para ele.
  const daHora = (c: Iniciativa) => (c.tipo === "compromisso" ? 1 : e.gostoHora?.[faixaDe(o.agora)] ?? 1);
  const validas = cands.filter((c) => !jaDitas.has(c.id) && !falaDeAssunto(c, o.semAssuntos ?? [])
    && (e.gosto[c.tipo] ?? 1) >= GOSTO_MINIMO && doAssunto(c) >= GOSTO_MINIMO && daHora(c) >= GOSTO_MINIMO
    // Novidade: uma por dia; o resto vai no briefing.
    && !(c.tipo === "novidade" && hoje.some((d) => d.tipo === "novidade")))
    .map((c) => ({ c, p: c.peso * (e.gosto[c.tipo] ?? 1) * doAssunto(c) })).sort((a, b) => b.p - a.p);
  const melhor = validas[0];
  if (!melhor) return null;
  // Compromisso não espera o intervalo; o resto sim, e mais ainda na parte do dia de que ele não gosta.
  if (melhor.c.tipo !== "compromisso" && t - ultima < INTERVALO_MS / Math.min(1, daHora(melhor.c))) return null;
  return melhor.c;
}

/** 👍/👎 de um tipo. `corte` = quanto sobra num 👎. Pura. */
export function novoGosto(atual: number | undefined, gostou: boolean, corte = 0.5): number {
  const v = atual ?? 1;
  return Math.max(0.05, Math.min(1.6, gostou ? v + 0.15 : v * corte));
}

/**
 * O que um 👍/👎 ensina. Com assunto, a culpa é do assunto e o tipo quase não mexe (não gostar de uma
 * notícia de futebol não cala todas as novidades); a parte do dia aprende devagar. Pura.
 */
export function aprender(e: EstadoDaIniciativa, d: { tipo: TipoDeIniciativa; em: number; assunto?: string }, gostou: boolean): void {
  e.gosto[d.tipo] = novoGosto(e.gosto[d.tipo], gostou, d.assunto ? 0.85 : 0.5);
  if (d.assunto) { const a = semAcento(d.assunto); e.gostoAssunto = { ...e.gostoAssunto, [a]: novoGosto(e.gostoAssunto?.[a], gostou) }; }
  if (d.tipo !== "compromisso") { const f = faixaDe(new Date(d.em)); e.gostoHora = { ...e.gostoHora, [f]: novoGosto(e.gostoHora?.[f], gostou, 0.8) }; }
}

const NA_FAIXA: Record<Faixa, string> = { manha: "de manhã", tarde: "à tarde", noite: "à noite" };
/** O que ela aprendeu, em frases curtas, para ele ver e poder desfazer. Pura. */
export function oQueAprendi(e: EstadoDaIniciativa): string[] {
  const diz = (v: number, sobre: string) => (v < GOSTO_MINIMO ? [`Não falo mais ${sobre}`] : v < 0.75 ? [`Falo menos ${sobre}`] : v > 1.25 ? [`Falo mais ${sobre}`] : []);
  return [
    ...Object.entries(e.gostoAssunto ?? {}).flatMap(([a, v]) => diz(v, `de ${a}`)),
    ...(Object.keys(NA_FAIXA) as Faixa[]).flatMap((f) => diz(e.gostoHora?.[f] ?? 1, NA_FAIXA[f])),
  ].slice(0, 8);
}

/** "Para de me avisar disso", "não quero esse tipo de aviso", "adorei você ter falado". Pura. */
export function opiniaoSobreIniciativa(texto: string): "gostou" | "nao" | null {
  const t = semAcento(texto).replace(/[.!]+$/, "").trim();
  if (t.length > 90) return null;
  if (/^(?:nao (?:quero|precisa|me (?:avisa|fala|manda))|para de|pare de|chega de).{0,40}\b(?:aviso|avisos|avisar|disso|desse tipo|isso|falar disso)\b/.test(t)) return "nao";
  if (/^(?:gostei|adorei|curti|bom saber|continua).{0,40}\b(?:avis\w+|falado|lembrado|isso|assim)\b/.test(t)) return "gostou";
  return null;
}

// ── store e fatos ───────────────────────────────────────────────────────────────────────────

const store = new Store<{ estado: EstadoDaIniciativa }>({ name: "iniciativa", defaults: { estado: { ditas: [], gosto: {} } } });
function estado(): EstadoDaIniciativa {
  const e = store.get("estado");
  return { ditas: Array.isArray(e?.ditas) ? e.ditas : [], gosto: { ...e?.gosto }, gostoAssunto: { ...e?.gostoAssunto }, gostoHora: { ...e?.gostoHora } };
}

let ultima: { i: Iniciativa; em: number } | null = null;
export function ultimaIniciativa(agora = Date.now()): Iniciativa | null {
  return ultima && agora - ultima.em < 30 * MIN ? ultima.i : null;
}

async function juntarFatos(agora: Date, ultimaConversa: number): Promise<Fatos> {
  const t = agora.getTime();
  const seguro = async <T>(fn: () => Promise<T> | T, v: T): Promise<T> => { try { return await fn(); } catch { return v; } };
  const querem = new Set(assuntosDoBriefing());
  return {
    agora, ultimaConversa,
    eventos: await seguro(async () => ((await eventosDoDia(0)) ?? []).filter((e) => !e.diaInteiro).map((e) => ({ titulo: e.titulo, inicio: e.inicio })), []),
    tarefas: await seguro(() => listarTarefas().map((x) => ({ id: x.id, texto: x.texto, prazo: x.prazo, feita: !!x.feita })), []),
    acompanhamentos: await seguro(() => pendentesDeAcompanhamento(t), []),
    mensagens: await seguro(() => conversasNovas(undefined, t).filter((c) => importancia(c, { pessoas: getConfig().notifPessoas ?? [] }) >= 4).map((c) => ({ quem: c.quem, app: c.app, em: c.em })), []),
    novidades: await seguro(() => (novidadesEmCache(agora) ?? []).filter((n) => querem.has(n.tema) && n.tema !== "GitHub"), []),
    chuvaEm: await seguro(async () => { const h = (await climaAgora())?.horas?.find((x) => x.chuva); return h ? { hora: h.hora, texto: "chuva" } : null; }, null),
  };
}

/** A hora de olhar (o main chama a cada 10 min). Devolve o que dizer, já anotado como dito. */
export async function olharIniciativa(o: { ocupado: boolean; ultimaConversa: number }, agora = new Date()): Promise<Iniciativa | null> {
  const porDia = getConfig().iniciativasPorDia ?? 4;
  if (porDia <= 0 || o.ocupado) return null;
  const e = estado();
  const i = escolher(candidatas(await juntarFatos(agora, o.ultimaConversa)), e, { agora, porDia, ocupado: o.ocupado, semAssuntos: getConfig().iniciativasSemAssuntos ?? [] });
  if (!i) return null;
  e.ditas = [...e.ditas, { id: i.id, tipo: i.tipo, em: agora.getTime(), texto: i.texto, ...(i.assunto ? { assunto: i.assunto } : {}) }].slice(-300)
    // O texto só serve para rever os últimos dias; não vira um diário guardado para sempre.
    .map((d) => (agora.getTime() - d.em > 7 * 24 * 60 * MIN ? { id: d.id, tipo: d.tipo, em: d.em } : d));
  store.set("estado", e);
  if (i.tipo === "acompanhamento") marcarAcompanhado(i.id);
  ultima = { i, em: agora.getTime() };
  return i;
}

/** O que ele achou da última (ou da `id`, pelos botões). Devolve a fala, ou null se não achou de qual é. */
export function opinar(op: "gostou" | "nao", agora = Date.now(), id?: string): string | null {
  const e = estado();
  const alvo = id ?? ultimaIniciativa(agora)?.id;
  const i = [...e.ditas].reverse().find((d) => d.id === alvo);
  if (!i) return null;
  // Tocou duas vezes, ou mudou de ideia: conta só a última.
  if (i.op === op) return op === "gostou" ? "Boa, vou continuar avisando." : "Anotado, vou falar menos disso.";
  i.op = op;
  aprender(e, i, op === "gostou");
  store.set("estado", e);
  const chegou = (i.assunto ? e.gostoAssunto![semAcento(i.assunto)] : e.gosto[i.tipo]!) < GOSTO_MINIMO;
  return op === "gostou" ? "Boa, vou continuar avisando." : chegou ? `Certo, não falo mais ${i.assunto ? `de ${i.assunto}` : "disso"} por conta própria.` : `Anotado, vou falar menos ${i.assunto ? `de ${i.assunto}` : "disso"}.`;
}

// ── o controle dele (21/12) ─────────────────────────────────────────────────────────────────

const ROTULOS: Record<TipoDeIniciativa, string> = {
  compromisso: "Compromisso chegando", tarefa: "Tarefa do dia", acompanhamento: "Como foi aquilo", mensagem: "Mensagem importante",
  novidade: "Novidades do que acompanho", clima: "Chuva a caminho", saudade: "Só um oi",
};
export const MAX_POR_DIA = 6;

export interface ControleDosAvisos {
  porDia: number;
  hoje: number;
  semAssuntos: string[];
  tipos: { tipo: TipoDeIniciativa; rotulo: string; ligado: boolean }[];
  recentes: { id: string; texto: string; em: number; assunto?: string; op?: "gostou" | "nao" }[];
  /** O que os "gostei" e "não gostei" já ensinaram sobre assunto e horário. */
  aprendi: string[];
}

/** Volta ao começo o que ela aprendeu de assunto e de horário (os tipos têm a chave deles). */
export function esquecerAprendido(): void { store.set("estado", { ...estado(), gostoAssunto: {}, gostoHora: {} }); }

export function controleDosAvisos(agora = new Date()): ControleDosAvisos {
  const e = estado();
  return {
    porDia: getConfig().iniciativasPorDia ?? 4,
    hoje: e.ditas.filter((d) => new Date(d.em).toDateString() === agora.toDateString()).length,
    semAssuntos: getConfig().iniciativasSemAssuntos ?? [],
    tipos: (Object.keys(ROTULOS) as TipoDeIniciativa[]).map((tipo) => ({ tipo, rotulo: ROTULOS[tipo], ligado: (e.gosto[tipo] ?? 1) >= GOSTO_MINIMO })),
    recentes: e.ditas.filter((d) => d.texto).slice(-5).reverse().map((d) => ({ id: d.id, texto: d.texto!, em: d.em, ...(d.assunto ? { assunto: d.assunto } : {}), ...(d.op ? { op: d.op } : {}) })),
    aprendi: oQueAprendi(e),
  };
}

/** Liga ou desliga um tipo inteiro (o mesmo peso que os 👎 mexem). */
export function ligarTipo(tipo: string, ligado: boolean): boolean {
  if (!(tipo in ROTULOS)) return false;
  const e = estado();
  e.gosto[tipo as TipoDeIniciativa] = ligado ? 1 : 0.05;
  store.set("estado", e);
  return true;
}

/** Os assuntos bloqueados, sem repetir e sem vazio. Pura. */
export function limparAssuntos(x: unknown): string[] {
  const vistos = new Set<string>();
  return (Array.isArray(x) ? x : []).filter((a): a is string => typeof a === "string").map((a) => a.trim().slice(0, 40)).filter((a) => {
    const n = semAcento(a);
    if (n.length < 2 || vistos.has(n)) return false;
    vistos.add(n);
    return true;
  }).slice(0, 30);
}
