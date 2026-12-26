import { importarTarefas, listarTarefasTodas, Tarefa } from "./tarefas";
import { exportarCorpo, importarCorpo, listarTreinos } from "./corpo";
import * as fs from "node:fs";
import { app } from "electron";
import Store from "electron-store";
import { AppConfig, getOverrides, patchDeConfigSeguro, setOverride } from "../main/config";
import { encaixar } from "./memoriaEncaixe";
import { addFact, listFacts, MEMORY_MAX_FACTS } from "./memoryStore";
import { createReminder, listPending, Reminder } from "./scheduler";
import { getAllPresets, PresetEntry, PresetsMap, savePreset } from "./presetsStore";
import { listarRotinas, Rotina, salvarRotina } from "./rotinas";
import { ChatSession, listSessions, mergeSession } from "./chatSessionsStore";
import { importarListas, Lista, listarListas } from "./listas";
import { Habito, importarHabitos, listarHabitos, listarMetas, Meta } from "./habitos";
import { Episodio, importarEpisodios, listarEpisodios } from "./episodios";
import { importarModos, modosParaBackup, type Modo } from "./modos";
import { importarCartoes, listarCartoes, type Cartao } from "./cartoes";
import { exportarJogos, importarJogos, type CopiaDosJogos } from "./biblioteca/estado";

/**
 * Exportar e importar tudo o que é do dono (bloco 96) — o seguro contra formatar o PC.
 *
 * Vai: memória, lembretes pendentes, presets, rotinas, conversas com a IA, os ajustes e o que as
 * fases seguintes criaram (ver `Backup`).
 * **Não vai, de propósito**: a chave da Groq e o token do servidor (segredos; o arquivo de
 * backup costuma parar em pendrive e nuvem), a Caixa de recados (os anexos têm até 5 MB
 * cada — um backup com eles viraria centenas de MB; os textos continuam no celular) e o
 * login do Spotify (refaz em um clique).
 *
 * Importar **soma, não substitui**: fato de memória repetido é ignorado, lembrete já
 * existente (mesmo texto e hora) também, preset e rotina com o mesmo nome ficam como estão,
 * e conversa passa pelo `mergeSession` — vence a versão mais nova. Importar o mesmo arquivo
 * duas vezes não duplica nada.
 */

export const FORMATO = "elysium-backup";

export interface Backup {
  formato: typeof FORMATO;
  versao: 1;
  criadoEm: number;
  app: string;
  memoria: string[];
  /** `id` desde a fase 18: as tarefas apontam para ele (backup antigo não tem). */
  lembretes: (Pick<Reminder, "text" | "dueAt" | "kind" | "weekday"> & { id?: string })[];
  presets: PresetsMap;
  rotinas: Omit<Rotina, "id" | "ultimaExecucao" | "ultimoResultado">[];
  conversas: ChatSession[];
  ajustes: Partial<AppConfig>;
  /** Bloco 135. Opcional: backup antigo não tem. */
  listas?: Lista[];
  /** Fase 16. Opcional: backup antigo não tem. */
  habitos?: Habito[];
  metas?: Meta[];
  /** Fase 17. */
  tarefas?: Tarefa[];
  /** Fase 18: treinos, perfil corporal, pesos e corridas. */
  corpo?: ReturnType<typeof exportarCorpo>;
  /** Fase 19: as conversas que a Ely lembra. */
  episodios?: Episodio[];
  /** Fase 20: os modos que ele criou (o catálogo vem com o app). */
  modos?: Modo[];
  /** Fase 20: cartões de revisão, com a caixa e o dia de voltar. */
  cartoes?: Cartao[];
  /** 25/12: jogos favoritos e escondidos, tempo jogado e lista de desejos. */
  jogos?: Partial<CopiaDosJogos>;
  /** 25/12: guardados que vão como estão no disco (ver `INTEIROS`). */
  inteiros?: Record<string, Record<string, unknown>>;
}

export interface ResumoImportacao {
  memoria: number;
  lembretes: number;
  presets: number;
  rotinas: number;
  conversas: number;
  ajustes: number;
  listas: number;
  habitos: number;
  /** Tarefas restauradas (fase 18 — antes somavam em `habitos`). */
  tarefas?: number;
  /** Treinos restaurados (fase 18). */
  corpo?: number;
  /** Conversas lembradas restauradas (fase 19). */
  episodios?: number;
  /** Modos criados por ele restaurados (fase 20). */
  modos?: number;
  cartoes?: number;
  /** Jogos favoritos e desejos restaurados. */
  jogos?: number;
  planos?: number;
  /** Respostas por tema, erros guardados, sessões, redações e leituras. */
  estudo?: number;
  /** Itens que não deu para restaurar (inválidos ou que falharam) — antes sumiam calados. */
  pulados?: number;
}

/** Ajustes que não viajam: dependem desta máquina e quebrariam em outra. */
const AJUSTES_LOCAIS = new Set<string>(["ollamaBaseUrl", "serverPort"]);

/**
 * 25/12: planos, estudo, gostos de música, telas salvas, comandos e vigias ficavam de fora, e quem
 * formatasse o PC perdia tudo isso. Vão as chaves abaixo de cada guardado (o que se baixa de novo, como
 * apostila e vídeo, não vai), e só entra item com os campos do tipo certo: um torto quebraria a tela depois.
 */
type Confere = (x: unknown) => boolean;
type Forma =
  /** `novosNoComeco`: a lista vai do mais novo para o mais velho e perde o fim ao encher, então o que está aqui vem primeiro. */
  | { lista: Confere; novosNoComeco?: true }
  /** `veioGanha`: quando o item da cópia vale mais que o daqui. */
  | { mapa: Confere; veioGanha?: (veio: any, aqui: any) => boolean }
  | { partes: Record<string, Forma> };

const ehObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const ehTexto: Confere = (x) => typeof x === "string";
const ehNumero: Confere = (x) => Number.isFinite(x);
const todos = (x: unknown, confere: Confere) => Array.isArray(x) && x.every(confere);
const com = (...campos: string[]) => (x: unknown): x is Record<string, unknown> => ehObjeto(x) && campos.every((c) => ehTexto(x[c]));

const INTEIROS: Record<string, Record<string, Forma>> = {
  planos: { planos: { lista: (x) => com("id", "titulo")(x) && todos(x.itens, com("titulo")) } },
  estudo: {
    temas: { mapa: (x) => ehObjeto(x) && ehNumero(x.ok) && ehNumero(x.n), veioGanha: (veio, aqui) => veio.n > aqui.n },
    erros: { lista: (x) => com("enunciado")(x) && todos(x.alternativas, ehTexto) },
    vistas: { mapa: ehNumero },
    historico: { lista: com("tipo", "prova") },
    redacoes: { lista: (x) => com("prova")(x) && ehNumero(x.max) },
    lidas: { lista: ehTexto },
    registradas: { lista: ehTexto },
  },
  gostos: { gostos: { partes: {
    estilos: { mapa: ehNumero },
    artistas: { mapa: com("nome") },
    musicas: { mapa: com("artista") },
    escutados: { mapa: com("nome") },
    aprendidos: { lista: com("tipo", "nome"), novosNoComeco: true },
  } } },
  "telas-salvas": { telas: { lista: com("id", "titulo", "programa"), novosNoComeco: true } },
  "comandos-ia": { meus: { lista: com("id", "nome", "instrucao") } },
  vigias: { vigias: { lista: com("id", "tipo", "alvo") } },
};

/** Soma o que veio ao que há aqui; o que está aqui ganha. O que veio torto fica fora e chama `pulou`. */
function juntar(aqui: unknown, veio: unknown, f: Forma, pulou: () => void): unknown {
  const serve = (certo: boolean) => { if (!certo) pulou(); return certo; };
  if (!serve("lista" in f ? Array.isArray(veio) : ehObjeto(veio))) return aqui;
  if ("lista" in f) {
    const chave = (x: unknown) => (ehObjeto(x) && typeof x.id === "string" ? x.id : JSON.stringify(x));
    const daqui = Array.isArray(aqui) ? aqui : [], tem = new Set(daqui.map(chave));
    const novos = (veio as unknown[]).filter((x) => serve(f.lista(x)) && !tem.has(chave(x)));
    return f.novosNoComeco ? [...daqui, ...novos] : [...novos, ...daqui];
  }
  const daqui = ehObjeto(aqui) ? aqui : {}, deLa = Object.entries(veio as Record<string, unknown>);
  if ("partes" in f) return { ...daqui, ...Object.fromEntries(deLa.filter(([k]) => k in f.partes).map(([k, x]) => [k, juntar(daqui[k], x, f.partes[k], pulou)])) };
  const bons = deLa.filter(([, x]) => serve(f.mapa(x)));
  return { ...Object.fromEntries(bons), ...daqui, ...Object.fromEntries(bons.filter(([k, x]) => k in daqui && f.veioGanha?.(x, daqui[k]))) };
}
const quantos = (x: unknown): number => Object.keys(x ?? {}).length;

export function montarBackup(): Backup {
  const ajustes = { ...getOverrides() } as Record<string, unknown>;
  for (const k of AJUSTES_LOCAIS) delete ajustes[k];
  return {
    formato: FORMATO,
    versao: 1,
    criadoEm: Date.now(),
    app: app.getVersion(),
    memoria: listFacts().map(f => f.text),
    lembretes: listPending().map(r => ({ id: r.id, text: r.text, dueAt: r.dueAt, kind: r.kind, weekday: r.weekday })),
    presets: getAllPresets(),
    rotinas: listarRotinas().map(({ id: _id, ultimaExecucao: _u, ultimoResultado: _r, ...resto }) => resto),
    conversas: listSessions(),
    ajustes: ajustes as Partial<AppConfig>,
    listas: listarListas(),
    habitos: listarHabitos(),
    metas: listarMetas(),
    tarefas: listarTarefasTodas(),
    corpo: exportarCorpo(),
    episodios: listarEpisodios(),
    modos: modosParaBackup(),
    cartoes: listarCartoes(),
    jogos: exportarJogos(),
    inteiros: Object.fromEntries(Object.entries(INTEIROS).map(([name, chaves]) => {
      const s = new Store<Record<string, unknown>>({ name });
      return [name, Object.fromEntries(Object.keys(chaves).map((k) => [k, s.get(k)]).filter(([, x]) => x !== undefined))];
    })),
  };
}

/** Primeiro ao lado: disco cheio no meio não estraga a cópia que já estava ali. */
export function gravarBackup(arquivo: string, b: Backup): void {
  const parcial = `${arquivo}.parcial`;
  try { fs.writeFileSync(parcial, JSON.stringify(b, null, 2), "utf8"); fs.renameSync(parcial, arquivo); }
  catch (e) { fs.rmSync(parcial, { force: true }); throw e; }
}

/** Lê e valida só a casca; cada item é conferido na hora de somar, e item ruim é pulado. */
export function lerBackup(bruto: unknown): Backup {
  const b = bruto as Partial<Backup> | null;
  if (!b || typeof b !== "object" || b.formato !== FORMATO) throw new Error("Esse arquivo não é um backup do ELYSIUM.");
  if (b.versao !== 1) throw new Error(`Backup de uma versão que eu não conheço (${String(b.versao)}).`);
  return {
    formato: FORMATO, versao: 1, criadoEm: Number(b.criadoEm) || 0, app: String(b.app ?? "?"),
    memoria: Array.isArray(b.memoria) ? b.memoria.filter(x => typeof x === "string") : [],
    lembretes: Array.isArray(b.lembretes) ? b.lembretes : [],
    presets: b.presets && typeof b.presets === "object" ? b.presets : {},
    rotinas: Array.isArray(b.rotinas) ? b.rotinas : [],
    conversas: Array.isArray(b.conversas) ? b.conversas : [],
    ajustes: b.ajustes && typeof b.ajustes === "object" ? b.ajustes : {},
    listas: Array.isArray(b.listas) ? b.listas : [],
    habitos: Array.isArray(b.habitos) ? b.habitos : [],
    metas: Array.isArray(b.metas) ? b.metas : [],
    tarefas: Array.isArray(b.tarefas) ? b.tarefas : [],
    corpo: b.corpo && typeof b.corpo === "object" ? b.corpo : undefined,
    episodios: Array.isArray(b.episodios) ? b.episodios : [],
    modos: Array.isArray(b.modos) ? b.modos : [],
    cartoes: Array.isArray(b.cartoes) ? b.cartoes : [],
    jogos: b.jogos && typeof b.jogos === "object" ? b.jogos : {},
    inteiros: ehObjeto(b.inteiros) ? b.inteiros : {},
  };
}

export function aplicarBackup(b: Backup): ResumoImportacao {
  const resumo: ResumoImportacao = { memoria: 0, lembretes: 0, presets: 0, rotinas: 0, conversas: 0, ajustes: 0, listas: 0, habitos: 0, tarefas: 0, planos: 0, estudo: 0, pulados: 0 };
  const pulou = () => { resumo.pulados = (resumo.pulados ?? 0) + 1; };
  /**
   * id do lembrete no backup → id aqui (08/10). O agendador dá id novo a cada lembrete
   * criado; sem este mapa, as tarefas restauradas apontavam para lembretes que não existem —
   * concluir não cancelava os avisos, e o lembrete aparecia duplicado (agenda + lista).
   */
  const mapaLembretes = new Map<string, string>();
  const pendentes = new Map(listPending().map(r => [`${r.text}|${r.dueAt}`, r.id] as const));

  // Cheia, a memória apaga o fato mais velho a cada novo: a cópia só ocupa o lugar que sobra, com os últimos dela.
  const fatos = new Set(listFacts().map(f => f.text.toLowerCase()));
  const vindos = b.memoria.filter(t => !fatos.has(t.trim().toLowerCase())), semLugar = vindos.length - (MEMORY_MAX_FACTS - fatos.size);
  for (const [i, texto] of vindos.entries()) {
    if (i < semLugar) { pulou(); continue; }
    // A cópia é mais velha que o que está aqui: não passa por cima do que já mudou.
    if (encaixar(listFacts(), texto).tipo !== "novo") continue;
    try { if (addFact(texto).created) resumo.memoria++; } catch { pulou(); }
  }

  for (const l of b.lembretes) {
    if (!l || typeof l.text !== "string" || !Number.isFinite(l.dueAt)) { pulou(); continue; }
    // Lembrete único que já passou não volta: dispararia na hora, fora de contexto.
    if (l.kind !== "weekly" && l.dueAt <= Date.now()) continue;
    const existente = pendentes.get(`${l.text}|${l.dueAt}`);
    if (existente) { if (l.id) mapaLembretes.set(l.id, existente); continue; }
    try {
      const novo = createReminder({ text: l.text, dueAt: l.dueAt, kind: l.kind, weekday: l.weekday });
      if (l.id) mapaLembretes.set(l.id, novo.id);
      resumo.lembretes++;
    } catch { pulou(); }
  }

  const presets = getAllPresets();
  for (const [chave, p] of Object.entries(b.presets)) {
    if (chave in presets || !p || !Array.isArray((p as { actions?: unknown }).actions)) continue;
    try { savePreset(chave, p as PresetEntry); resumo.presets++; } catch { pulou(); }
  }

  const rotinas = new Set(listarRotinas().map(r => r.nome.trim().toLowerCase()));
  for (const r of b.rotinas) {
    if (!r || typeof r.nome !== "string" || rotinas.has(r.nome.trim().toLowerCase())) continue;
    try { salvarRotina({ ...r, id: undefined }); resumo.rotinas++; } catch { pulou(); }
  }

  for (const s of b.conversas) {
    if (!s || typeof s.id !== "string" || !Array.isArray(s.messages)) continue;
    try { if (mergeSession(s)) resumo.conversas++; } catch { pulou(); }
  }

  // Itens pendentes somam na lista de mesmo nome; o que já está lá não duplica.
  try { resumo.listas = importarListas(b.listas ?? []); } catch { pulou(); }
  try { resumo.habitos = importarHabitos(b.habitos ?? [], b.metas ?? []); } catch { pulou(); }
  try {
    // Avisos que não existem mais aqui saem da tarefa; os que vieram ganham o id novo.
    const tarefas = (b.tarefas ?? []).filter(t => ehObjeto(t) || pulou()).map(t => {
      const ids = (Array.isArray(t.lembreteIds) ? t.lembreteIds : []).map(id => mapaLembretes.get(id)).filter((x): x is string => !!x);
      return { ...t, lembreteIds: ids.length ? ids : undefined };
    });
    resumo.tarefas = importarTarefas(tarefas);
  } catch { pulou(); }
  try { resumo.episodios = importarEpisodios(b.episodios ?? []); } catch { pulou(); }
  try {
    const m = importarModos(b.modos ?? []);
    resumo.modos = m.somados;
    resumo.cartoes = importarCartoes(b.cartoes ?? []);
    resumo.pulados = (resumo.pulados ?? 0) + m.pulados;
  } catch { pulou(); }
  try { resumo.jogos = importarJogos(b.jogos ?? {}); } catch { pulou(); }
  // Corpo: a ficha só vem se aqui ainda não há treino; o histórico, o peso e as corridas somam sempre.
  try { if (b.corpo) { const tinha = listarTreinos().length; importarCorpo(tinha ? { ...b.corpo, treinos: [] } : b.corpo); resumo.corpo = listarTreinos().length - tinha; } } catch { pulou(); }

  for (const [name, chaves] of Object.entries(INTEIROS)) {
    const veio = b.inteiros?.[name];
    if (!ehObjeto(veio)) continue;
    for (const [k, forma] of Object.entries(chaves)) {
      if (!(k in veio)) continue;
      try {
        const s = new Store<Record<string, unknown>>({ name }), antes = s.get(k), depois = juntar(antes, veio[k], forma, pulou);
        if (depois === antes) continue;
        s.set(k, depois);
        if (name === "planos" || name === "estudo") resumo[name] = (resumo[name] ?? 0) + quantos(depois) - quantos(antes);
      } catch { pulou(); }
    }
  }

  const ajustes = { ...b.ajustes } as Record<string, unknown>;
  for (const k of AJUSTES_LOCAIS) delete ajustes[k];
  resumo.ajustes = Object.keys(ajustes).length;
  if (resumo.ajustes) setOverride(patchDeConfigSeguro(ajustes as Partial<AppConfig>));

  return resumo;
}
