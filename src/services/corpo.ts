import Store from "electron-store";
import * as crypto from "node:crypto";
import { acharHabito, diaDe } from "./habitos";
import { semAcento } from "./texto";
import { CATALOGO, exercicioDoCatalogo, type ExercicioDoCatalogo } from "./catalogoExercicios";
import { mapaDosMusculos, NOME_DO_MUSCULO } from "./desenhoExercicio";
import { juntarAndamento, marcarFalado, type EstadoAndamento } from "./andamento";
import { limparPreferencias, type ExercicioDaBiblioteca, type PreferenciasAcademia } from "../compartilhado/academiaExtras";
import { ajustarDescanso as ajustarDescansoDo, ESQUECIDO_MS, juntarFeitos, marcadas, montarAtivo, naSemanaLeve, paraEnviar, semSeVer, subirVersao, versaoDe, type TreinoAtivo, type Versao } from "../compartilhado/treinoAtivo";
import { mudouDepois } from "./maisRecente";

/**
 * Treino, nutrição e corrida (fase 18, 08/10).
 *
 * O dono pediu para a Ely ter os treinos da academia (A/B/C, em rotação), a meta de calorias
 * e dicas que se renovam. Ele já conta o que come em outro app — então aqui NÃO há diário
 * alimentar: a Ely dá a meta do dia (com o que a corrida gastou somado), os macros e a dica.
 * E ele faz esteira querendo começar a correr de verdade, sem perder peso: entra um plano
 * de corrida para iniciante que avança a cada sessão marcada.
 *
 * 🔴 Dado pessoal. Os treinos, o perfil corporal e os pesos ficam no `corpo.json` do
 * userData — nunca no código nem no repositório (regra da memória do app). Este arquivo só
 * tem as contas, genéricas, e uma lista de dicas genéricas de reserva.
 *
 * As contas (taxa metabólica, meta, macros, rotação, plano de corrida) são puras e ficam no
 * topo, para teste.
 */

// ── tipos ────────────────────────────────────────────────────────────────────

export type TipoExercicio = "composto" | "isolador";

export interface Exercicio {
  nome: string;
  tipo: TipoExercicio;
  /** Séries de aquecimento antes das válidas (supino: 2). */
  aquecimento: number;
  series: number;
  /** "4–6", "10–12". Texto: faixa é o normal em academia. */
  reps: string;
  /** Carga de trabalho, livre ("40 kg", "placa 7"). */
  carga?: string;
  obs?: string;
  /** 20/12: o descanso entre séries, em segundos (o timer da sessão usa). */
  descanso?: number;
  /** 26/12: em dupla com o exercício seguinte (uma série de cada). */
  dupla?: boolean;
}

export interface Treino {
  id: string;
  nome: string;
  exercicios: Exercicio[];
  ordem: number;
}

export type Sexo = "masculino" | "feminino";
export type Atividade = "sedentario" | "leve" | "moderado" | "ativo" | "muito";
export type Objetivo = "ganhar" | "manter" | "perder";

export interface PerfilCorpo {
  sexo?: Sexo;
  idade?: number;
  alturaCm?: number;
  pesoKg?: number;
  atividade: Atividade;
  objetivo: Objetivo;
  /** Onde a pessoa quer foco ("braços") — entra nas dicas. */
  foco?: string;
  /** Ajuste manual da meta (ex.: +150 depois de duas semanas sem ganho). */
  ajusteKcal: number;
}

export interface Corrida {
  id: string;
  data: string;
  minutos: number;
  km?: number;
  /** Sessão do plano (conta para avançar) ou corrida livre. */
  doPlano: boolean;
}

/** 20/12 (Fase 4): uma linha do que ele fez na academia ("supino 4×10 com 40"). */
export interface Registro {
  id: string;
  data: string;
  /** O treino da ficha em que o exercício está (achado pelo nome). */
  treinoId?: string;
  exercicio: string;
  series: number;
  reps: number;
  kg?: number;
  em: number;
  /** 21/12: o tipo da série (aquecimento fica fora de recorde, volume e sugestão). Sem: normal. */
  tipo?: TipoSerie;
  /** 21/12: o número da série no exercício (treino feito no celular). */
  ordem?: number;
  /** 21/12: o treino feito no celular de onde veio (editar/apagar o treino mexe nestas linhas). */
  treinoFeitoId?: string;
}

/** 21/12: aquecimento, normal, até a falha, drop set. */
export type TipoSerie = "aquecimento" | "normal" | "falha" | "drop";

/** Sem séries/repetições ("peguei 45 no supino", "fiz o leg press"): valem as da ficha. */
export interface SerieFalada { exercicio: string; series?: number; reps?: number; kg?: number }

/** 20/12: o treino em andamento (começou → terminou), com o descanso correndo. */
export interface Sessao { treinoId: string; nome: string; inicio: number; descansoAte?: number; descansoDe?: string }
export interface SessaoFeita { treinoId: string; nome: string; inicio: number; fim: number; series: number; volume: number; /** 21/12 */ id?: string; exercicios?: { nome: string; nota?: string }[]; /** 26/12: a versão de cada aparelho ao terminar e a hora da última mudança. */ versao?: Versao; mudouEm?: number }

interface Dados {
  treinos: Treino[];
  /** Treinos feitos: a rotação olha o último. */
  feitos: { data: string; treinoId: string }[];
  perfil: PerfilCorpo;
  pesos: { data: string; kg: number }[];
  corridas: Corrida[];
  registros: Registro[];
  /** 21/12: o treino em andamento (o mesmo no PC e no celular) e os ids dos que já acabaram. */
  andamento: TreinoAtivo | null;
  encerrados: string[];
  sessoes: SessaoFeita[];
  /** 26/12: quando cada dia foi marcado ou desmarcado e quando cada treino feito foi apagado (a fila do celular compara). */
  feitosEm: Record<string, number>;
  apagadosEm: Record<string, number>;
  /** 21/12: barra e anilhas da academia dele e a faixa de séries por músculo (null = padrão). */
  preferencias: PreferenciasAcademia | null;
  /** A ficha antes da última troca ou edição ("volta a ficha de antes"). */
  fichaAnterior: Treino[] | null;
}

// ── puras: exercícios ───────────────────────────────────────────────────────

const COMPOSTO = /supino|puxada|remada|leg ?press|agachamento|terra|stiff|desenvolvimento|barra fixa|paralela|afundo|hack|levantamento/i;

/** Multiarticular (pesado, poucas reps) ou isolador. Pelo nome — o comum em academia. */
export function tipoDoExercicio(nome: string): TipoExercicio {
  return COMPOSTO.test(nome) ? "composto" : "isolador";
}

/**
 * O padrão que o dono usa: compostos com 2 aquecimentos e 3 válidas de 4–6; isoladores 3×10–12.
 * Editável por exercício depois.
 */
export function seriesPadrao(tipo: TipoExercicio): Pick<Exercicio, "aquecimento" | "series" | "reps"> {
  return tipo === "composto" ? { aquecimento: 2, series: 3, reps: "4–6" } : { aquecimento: 0, series: 3, reps: "10–12" };
}

export function exercicioDe(nome: string, base: Partial<Exercicio> = {}): Exercicio {
  const tipo = base.tipo ?? tipoDoExercicio(nome);
  return { ...seriesPadrao(tipo), ...limparUndefined(base), nome: nome.trim(), tipo } as Exercicio;
}

function limparUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** "2 aquec. + 3×4–6" — como a série aparece na tela e na fala. */
export function descreverSeries(e: Pick<Exercicio, "aquecimento" | "series" | "reps">): string {
  return `${e.aquecimento ? `${e.aquecimento} aquec. + ` : ""}${e.series}×${e.reps}`;
}

// ── puras: rotação ──────────────────────────────────────────────────────────

/**
 * O treino da vez na rotação A→B→C: o seguinte ao último feito. Feito HOJE, o de hoje é
 * esse mesmo (marcado como feito) — senão a tela pularia para o próximo assim que se marca.
 */
export function treinoDaVez(treinos: Treino[], feitos: Dados["feitos"], hoje: string): { treino: Treino; feitoHoje: boolean } | null {
  const ordenados = [...treinos].sort((a, b) => a.ordem - b.ordem);
  if (!ordenados.length) return null;
  const ultimo = [...feitos].reverse().find(f => ordenados.some(t => t.id === f.treinoId));
  if (!ultimo) return { treino: ordenados[0], feitoHoje: false };
  const i = ordenados.findIndex(t => t.id === ultimo.treinoId);
  if (ultimo.data === hoje) return { treino: ordenados[i], feitoHoje: true };
  return { treino: ordenados[(i + 1) % ordenados.length], feitoHoje: false };
}

// ── puras: registro da academia (Fase 4) ────────────────────────────────────

const UM_EXERCICIO = /^(?:(?:ja |hoje )?(?:fiz|treinei|mandei)\s+)?(?:o |a |no |na )?([a-z][a-z ]*?)\s+(\d{1,2})\s*(?:x|por|series? de)\s*(\d{1,3})(?:\s*(?:reps?|repeticoes))?(?:\s*(?:com|de|a|,)?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg|quilos?|kilos?)?)?(?:\s+cada(?: lado)?)?$/;

function umaSerie(trecho: string): SerieFalada | null {
  const m = UM_EXERCICIO.exec(trecho.trim());
  if (!m) return null;
  const series = Number(m[2]), reps = Number(m[3]);
  const kg = m[4] ? Number(m[4].replace(",", ".")) : undefined;
  if (series < 1 || series > 10 || reps < 1 || reps > 100 || (kg !== undefined && (kg <= 0 || kg > 500))) return null;
  const exercicio = m[1].trim();
  if (exercicio.length < 3) return null;
  return { exercicio, series, reps, ...(kg !== undefined ? { kg } : {}) };
}

/**
 * "supino 4x10 com 40", "rosca 3 séries de 12 com 14 kg e tríceps corda 3x15 com 25" → as séries.
 * Vários exercícios separados por vírgula ou "e"; um pedaço que não fecha invalida a divisão (aí
 * tenta a frase inteira — "crucifixo e voador 3x12" é um exercício só). Pura.
 */
export function pedidoDeSeries(texto: string): SerieFalada[] | null {
  const t = sem(texto).toLowerCase().replace(/\s+/g, " ");
  const pedacos = t.split(/\s*[,;]\s*(?=[a-z])|\s+e\s+(?=(?:o |a )?[a-z])/).filter(Boolean);
  if (pedacos.length > 1) {
    const varias = pedacos.map(umaSerie);
    if (varias.every(Boolean)) return varias as SerieFalada[];
  }
  const uma = umaSerie(t);
  return uma ? [uma] : null;
}

const norm = (t: string) => semAcento(t).toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/**
 * O exercício da ficha com esse nome ("supino" acha "Supino reto com barra"). O mesmo exercício em
 * dois treinos (leg press no B e no D): vale o do treino preferido (o da vez). Pura.
 */
export function acharExercicio(treinos: Treino[], nome: string, preferido?: string): { treino: Treino; exercicio: Exercicio } | null {
  const alvo = norm(nome);
  if (!alvo) return null;
  const ordem = preferido ? [...treinos].sort((a, b) => Number(b.id === preferido) - Number(a.id === preferido)) : treinos;
  const todos = ordem.flatMap(treino => treino.exercicios.map(exercicio => ({ treino, exercicio, n: norm(exercicio.nome) })));
  const exato = todos.find(x => x.n === alvo);
  if (exato) return exato;
  const contem = todos.filter(x => x.n.startsWith(alvo) || x.n.includes(` ${alvo}`) || alvo.includes(x.n));
  if (contem.length) return contem.sort((a, b) => a.n.length - b.n.length || Number(b.treino.id === preferido) - Number(a.treino.id === preferido))[0];
  const palavras = alvo.split(" ").filter(p => p.length > 2);
  let melhor: (typeof todos)[number] | null = null, nota = 0;
  for (const x of todos) {
    const comuns = palavras.filter(p => x.n.split(" ").some(q => q.startsWith(p) || p.startsWith(q))).length;
    const n = comuns / Math.max(palavras.length, 1);
    if (n > nota) { nota = n; melhor = x; }
  }
  return nota >= 0.5 ? melhor : null;
}

/** A maior carga já feita no exercício (empate: mais repetições). Pura. */
export function recordeDe(registros: Registro[], exercicio: string): Registro | null {
  const n = norm(exercicio);
  return registros.filter(r => norm(r.exercicio) === n && r.kg !== undefined && r.tipo !== "aquecimento")
    .reduce<Registro | null>((m, r) => (!m || r.kg! > m.kg! || (r.kg === m.kg && r.reps > m.reps) ? r : m), null);
}

/** A última vez que fez o exercício antes de hoje. Pura. */
export function ultimoDoExercicio(registros: Registro[], exercicio: string, hoje: string): Registro | null {
  const n = norm(exercicio);
  return [...registros].reverse().find(r => norm(r.exercicio) === n && r.data < hoje) ?? null;
}

/** O que fez na última vez desse treino (antes de hoje): o dia e as linhas. Pura. */
export function ultimoDoTreino(registros: Registro[], treinoId: string, hoje: string): { data: string; registros: Registro[] } | null {
  const doTreino = registros.filter(r => r.treinoId === treinoId && r.data < hoje);
  const data = doTreino.at(-1)?.data;
  return data ? { data, registros: doTreino.filter(r => r.data === data) } : null;
}

/** "4×10 com 40 kg". */
export function descreverRegistro(r: Pick<Registro, "series" | "reps" | "kg">): string {
  return `${r.series}×${r.reps}${r.kg !== undefined ? ` com ${String(r.kg).replace(".", ",")} kg` : ""}`;
}

// ── puras: sessão, descanso, edição, sugestão, histórico (20/12) ───────────

/** "10–12" → [10, 12]; "20" → [20, 20]; "10 min" → null. Pura. */
export function faixaDeReps(reps: string): [number, number] | null {
  if (/min|seg|s$/i.test(reps.trim())) return null;
  const ns = (reps.match(/\d+/g) ?? []).map(Number);
  if (!ns.length) return null;
  return [Math.min(...ns), Math.max(...ns)];
}

/** O descanso do exercício em segundos: o da ficha, o escrito na obs ("Descanso 1:30") ou o padrão. Pura. */
export function descansoDe(e: Pick<Exercicio, "descanso" | "obs" | "tipo">): number {
  if (e.descanso) return e.descanso;
  const o = semAcento(e.obs ?? "").toLowerCase();
  const mmss = /descanso\s*(\d{1,2}):(\d{2})/.exec(o);
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
  const min = /descanso\s*(\d+(?:[.,]\d)?)\s*min/.exec(o);
  if (min) return Math.round(Number(min[1].replace(",", ".")) * 60);
  const seg = /descanso\s*(\d+)\s*s/.exec(o);
  if (seg) return Number(seg[1]);
  return e.tipo === "composto" ? 120 : 90;
}

/** Volume (séries × reps × kg). Pura. */
export function volumeDe(rs: (Pick<Registro, "series" | "reps" | "kg"> & { tipo?: TipoSerie })[]): number {
  return Math.round(rs.reduce((s, r) => s + (r.tipo === "aquecimento" ? 0 : r.series * r.reps * (r.kg ?? 0)), 0));
}

/**
 * Sobrecarga progressiva: se da última vez ele fechou o topo da faixa em todas as séries com a maior
 * carga, sugere subir ~5% (mínimo 1 kg). Pura.
 */
export function sugestaoDeCarga(e: Pick<Exercicio, "reps" | "series">, ultimaVez: (Pick<Registro, "series" | "reps" | "kg"> & { tipo?: TipoSerie })[]): number | null {
  const faixa = faixaDeReps(e.reps);
  const comKg = ultimaVez.filter(r => r.kg !== undefined && r.tipo !== "aquecimento");
  if (!faixa || !comKg.length) return null;
  const maior = Math.max(...comKg.map(r => r.kg!));
  const naMaior = comKg.filter(r => r.kg === maior);
  const series = naMaior.reduce((s, r) => s + r.series, 0);
  if (series < Math.min(e.series, 2) || naMaior.some(r => r.reps < faixa[1])) return null;
  return maior + Math.max(1, Math.round(maior * 0.05));
}

/** A carga de cada dia do exercício (a maior), do mais velho ao mais novo — o gráfico. Pura. */
export function historicoDoExercicio(registros: Registro[], exercicio: string, n = 12): { data: string; kg: number; reps: number }[] {
  const alvo = norm(exercicio);
  const porDia = new Map<string, { kg: number; reps: number }>();
  for (const r of registros) {
    if (norm(r.exercicio) !== alvo || r.kg === undefined || r.tipo === "aquecimento") continue;
    const ja = porDia.get(r.data);
    if (!ja || r.kg > ja.kg || (r.kg === ja.kg && r.reps > ja.reps)) porDia.set(r.data, { kg: r.kg, reps: r.reps });
  }
  return [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-n).map(([data, v]) => ({ data, ...v }));
}

/** As linhas da última vez que fez o exercício (antes de `hoje`). Pura. */
export function ultimaVezDoExercicio(registros: Registro[], exercicio: string, hoje: string): Registro[] {
  const ult = ultimoDoExercicio(registros, exercicio, hoje);
  return ult ? registros.filter(r => r.data === ult.data && norm(r.exercicio) === norm(exercicio)) : [];
}

// ── puras: o treino feito no celular (21/12) ────────────────────────────────

export interface SerieDoCelular { tipo?: TipoSerie; kg?: number; reps: number }
/** O treino que ele fez no celular (tela da Academia, offline): só as séries marcadas. */
export interface TreinoDoCelular {
  id: string;
  treinoId?: string;
  nome: string;
  inicio: number;
  fim: number;
  exercicios: { nome: string; nota?: string; series: SerieDoCelular[] }[];
}

const TIPOS_SERIE: TipoSerie[] = ["aquecimento", "normal", "falha", "drop"];

/** Confere o que veio do celular (id, horas, até 30 exercícios × 20 séries, reps 1–100, kg 0–500). Pura. */
export function limparTreinoDoCelular(x: unknown): TreinoDoCelular {
  const t = (x ?? {}) as Record<string, unknown>;
  const id = typeof t.id === "string" && /^[a-z0-9-]{6,40}$/i.test(t.id) ? t.id : null;
  if (!id) throw new Error("treino sem id");
  const nome = typeof t.nome === "string" && t.nome.trim() ? t.nome.trim().slice(0, 40) : "Treino";
  const inicio = Number(t.inicio), fim = Number(t.fim);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio || fim - inicio > 12 * 3600_000) throw new Error("horário do treino inválido");
  if (!Array.isArray(t.exercicios) || t.exercicios.length > 30) throw new Error("lista de exercícios inválida");
  const exercicios = (t.exercicios as Record<string, unknown>[]).map((e) => {
    const n = typeof e?.nome === "string" ? e.nome.trim().slice(0, 80) : "";
    if (!n) throw new Error("exercício sem nome");
    if (!Array.isArray(e.series) || e.series.length > 20) throw new Error(`séries inválidas em ${n}`);
    const series = (e.series as Record<string, unknown>[]).map((s) => {
      const reps = Number(s?.reps);
      const kg = s?.kg === undefined || s?.kg === null ? undefined : Number(s.kg);
      if (!Number.isInteger(reps) || reps < 1 || reps > 100) throw new Error(`repetições inválidas em ${n}`);
      if (kg !== undefined && (!Number.isFinite(kg) || kg < 0 || kg > 500)) throw new Error(`carga inválida em ${n}`);
      const tipo = TIPOS_SERIE.includes(s?.tipo as TipoSerie) ? (s.tipo as TipoSerie) : "normal";
      return { tipo, reps, ...(kg !== undefined ? { kg } : {}) };
    });
    return { nome: n, ...(typeof e.nota === "string" && e.nota.trim() ? { nota: e.nota.trim().slice(0, 200) } : {}), series };
  }).filter((e) => e.series.length);
  return { id, nome, inicio, fim, exercicios, ...(typeof t.treinoId === "string" && t.treinoId ? { treinoId: t.treinoId.slice(0, 20) } : {}) };
}

/** O treino do celular vira registros (uma linha por série, na ordem) e a sessão feita. Pura. */
export function treinoDoCelular(t: TreinoDoCelular): { registros: Omit<Registro, "id">[]; sessao: SessaoFeita } {
  const data = diaDe(new Date(t.inicio));
  const total = t.exercicios.reduce((n, e) => n + e.series.length, 0);
  const passo = total ? Math.max(1, Math.floor((t.fim - t.inicio) / total)) : 0;
  let i = 0;
  const registros: Omit<Registro, "id">[] = t.exercicios.flatMap((e) => e.series.map((s, k) => ({
    data, exercicio: e.nome, series: 1, reps: s.reps, ...(s.kg !== undefined ? { kg: s.kg } : {}),
    ...(t.treinoId ? { treinoId: t.treinoId } : {}), ...(s.tipo && s.tipo !== "normal" ? { tipo: s.tipo } : {}),
    ordem: k + 1, treinoFeitoId: t.id, em: Math.min(t.fim, t.inicio + passo * i++),
  })));
  return {
    registros,
    sessao: {
      id: t.id, treinoId: t.treinoId ?? "", nome: t.nome, inicio: t.inicio, fim: t.fim,
      series: registros.filter((r) => r.tipo !== "aquecimento").length, volume: volumeDe(registros),
      exercicios: t.exercicios.map((e) => ({ nome: e.nome, ...(e.nota ? { nota: e.nota } : {}) })),
    },
  };
}

/**
 * As séries da última vez do exercício antes de `antesDe` (a coluna ANTERIOR): a do mesmo treino feito,
 * na ordem; registro antigo de "4×10" vira 4 linhas. Pura.
 */
export function anteriorPorSerie(registros: Registro[], exercicio: string, antesDe: number): SerieDoCelular[] {
  const n = norm(exercicio);
  const doEx = registros.filter((r) => norm(r.exercicio) === n && r.em < antesDe);
  const ult = doEx.reduce<Registro | null>((m, r) => (!m || r.em > m.em ? r : m), null);
  if (!ult) return [];
  const mesmo = doEx.filter((r) => (ult.treinoFeitoId ? r.treinoFeitoId === ult.treinoFeitoId : r.data === ult.data && !r.treinoFeitoId))
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.em - b.em);
  return mesmo.flatMap((r) => Array.from({ length: Math.min(Math.max(r.series, 1), 10) }, () => ({ tipo: r.tipo ?? "normal", reps: r.reps, ...(r.kg !== undefined ? { kg: r.kg } : {}) }))).slice(0, 20);
}

/** O treino pelo que ele disse: "treino A", "A", "peito e bíceps", "Treino A — Peito e bíceps". Pura. */
export function acharTreino(treinos: Treino[], dito: string): Treino | undefined {
  const t = dito.trim();
  if (!t) return undefined;
  const letra = norm(t).replace(/^treino\s+/, "");
  return acharHabito(treinos, t)
    ?? treinos.find(x => { const n = norm(x.nome).replace(/^treino\s+/, ""); return n === letra || n.startsWith(`${letra} `); })
    ?? treinos.find(x => norm(x.nome).includes(letra) && letra.length >= 4);
}

export interface EdicaoDaFicha {
  acao: "mudar" | "adicionar" | "remover" | "trocar";
  exercicio: string;
  treino?: string;
  novoNome?: string;
  series?: number;
  reps?: string;
  carga?: string;
  descanso?: number;
  obs?: string;
}

/**
 * Edita a ficha pelo que ele pediu ("muda o supino pra 4x8", "tira a rosca scott do A", "troca o
 * crucifixo por voador", "põe rosca martelo 3x12 no A"). Devolve a ficha nova e a frase. Pura.
 */
export function editarFicha(treinos: Treino[], op: EdicaoDaFicha, preferido?: string): { treinos: Treino[]; frase: string } {
  const noTreino = op.treino ? acharTreino(treinos, op.treino) : undefined;
  if (op.treino && !noTreino) throw new Error(`não achei o ${op.treino} (os seus: ${treinos.map(t => t.nome).join(", ")})`);
  const campos = (base: Partial<Exercicio>) => ({
    ...base,
    ...(op.series !== undefined && Number.isInteger(op.series) && op.series > 0 && op.series <= 10 ? { series: op.series } : {}),
    ...(op.reps ? { reps: op.reps.replace(/\s*a\s*|-/g, "–").slice(0, 12) } : {}),
    ...(op.carga ? { carga: /kg|placa|livre/i.test(op.carga) ? op.carga.slice(0, 20) : `${op.carga.replace(".", ",")} kg` } : {}),
    ...(op.descanso && op.descanso >= 15 && op.descanso <= 600 ? { descanso: Math.round(op.descanso) } : {}),
    ...(op.obs !== undefined ? { obs: op.obs.trim().slice(0, 120) || undefined } : {}),
  });
  const descrever = (e: Exercicio) => `${e.series}×${e.reps}${e.carga ? `, ${e.carga}` : ""}${e.descanso ? `, descanso ${e.descanso >= 60 ? `${Math.floor(e.descanso / 60)}:${String(e.descanso % 60).padStart(2, "0")}` : `${e.descanso} s`}` : ""}`;
  if (op.acao === "adicionar") {
    const alvo = noTreino ?? treinos.find(t => t.id === preferido) ?? treinos[0];
    if (!alvo) throw new Error("não há treino na ficha para pôr o exercício");
    const nome = op.exercicio.trim().slice(0, 80);
    if (!nome) throw new Error("faltou o nome do exercício");
    const novo = exercicioDe(nome.charAt(0).toUpperCase() + nome.slice(1), { ...campos({}), aquecimento: 0 } as Partial<Exercicio>);
    return { treinos: treinos.map(t => (t.id === alvo.id ? { ...t, exercicios: [...t.exercicios, novo] } : t)), frase: `${novo.nome} entrou no ${alvo.nome}: ${descrever(novo)}.` };
  }
  const achado = acharExercicio(noTreino ? [noTreino] : treinos, op.exercicio, preferido);
  if (!achado) throw new Error(`não achei "${op.exercicio}" ${noTreino ? `no ${noTreino.nome}` : "na ficha"}`);
  const { treino, exercicio } = achado;
  if (op.acao === "remover") {
    return { treinos: treinos.map(t => (t.id === treino.id ? { ...t, exercicios: t.exercicios.filter(e => e !== exercicio) } : t)), frase: `Tirei ${exercicio.nome} do ${treino.nome}.` };
  }
  let novo: Exercicio;
  if (op.acao === "trocar") {
    const nome = (op.novoNome ?? "").trim().slice(0, 80);
    if (!nome) throw new Error("faltou o exercício novo");
    novo = { ...exercicio, ...campos({}), nome: nome.charAt(0).toUpperCase() + nome.slice(1), tipo: tipoDoExercicio(nome) } as Exercicio;
    if (!op.carga) delete novo.carga;
  } else {
    novo = { ...exercicio, ...campos({}) } as Exercicio;
    if (op.novoNome?.trim()) novo.nome = op.novoNome.trim().slice(0, 80);
  }
  return {
    treinos: treinos.map(t => (t.id === treino.id ? { ...t, exercicios: t.exercicios.map(e => (e === exercicio ? novo : e)) } : t)),
    frase: op.acao === "trocar" ? `Troquei ${exercicio.nome} por ${novo.nome} no ${treino.nome}: ${descrever(novo)}.` : `${novo.nome} no ${treino.nome}: ${descrever(novo)}.`,
  };
}

const MESES: Record<string, number> = { jan: 0, feb: 1, fev: 1, mar: 2, apr: 3, abr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, ago: 7, sep: 8, set: 8, oct: 9, out: 9, nov: 10, dec: 11, dez: 11 };

/** "20 Dec 2026, 21:30" (exportação do app de treino), "2026-12-20 21:30:00" → ms. Pura. */
export function dataDoCsv(t: string): number | null {
  const s = t.trim().replace(/^"|"$/g, "");
  const m = /^(\d{1,2})\s+([a-zç]{3})[a-z.]*\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/i.exec(s);
  if (m) { const mes = MESES[semAcento(m[2]).toLowerCase()]; if (mes !== undefined) return new Date(Number(m[3]), mes, Number(m[1]), Number(m[4]), Number(m[5])).getTime(); }
  const iso = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), Number(iso[4]), Number(iso[5])).getTime();
  return null;
}

/** Uma linha de CSV com aspas. Pura. */
export function linhaCsv(l: string): string[] {
  const out: string[] = [];
  let cur = "", aspas = false;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (aspas) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') aspas = false; else cur += c; }
    else if (c === '"') aspas = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export interface HistoricoImportado { registros: Omit<Registro, "id">[]; sessoes: SessaoFeita[]; feitos: { data: string; treinoId: string }[] }

/**
 * O CSV exportado do app de treino (colunas title, start_time, end_time, exercise_title, set_type,
 * weight_kg, reps…) vira registros (uma linha por série válida; aquecimento fica de fora), sessões e
 * os dias de treino (a rotação continua de onde parou). O treino é achado pelo título. Pura.
 */
export function historicoDoCsv(csv: string, treinos: Treino[]): HistoricoImportado {
  const linhas = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim());
  if (linhas.length < 2) return { registros: [], sessoes: [], feitos: [] };
  const cab = linhaCsv(linhas[0]).map(c => c.trim().toLowerCase());
  const col = (n: string) => cab.indexOf(n);
  const [cTit, cIni, cFim, cEx, cTipo, cKg, cReps] = ["title", "start_time", "end_time", "exercise_title", "set_type", "weight_kg", "reps"].map(col);
  if (cIni < 0 || cEx < 0 || cReps < 0) throw new Error("esse CSV não tem as colunas do histórico (start_time, exercise_title, reps)");
  const registros: HistoricoImportado["registros"] = [];
  const porSessao = new Map<number, { titulo: string; fim: number; regs: Omit<Registro, "id">[] }>();
  for (const l of linhas.slice(1)) {
    const c = linhaCsv(l);
    const inicio = dataDoCsv(c[cIni] ?? "");
    const reps = Number(c[cReps]);
    if (!inicio || !Number.isFinite(reps) || reps <= 0) continue;
    if (cTipo >= 0 && /warm/i.test(c[cTipo] ?? "")) continue;
    const kgBruto = cKg >= 0 ? Number((c[cKg] ?? "").replace(",", ".")) : NaN;
    const titulo = cTit >= 0 ? c[cTit] ?? "" : "";
    const doTitulo = titulo ? acharTreino(treinos, titulo) ?? treinos.find(t => norm(t.nome).includes(norm(titulo))) : undefined;
    const achado = acharExercicio(treinos, c[cEx] ?? "", doTitulo?.id);
    const nome = (achado?.exercicio.nome ?? (c[cEx] ?? "").trim()).slice(0, 80);
    if (!nome) continue;
    const reg: Omit<Registro, "id"> = { data: diaDe(new Date(inicio)), exercicio: nome, series: 1, reps: Math.round(reps), ...(Number.isFinite(kgBruto) && kgBruto > 0 ? { kg: Math.round(kgBruto * 10) / 10 } : {}), ...(achado ? { treinoId: achado.treino.id } : {}), em: inicio };
    registros.push(reg);
    const fim = dataDoCsv(cFim >= 0 ? c[cFim] ?? "" : "") ?? inicio;
    const s = porSessao.get(inicio) ?? { titulo, fim, regs: [] };
    s.regs.push(reg);
    porSessao.set(inicio, s);
  }
  const sessoes: SessaoFeita[] = [];
  const feitos: HistoricoImportado["feitos"] = [];
  for (const [inicio, s] of [...porSessao.entries()].sort(([a], [b]) => a - b)) {
    // O treino da sessão: o da maioria das séries; menos da metade na ficha (programa antigo) fica sem treino.
    const conta = new Map<string, number>();
    for (const r of s.regs) if (r.treinoId) conta.set(r.treinoId, (conta.get(r.treinoId) ?? 0) + 1);
    const [maisId, mais] = [...conta.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    const treinoId = mais * 2 >= s.regs.length ? maisId : "";
    sessoes.push({ treinoId, nome: s.titulo || "Treino", inicio, fim: s.fim, series: s.regs.length, volume: volumeDe(s.regs) });
    if (treinoId) feitos.push({ data: diaDe(new Date(inicio)), treinoId });
  }
  return { registros, sessoes, feitos };
}

// ── puras: energia ──────────────────────────────────────────────────────────

export const FATOR_ATIVIDADE: Record<Atividade, number> = { sedentario: 1.2, leve: 1.375, moderado: 1.465, ativo: 1.55, muito: 1.725 };
const AJUSTE_OBJETIVO: Record<Objetivo, number> = { ganhar: 0.15, manter: 0, perder: -0.15 };

/** O que falta no perfil para a conta. Sem chute: sem idade ou sexo, não há meta. */
export function faltaNoPerfil(p: PerfilCorpo): string[] {
  const f: string[] = [];
  if (!p.sexo) f.push("sexo");
  if (!p.idade) f.push("idade");
  if (!p.alturaCm) f.push("altura");
  if (!p.pesoKg) f.push("peso");
  return f;
}

/** Taxa metabólica basal, Mifflin-St Jeor — a fórmula de referência para adultos. */
export function taxaBasal(p: Required<Pick<PerfilCorpo, "sexo" | "idade" | "alturaCm" | "pesoKg">>): number {
  return 10 * p.pesoKg + 6.25 * p.alturaCm - 5 * p.idade + (p.sexo === "masculino" ? 5 : -161);
}

/** MET da corrida pela velocidade média; sem distância, o de intervalo corre/anda. */
export function metDaCorrida(minutos: number, km?: number): number {
  if (!km || minutos <= 0) return 6;
  const kmh = km / (minutos / 60);
  if (kmh < 6.4) return 4.3;
  if (kmh < 8) return 6.5;
  if (kmh < 9.7) return 8.3;
  if (kmh < 11) return 9.8;
  return 11;
}

/** Gasto da corrida (kcal) = MET × peso × horas. Arredondado para 10. */
export function gastoDaCorrida(minutos: number, pesoKg: number, km?: number): number {
  return Math.round((metDaCorrida(minutos, km) * pesoKg * (minutos / 60)) / 10) * 10;
}

export interface MetaDoDia {
  kcal: number;
  /** Gasto estimado (basal × atividade), sem o ajuste do objetivo. */
  gasto: number;
  /** Somado por corrida feita hoje — para a corrida não comer o superávit. */
  corrida: number;
  proteinaG: number;
  gorduraG: number;
  carboG: number;
}

/**
 * Meta de hoje. Ganhar: +15% sobre o gasto (ganho limpo, ~0,25–0,5 kg por semana), proteína
 * 2 g/kg; manter/perder: 1,8 g/kg. Gordura 0,9 g/kg; o resto em carboidrato.
 */
export function metaDoDia(p: PerfilCorpo, kcalCorridaHoje = 0): MetaDoDia | null {
  if (faltaNoPerfil(p).length) return null;
  const gasto = taxaBasal(p as Required<PerfilCorpo>) * FATOR_ATIVIDADE[p.atividade];
  const kcal = Math.round((gasto * (1 + AJUSTE_OBJETIVO[p.objetivo]) + (p.ajusteKcal || 0) + kcalCorridaHoje) / 10) * 10;
  const proteinaG = Math.round(p.pesoKg! * (p.objetivo === "ganhar" ? 2 : 1.8));
  const gorduraG = Math.round(p.pesoKg! * 0.9);
  const carboG = Math.max(0, Math.round((kcal - proteinaG * 4 - gorduraG * 9) / 4));
  return { kcal, gasto: Math.round(gasto / 10) * 10, corrida: kcalCorridaHoje, proteinaG, gorduraG, carboG };
}

/**
 * Acompanhamento do peso (objetivo ganhar): duas semanas ou mais sem subir 0,2 kg → sugere
 * +150 kcal. Ganho acima de 1 kg por semana → sugere segurar (vira mais gordura que massa).
 */
export function sugestaoDoPeso(pesos: Dados["pesos"], objetivo: Objetivo, hoje = new Date()): string | null {
  if (objetivo !== "ganhar" || pesos.length < 2) return null;
  const ordenados = [...pesos].sort((a, b) => a.data.localeCompare(b.data));
  const ultimo = ordenados[ordenados.length - 1];
  const limite = diaDe(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 14));
  const antigo = [...ordenados].reverse().find(p => p.data <= limite);
  if (!antigo) return null;
  const dias = (Date.parse(ultimo.data) - Date.parse(antigo.data)) / 86_400_000;
  const ganho = ultimo.kg - antigo.kg;
  if (ganho < 0.2) return `Duas semanas sem ganho de peso (${antigo.kg} → ${ultimo.kg} kg). Vale somar uns 150 kcal à meta.`;
  if (dias > 0 && ganho / (dias / 7) > 1) return `Subindo mais de 1 kg por semana — dá para segurar um pouco a meta e ganhar mais massa que gordura.`;
  return null;
}

// ── puras: plano de corrida ─────────────────────────────────────────────────

/**
 * Plano para iniciante, na esteira, três sessões por semana (o formato do "0 a 5 km"). Cada
 * sessão: 5 min andando, os blocos, 5 min andando. Repetir uma semana difícil é normal — o
 * avanço é por sessão MARCADA, não pelo calendário.
 */
export const PLANO_CORRIDA: { corre: number; anda: number; vezes: number }[] = [
  { corre: 1, anda: 1.5, vezes: 8 },
  { corre: 1.5, anda: 2, vezes: 6 },
  { corre: 3, anda: 2, vezes: 4 },
  { corre: 5, anda: 2.5, vezes: 3 },
  { corre: 8, anda: 4, vezes: 2 },
  { corre: 10, anda: 3, vezes: 2 },
  { corre: 22, anda: 0, vezes: 1 },
  { corre: 26, anda: 0, vezes: 1 },
  { corre: 30, anda: 0, vezes: 1 },
];
const POR_SEMANA = 3;

const min = (n: number) => `${String(n).replace(".", ",")} min`;

export function sessaoDoPlano(feitasDoPlano: number): { semana: number; sessao: number; texto: string; minutos: number; concluido: boolean } {
  const idx = Math.min(feitasDoPlano, PLANO_CORRIDA.length * POR_SEMANA - 1);
  const concluido = feitasDoPlano >= PLANO_CORRIDA.length * POR_SEMANA;
  const semana = Math.floor(idx / POR_SEMANA) + 1;
  const sessao = (idx % POR_SEMANA) + 1;
  const s = PLANO_CORRIDA[semana - 1];
  const blocos = s.anda ? `${s.vezes}× (corre ${min(s.corre)} + anda ${min(s.anda)})` : `corre ${min(s.corre)} sem parar`;
  const minutos = 10 + s.vezes * (s.corre + s.anda);
  return { semana, sessao, texto: `5 min andando · ${blocos} · 5 min andando`, minutos: Math.round(minutos), concluido };
}

// ── puras: dicas de reserva ─────────────────────────────────────────────────

/** Dicas genéricas, para quando o modelo não responde. Nada pessoal aqui. */
export const DICAS_RESERVA: Record<"manha" | "treino" | "tarde" | "noite", string[]> = {
  manha: [
    "Café da manhã com proteína (ovos, iogurte, leite) ajuda a bater a meta do dia sem sufoco.",
    "Pasta de amendoim no pão ou na fruta soma calorias boas sem encher demais.",
    "Vitamina de banana, aveia e leite é um jeito fácil de beber umas 500 kcal.",
  ],
  treino: [
    "Um carboidrato fácil 1 h antes do treino (banana, pão) dá energia para as séries pesadas.",
    "Depois do treino, proteína e carboidrato juntos ajudam a recuperação.",
    "Nos compostos, o aquecimento é parte do treino: suba a carga aos poucos até a de trabalho.",
  ],
  tarde: [
    "Um lanche a mais (castanhas, sanduíche, iogurte) é o que mais ajuda quem tem dificuldade de comer muito.",
    "Beber água ao longo do dia melhora o rendimento no treino e na esteira.",
    "Para os braços crescerem, progressão de carga nas roscas e no tríceps conta mais que volume infinito.",
  ],
  noite: [
    "Sono de 7–9 h é quando o músculo se reconstrói — conta tanto quanto o treino.",
    "Uma refeição com proteína à noite (leite, queijo, ovos) ajuda a fechar a meta do dia.",
    "Na corrida, ir devagar o bastante para conseguir conversar é o ritmo certo no começo.",
  ],
};

export function momentoDoDia(hora: number, diaDeTreino: boolean): keyof typeof DICAS_RESERVA {
  if (diaDeTreino && hora >= 15 && hora < 21) return "treino";
  if (hora < 11) return "manha";
  if (hora < 18) return "tarde";
  return "noite";
}

// ── store ────────────────────────────────────────────────────────────────────

const PERFIL_PADRAO: PerfilCorpo = { atividade: "ativo", objetivo: "ganhar", ajusteKcal: 0 };
const store = new Store<Dados>({
  name: "corpo",
  defaults: { treinos: [], feitos: [], perfil: PERFIL_PADRAO, pesos: [], corridas: [], registros: [], andamento: null, encerrados: [], sessoes: [], feitosEm: {}, apagadosEm: {}, preferencias: null, fichaAnterior: null },
});

const novoId = () => crypto.randomBytes(5).toString("hex");

export function listarTreinos(): Treino[] {
  return [...store.get("treinos", [])].sort((a, b) => a.ordem - b.ordem);
}

function limparExercicio(e: Partial<Exercicio> & { nome?: unknown }): Exercicio {
  const nome = String(e.nome ?? "").trim().slice(0, 80);
  if (!nome) throw new Error("exercício sem nome");
  const tipo = e.tipo === "composto" || e.tipo === "isolador" ? e.tipo : undefined;
  const int = (v: unknown, ate: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= ate ? v : undefined);
  const txt = (v: unknown, ate: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, ate) : undefined);
  const descanso = int(e.descanso, 600);
  return exercicioDe(nome, { tipo, aquecimento: int(e.aquecimento, 5), series: int(e.series, 10), reps: txt(e.reps, 12), carga: txt(e.carga, 20), obs: txt(e.obs, 120), descanso: descanso && descanso >= 15 ? descanso : undefined, dupla: e.dupla === true || undefined });
}

export function salvarTreino(t: { id?: string; nome: string; exercicios: unknown[]; ordem?: number }): Treino {
  const nome = t.nome.trim().slice(0, 40);
  if (!nome) throw new Error("treino sem nome");
  if (!Array.isArray(t.exercicios) || t.exercicios.length > 30) throw new Error("lista de exercícios inválida");
  const exercicios = t.exercicios.map(e => limparExercicio(e as Partial<Exercicio>));
  const todos = store.get("treinos", []);
  const existente = t.id ? todos.find(x => x.id === t.id) : undefined;
  // 20/12: a ficha nova mantém o id do treino de mesmo nome (o histórico continua ligado a ele).
  const idPedido = t.id && /^[a-f0-9]{6,20}$/.test(t.id) ? t.id : undefined;
  const salvo: Treino = { id: existente?.id ?? idPedido ?? novoId(), nome, exercicios, ordem: t.ordem ?? existente?.ordem ?? todos.length };
  store.set("treinos", existente ? todos.map(x => (x.id === salvo.id ? salvo : x)) : [...todos, salvo]);
  return salvo;
}

export function apagarTreino(id: string): boolean {
  const todos = store.get("treinos", []);
  if (!todos.some(t => t.id === id)) return false;
  store.set("treinos", todos.filter(t => t.id !== id));
  return true;
}

/** Troca a lista inteira (importação dos treinos que já existiam em outro app). */
export function importarTreinos(lista: { id?: string; nome: string; exercicios: unknown[] }[]): Treino[] {
  if (!Array.isArray(lista) || !lista.length || lista.length > 14) throw new Error("lista de treinos inválida");
  // Tudo ou nada: um treino inválido no meio da lista não pode deixar a lista velha apagada
  // e a nova pela metade.
  const antes = store.get("treinos", []);
  store.set("treinos", []);
  try {
    return lista.map((t, i) => salvarTreino({ id: t.id, nome: t.nome, exercicios: t.exercicios, ordem: i }));
  } catch (e) {
    store.set("treinos", antes);
    throw e;
  }
}

/** Marca (ou desmarca) o treino como feito hoje. Sem id: o da vez. */
export function marcarTreino(feito = true, treinoId?: string, hoje = diaDe(new Date()), em = Date.now()): Treino | null {
  const vez = treinoDaVez(listarTreinos(), store.get("feitos", []), hoje);
  const id = treinoId ?? vez?.treino.id;
  const treino = listarTreinos().find(t => t.id === id);
  if (!treino) return null;
  const feitos = store.get("feitos", []).filter(f => f.data !== hoje);
  if (feito) feitos.push({ data: hoje, treinoId: treino.id });
  // Em ordem de dia (a marca de ontem pode chegar hoje): a rotação olha o último.
  feitos.sort((a, b) => a.data.localeCompare(b.data));
  // Seis meses de histórico bastam para a rotação e para "quantos treinos este mês".
  store.set("feitos", feitos.slice(-200));
  store.set("feitosEm", Object.fromEntries(Object.entries({ ...store.get("feitosEm", {}), [hoje]: em }).sort(([a], [b]) => a.localeCompare(b)).slice(-60)));
  return treino;
}
/** Quando o dia foi marcado ou desmarcado por último. */
export const treinoMarcadoEm = (dia: string): number | undefined => store.get("feitosEm", {})[dia];

export function lerPerfil(): PerfilCorpo {
  return { ...PERFIL_PADRAO, ...store.get("perfil", PERFIL_PADRAO) };
}

export function salvarPerfil(p: Partial<PerfilCorpo>): PerfilCorpo {
  const atual = lerPerfil();
  const num = (v: unknown, de: number, ate: number) => (typeof v === "number" && Number.isFinite(v) && v >= de && v <= ate ? v : undefined);
  const novo: PerfilCorpo = {
    ...atual,
    ...(p.sexo === "masculino" || p.sexo === "feminino" ? { sexo: p.sexo } : {}),
    ...(num(p.idade, 10, 100) !== undefined ? { idade: Math.round(p.idade!) } : {}),
    ...(num(p.alturaCm, 100, 230) !== undefined ? { alturaCm: Math.round(p.alturaCm!) } : {}),
    ...(num(p.pesoKg, 30, 250) !== undefined ? { pesoKg: Math.round(p.pesoKg! * 10) / 10 } : {}),
    ...(p.atividade && p.atividade in FATOR_ATIVIDADE ? { atividade: p.atividade } : {}),
    ...(p.objetivo === "ganhar" || p.objetivo === "manter" || p.objetivo === "perder" ? { objetivo: p.objetivo } : {}),
    ...(typeof p.foco === "string" ? { foco: p.foco.trim().slice(0, 60) || undefined } : {}),
    ...(num(p.ajusteKcal, -1000, 1000) !== undefined ? { ajusteKcal: Math.round(p.ajusteKcal!) } : {}),
  };
  store.set("perfil", novo);
  return novo;
}

/** Pesagem do dia: grava no histórico e atualiza o perfil (a meta muda junto). */
export function registrarPeso(kg: number, hoje = diaDe(new Date())): PerfilCorpo {
  if (!Number.isFinite(kg) || kg < 30 || kg > 250) throw new Error("peso fora da faixa");
  const pesos = store.get("pesos", []).filter(p => p.data !== hoje);
  pesos.push({ data: hoje, kg: Math.round(kg * 10) / 10 });
  store.set("pesos", pesos.slice(-120));
  return salvarPerfil({ pesoKg: kg });
}

export function registrarCorrida(minutos: number, km?: number, doPlano = true, hoje = diaDe(new Date())): Corrida {
  if (!Number.isFinite(minutos) || minutos <= 0 || minutos > 300) throw new Error("minutos inválidos");
  const c: Corrida = { id: novoId(), data: hoje, minutos: Math.round(minutos), ...(km && km > 0 && km < 100 ? { km: Math.round(km * 100) / 100 } : {}), doPlano };
  store.set("corridas", [...store.get("corridas", []), c].slice(-300));
  return c;
}

export function apagarCorrida(id: string): boolean {
  const todas = store.get("corridas", []);
  if (!todas.some(c => c.id === id)) return false;
  store.set("corridas", todas.filter(c => c.id !== id));
  return true;
}

// ── registro da academia (Fase 4) ──────────────────────────────────────────

export interface ResultadoDoRegistro {
  registros: Registro[];
  recordes: { exercicio: string; kg: number; antes: number }[];
  /** O treino da vez foi marcado como feito por causa do registro. */
  marcou?: string;
}

/** O treino em andamento. Esquecido há 5 h: guarda o que foi marcado (até a última série) e fecha. */
export function treinoEmAndamento(agora = new Date()): TreinoAtivo | null {
  const a = store.get("andamento", null);
  if (a && agora.getTime() - (a.ultimaSerieEm ?? a.inicio) > ESQUECIDO_MS + 2 * 3600_000) {
    if (marcadas(a) && a.ultimaSerieEm) salvarTreinoFeito(limparTreinoDoCelular(paraEnviar(a, a.inicio, a.ultimaSerieEm)), { em: a.ultimaSerieEm });
    else encerrarAndamento(a.id);
    return null;
  }
  return a;
}

/** O outro lado (a tela do PC ou o celular) mandou o dele: junta e devolve o que vale. */
export function sincronizarAndamento(veio: { treino?: TreinoAtivo | null; encerrou?: string }, agora = new Date()): EstadoAndamento {
  treinoEmAndamento(agora);
  const antes: EstadoAndamento = { andamento: store.get("andamento", null), encerrados: store.get("encerrados", []) };
  const novo = juntarAndamento(antes, veio);
  if (novo.andamento !== antes.andamento) store.set("andamento", novo.andamento);
  if (novo.encerrados !== antes.encerrados) store.set("encerrados", novo.encerrados);
  return novo;
}

const encerrarAndamento = (id: string) => {
  const novo = juntarAndamento({ andamento: store.get("andamento", null), encerrados: store.get("encerrados", []) }, { encerrou: id });
  store.set("andamento", novo.andamento);
  store.set("encerrados", novo.encerrados);
};
/** Mudança feita aqui (voz ou RPC): sobe a versão. */
const mudarAndamento = (a: TreinoAtivo) => store.set("andamento", subirVersao(a, "p"));

/** O resumo do treino aberto (nome, começo e descanso), para o Hoje e a voz. */
export function sessaoAtual(agora = new Date()): Sessao | null {
  const a = treinoEmAndamento(agora);
  if (!a) return null;
  const ultimo = a.descansoAte ? [...a.exercicios].reverse().find(e => e.series.some(s => s.feita))?.nome : undefined;
  return { treinoId: a.treinoId ?? "", nome: a.nome, inicio: a.inicio, ...(a.descansoAte ? { descansoAte: a.descansoAte } : {}), ...(ultimo ? { descansoDe: ultimo } : {}) };
}

/**
 * Anota as séries: acha o exercício na ficha (o nome fica o da ficha; o mesmo exercício em dois
 * treinos vale o da sessão ou o da vez), completa séries/reps que ele não disse com as da ficha,
 * guarda, avisa recorde e atualiza a carga da ficha. Com treino em andamento, marca as séries nele (que
 * viram registro ao terminar) e liga o descanso; sem treino, marca o da vez como feito.
 */
export function registrarSeries(series: SerieFalada[], agora = new Date()): ResultadoDoRegistro {
  if (!series.length || series.length > 12) throw new Error("nenhuma série para anotar");
  const hoje = diaDe(agora);
  const treinos = listarTreinos();
  const todos = store.get("registros", []);
  let ativo = treinoEmAndamento(agora);
  const copia = ativo ? copiaAcademia(agora) : null;
  const novos: Registro[] = [];
  const recordes: ResultadoDoRegistro["recordes"] = [];
  const cargas = new Map<string, { treinoId: string; exercicio: string; kg: number }>();
  const preferido = ativo?.treinoId ?? treinoDaVez(treinos, store.get("feitos", []), hoje)?.treino.id;
  for (const s of series) {
    const achado = acharExercicio(treinos, s.exercicio, preferido);
    const exercicio = achado?.exercicio.nome ?? s.exercicio.charAt(0).toUpperCase() + s.exercicio.slice(1);
    let nSeries = s.series ?? achado?.exercicio.series ?? 3;
    const repsFicha = achado ? faixaDeReps(achado.exercicio.reps)?.[0] : undefined;
    let reps = s.reps ?? repsFicha ?? 10;
    const kgFicha = achado?.exercicio.carga ? Number(/(\d+(?:[.,]\d+)?)\s*kg/i.exec(achado.exercicio.carga)?.[1]?.replace(",", ".")) : NaN;
    let kg = s.kg ?? (s.series === undefined && s.reps === undefined && Number.isFinite(kgFicha) ? kgFicha : undefined);
    if (ativo) {
      const m = marcarFalado(ativo, { ...s, nome: exercicio, repsFicha, kgFicha: Number.isFinite(kgFicha) ? kgFicha : undefined }, copia, agora.getTime());
      ativo = m.ativo; nSeries = m.series; reps = m.reps; kg = m.kg;
    }
    const antes = recordeDe([...todos, ...novos], exercicio);
    if (kg !== undefined && antes?.kg !== undefined && kg > antes.kg) recordes.push({ exercicio, kg, antes: antes.kg });
    novos.push({ id: novoId(), data: hoje, exercicio: exercicio.slice(0, 80), series: nSeries, reps, ...(kg !== undefined ? { kg } : {}), ...(achado ? { treinoId: achado.treino.id } : {}), em: agora.getTime() });
    if (achado && s.kg !== undefined) cargas.set(`${achado.treino.id}|${achado.exercicio.nome}`, { treinoId: achado.treino.id, exercicio: achado.exercicio.nome, kg: s.kg });
  }
  if (ativo) mudarAndamento(ativo);
  else store.set("registros", [...todos, ...novos].slice(-3000));
  if (cargas.size) {
    store.set("treinos", store.get("treinos", []).map(t => ({
      ...t,
      exercicios: t.exercicios.map(e => { const c = cargas.get(`${t.id}|${e.nome}`); return c ? { ...e, carga: `${String(c.kg).replace(".", ",")} kg` } : e; }),
    })));
  }
  let marcou: string | undefined;
  if (!ativo) {
    const vez = treinoDaVez(treinos, store.get("feitos", []), hoje);
    if (vez && !vez.feitoHoje && novos.some(r => r.treinoId === vez.treino.id)) marcou = marcarTreino(true, vez.treino.id, hoje)?.nome;
  }
  return { registros: novos, recordes, ...(marcou ? { marcou } : {}) };
}

export function apagarRegistro(id: string): boolean {
  const todos = store.get("registros", []);
  if (!todos.some(r => r.id === id)) return false;
  store.set("registros", todos.filter(r => r.id !== id));
  return true;
}

export function listarRegistros(): Registro[] {
  return store.get("registros", []);
}

// ── sessão de treino (20/12) ────────────────────────────────────────────────

/** Começa o treino (o citado ou o da vez). Já aberta: continua a mesma. */
export function iniciarSessao(nome?: string, agora = new Date()): Sessao {
  const aberta = sessaoAtual(agora);
  if (aberta) return aberta;
  const treinos = listarTreinos();
  const treino = (nome ? acharTreino(treinos, nome) : undefined) ?? treinoDaVez(treinos, store.get("feitos", []), diaDe(agora))?.treino;
  if (!treino) throw new Error(nome ? `não achei o treino ${nome}` : "ainda não há ficha de treino");
  mudarAndamento(montarAtivo(treino, copiaAcademia(agora), agora.getTime()));
  return sessaoAtual(agora)!;
}

/** Pular o descanso ou somar 30 s. */
export function ajustarDescanso(acao: "pular" | "mais30", agora = new Date()): Sessao | null {
  const a = treinoEmAndamento(agora);
  if (!a) return null;
  const t = agora.getTime();
  mudarAndamento(acao === "mais30" && !a.descansoAte ? { ...a, descansoAte: t + 30_000, descansoTotal: 30 } : ajustarDescansoDo(a, acao === "pular" ? "pular" : 30, t));
  return sessaoAtual(agora);
}

export interface ResumoDoTreino {
  treino: string;
  minutos: number;
  series: number;
  volume: number;
  exercicios: number;
  recordes: { exercicio: string; kg: number }[];
  /** O volume da última vez desse treino (para comparar). */
  volumeAntes: number | null;
}

/** Os números do treino que acabou. Pura. */
export function resumoDoTreino(nome: string, inicio: number, fim: number, daSessao: Registro[], antes: Registro[], volumeAntes: number | null): ResumoDoTreino {
  const recordes: ResumoDoTreino["recordes"] = [];
  for (const nomeEx of new Set(daSessao.map(r => r.exercicio))) {
    const agoraMax = recordeDe(daSessao, nomeEx)?.kg;
    const antesMax = recordeDe(antes, nomeEx)?.kg;
    if (agoraMax !== undefined && antesMax !== undefined && agoraMax > antesMax) recordes.push({ exercicio: nomeEx, kg: agoraMax });
  }
  return {
    treino: nome, minutos: Math.max(1, Math.round((fim - inicio) / 60_000)),
    series: daSessao.reduce((s, r) => s + r.series, 0), volume: volumeDe(daSessao),
    exercicios: new Set(daSessao.map(r => r.exercicio)).size, recordes, volumeAntes,
  };
}

/** Fecha o treino: resumo, marca o treino como feito e guarda a sessão. Sem sessão: null. */
export function terminarSessao(agora = new Date()): ResumoDoTreino | null {
  const a = treinoEmAndamento(agora);
  if (!a) return null;
  if (marcadas(a)) return salvarTreinoFeito(limparTreinoDoCelular(paraEnviar(a, a.inicio, agora.getTime())));
  // Nada marcado ("terminei o treino" sem anotar): fica só a marca do dia.
  encerrarAndamento(a.id);
  if (a.treinoId && listarTreinos().some(t => t.id === a.treinoId)) marcarTreino(true, a.treinoId, diaDe(new Date(a.inicio)));
  return resumoDoTreino(a.nome, a.inicio, agora.getTime(), [], [], null);
}

export function cancelarSessao(): boolean {
  const a = store.get("andamento", null);
  if (!a) return false;
  encerrarAndamento(a.id);
  return true;
}

// ── treino feito no celular (21/12) ─────────────────────────────────────────

/**
 * Guarda (ou troca, se o id já existe: reenvio da fila ou edição do histórico) o treino feito no
 * celular: as séries viram registros, a sessão entra no histórico e o treino da ficha fica marcado
 * no dia. Devolve o resumo (recordes contra o que havia antes).
 *
 * 26/12: `versao` é a do treino em andamento que terminou: se o PC marcou séries nele sem o celular ver,
 * elas entram junto. Com `em` (a hora da mudança no celular), editado ou apagado aqui depois: fica o daqui.
 */
export function salvarTreinoFeito(t: TreinoDoCelular, o: { versao?: Versao; em?: number } = {}): ResumoDoTreino {
  const aberto = store.get("andamento", null), jaFeito = store.get("sessoes", []).find((x) => x.id === t.id);
  const doAberto = aberto?.id === t.id ? versaoDe(aberto) : undefined;
  const juntou = semSeVer(o.versao, doAberto) || semSeVer(o.versao, jaFeito?.versao);
  if (semSeVer(o.versao, doAberto)) t = juntarFeitos(t, paraEnviar(aberto!, aberto!.inicio, t.fim));
  if (semSeVer(o.versao, jaFeito?.versao)) t = juntarFeitos(t, historicoDeTreinos(100).find((x) => x.id === t.id)!);
  // Fechado aqui sem as últimas séries do celular: as dele valem, mesmo mais velhas.
  const temMais = !!o.versao && !!jaFeito?.versao && o.versao.c > jaFeito.versao.c;
  if (!juntou && !temMais && (mudouDepois(jaFeito?.mudouEm, o.em) || mudouDepois(store.get("apagadosEm", {})[t.id], o.em))) {
    encerrarAndamento(t.id);
    return resumoDoTreino(t.nome, t.inicio, t.fim, [], [], null);
  }
  const em = o.em ?? Date.now();
  const versao = o.versao ?? doAberto ?? jaFeito?.versao;
  const todos = store.get("registros", []).filter((r) => r.treinoFeitoId !== t.id);
  const sessoes = store.get("sessoes", []);
  const { registros, sessao } = treinoDoCelular(t);
  const novos: Registro[] = registros.map((r) => ({ ...r, id: novoId() }));
  const antes = todos.filter((r) => r.em < t.inicio);
  const anterior = [...sessoes].reverse().find((x) => x.treinoId && x.treinoId === sessao.treinoId && x.id !== t.id && x.inicio < t.inicio);
  store.set("registros", [...todos, ...novos].sort((a, b) => a.em - b.em).slice(-3000));
  store.set("sessoes", [...sessoes.filter((x) => x.id !== t.id), { ...sessao, mudouEm: em, ...(versao ? { versao } : {}) }].sort((a, b) => a.inicio - b.inicio).slice(-300));
  if (t.treinoId && listarTreinos().some((x) => x.id === t.treinoId)) marcarTreino(true, t.treinoId, diaDe(new Date(t.inicio)), em);
  encerrarAndamento(t.id);
  return resumoDoTreino(t.nome, t.inicio, t.fim, novos.filter((r) => r.tipo !== "aquecimento"), antes, anterior?.volume ?? null);
}

/** Apaga o treino feito (as séries, a sessão e a marca do dia, se não houver outro treino igual nele). */
export function apagarTreinoFeito(id: string, em?: number): boolean {
  garantirIdsDasSessoes();
  const sessoes = store.get("sessoes", []);
  const s = sessoes.find((x) => x.id === id);
  if (!s || mudouDepois(s.mudouEm, em)) return false;
  store.set("apagadosEm", Object.fromEntries([...Object.entries(store.get("apagadosEm", {})), [id, em ?? Date.now()]].slice(-100)));
  const resto = sessoes.filter((x) => x.id !== id);
  store.set("sessoes", resto);
  store.set("registros", store.get("registros", []).filter((r) => r.treinoFeitoId !== id));
  const dia = diaDe(new Date(s.inicio));
  if (s.treinoId && !resto.some((x) => x.treinoId === s.treinoId && diaDe(new Date(x.inicio)) === dia)) {
    store.set("feitos", store.get("feitos", []).filter((f) => !(f.data === dia && f.treinoId === s.treinoId)));
  }
  return true;
}

/** Sessões antigas (voz, CSV) ganham id e as séries delas passam a apontar para ele — para editar e apagar. */
function garantirIdsDasSessoes(): void {
  const sessoes = store.get("sessoes", []);
  if (sessoes.every((x) => x.id)) return;
  let registros = store.get("registros", []);
  const novas = sessoes.map((x) => {
    if (x.id) return x;
    const id = novoId();
    registros = registros.map((r) => (!r.treinoFeitoId && r.em >= x.inicio && r.em <= x.fim ? { ...r, treinoFeitoId: id } : r));
    return { ...x, id };
  });
  store.set("registros", registros);
  store.set("sessoes", novas);
}

export interface TreinoDoHistorico extends TreinoDoCelular { series: number; volume: number }

/** Os últimos treinos, do mais novo ao mais velho, com as séries (o histórico editável do celular). */
export function historicoDeTreinos(limite = 40): TreinoDoHistorico[] {
  garantirIdsDasSessoes();
  const registros = store.get("registros", []);
  return [...store.get("sessoes", [])].reverse().slice(0, Math.min(Math.max(limite, 1), 100)).map((x) => {
    const deles = registros.filter((r) => r.treinoFeitoId === x.id).sort((a, b) => a.em - b.em);
    const ordem: string[] = (x.exercicios ?? []).map((e) => e.nome);
    for (const r of deles) if (!ordem.includes(r.exercicio)) ordem.push(r.exercicio);
    return {
      id: x.id!, nome: x.nome, inicio: x.inicio, fim: x.fim, series: x.series, volume: x.volume,
      ...(x.treinoId ? { treinoId: x.treinoId } : {}),
      exercicios: ordem.map((nome) => {
        const nota = x.exercicios?.find((e) => e.nome === nome)?.nota;
        return {
          nome, ...(nota ? { nota } : {}),
          series: deles.filter((r) => r.exercicio === nome).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.em - b.em)
            .flatMap((r) => Array.from({ length: Math.min(Math.max(r.series, 1), 10) }, () => ({ tipo: r.tipo ?? "normal", reps: r.reps, ...(r.kg !== undefined ? { kg: r.kg } : {}) }))),
        };
      }).filter((e) => e.series.length),
    };
  });
}

export interface CopiaAcademia {
  treinos: Treino[];
  /** O id do treino da vez (rotação). */
  vez: string | null;
  treinosNoMes: number;
  temFichaAnterior: boolean;
  /** Por nome de exercício da ficha: a última vez série a série, o recorde, a sugestão, o descanso e o guia. */
  exercicios: Record<string, { anterior: SerieDoCelular[]; recorde: number | null; sugestao: number | null; descansoS: number; guia: GuiaDoExercicio | null }>;
  historico: TreinoDoHistorico[];
  em: number;
  /** 21/12: o catálogo inteiro (adicionar exercício sem o PC) e o que é da academia dele. */
  biblioteca?: ExercicioDaBiblioteca[];
  preferencias?: PreferenciasAcademia;
}

/** Tudo que a Academia do celular precisa para funcionar sem o PC. */
export function copiaAcademia(agora = new Date()): CopiaAcademia {
  const hoje = diaDe(agora);
  const treinos = listarTreinos();
  const feitos = store.get("feitos", []);
  const historico = historicoDeTreinos(40);
  const registros = store.get("registros", []);
  // O que ele fez na semana leve não vira "a última vez" nem puxa a sugestão para baixo.
  const preferencias = limparPreferencias(store.get("preferencias", null));
  const deVerdade = registros.filter((r) => !naSemanaLeve(preferencias, new Date(`${r.data}T23:59`).getTime()));
  const exercicios: CopiaAcademia["exercicios"] = {};
  for (const e of treinos.flatMap((t) => t.exercicios)) {
    if (exercicios[e.nome]) continue;
    exercicios[e.nome] = {
      anterior: anteriorPorSerie(deVerdade, e.nome, agora.getTime() + 1),
      recorde: recordeDe(registros, e.nome)?.kg ?? null,
      sugestao: sugestaoDeCarga(e, ultimaVezDoExercicio(deVerdade, e.nome, hoje)),
      descansoS: descansoDe(e),
      guia: guiaDoExercicio(e.nome),
    };
  }
  return {
    treinos, vez: treinoDaVez(treinos, feitos, hoje)?.treino.id ?? null,
    treinosNoMes: feitos.filter((f) => f.data.startsWith(hoje.slice(0, 7))).length,
    temFichaAnterior: !!store.get("fichaAnterior", null)?.length,
    exercicios, historico, em: agora.getTime(),
    biblioteca: CATALOGO.map((c) => ({ ...guiaDo(c), apelidos: c.apelidos })),
    preferencias,
  };
}

/** `base`: as que o celular tinha quando mudou. Com ela, só o que ele mudou entra (o que mudou aqui fica). */
export function salvarPreferencias(x: unknown, base?: unknown): PreferenciasAcademia {
  let p = limparPreferencias(x);
  if (base) {
    const b = limparPreferencias(base), aqui = limparPreferencias(store.get("preferencias", null));
    const igual = (u: unknown, v: unknown) => JSON.stringify(u) === JSON.stringify(v);
    const juntar = <V,>(d: Record<string, V>, v: Record<string, V>, a: Record<string, V>) => {
      const r = { ...a };
      for (const k of new Set([...Object.keys(d), ...Object.keys(v)])) if (!igual(d[k], v[k])) { if (k in v) r[k] = v[k]; else delete r[k]; }
      return r;
    };
    const { leve, leveNao } = Object.fromEntries((["leve", "leveNao"] as const).map((k) => [k, p[k] === b[k] ? aqui[k] : p[k]])) as Pick<PreferenciasAcademia, "leve" | "leveNao">;
    p = { ...(leve ? { leve } : {}), ...(leveNao ? { leveNao } : {}), placas: igual(p.placas, b.placas) ? aqui.placas : p.placas, barras: juntar(b.barras, p.barras, aqui.barras), alvos: juntar(b.alvos, p.alvos, aqui.alvos) };
  }
  store.set("preferencias", p);
  return p;
}

// ── a ficha: edição, troca e volta (20/12) ─────────────────────────────────

/** Guarda a ficha atual como "a de antes" (para voltar). */
export function guardarFichaAnterior(): void {
  const atual = store.get("treinos", []);
  if (atual.length) store.set("fichaAnterior", atual);
}

export function editarFichaSalvando(op: EdicaoDaFicha, agora = new Date()): string {
  const treinos = listarTreinos();
  const preferido = sessaoAtual(agora)?.treinoId ?? treinoDaVez(treinos, store.get("feitos", []), diaDe(agora))?.treino.id;
  const r = editarFicha(treinos, op, preferido);
  guardarFichaAnterior();
  store.set("treinos", r.treinos);
  return r.frase;
}

/** Volta a ficha de antes da última troca/edição (e a atual vira a "de antes": dá para ir e voltar). */
export function voltarFichaAnterior(): Treino[] | null {
  const antes = store.get("fichaAnterior", null);
  if (!antes?.length) return null;
  store.set("fichaAnterior", store.get("treinos", []));
  store.set("treinos", antes);
  return antes;
}

/** Junta o histórico importado sem repetir (mesmo exercício, mesma hora, mesmas reps e carga). */
export function importarHistorico(csv: string): { registros: number; treinos: number } {
  const h = historicoDoCsv(csv, listarTreinos());
  const todos = store.get("registros", []);
  const chave = (r: Omit<Registro, "id">) => `${r.em}|${norm(r.exercicio)}|${r.reps}|${r.kg ?? ""}`;
  const ja = new Map<string, number>();
  for (const r of todos) ja.set(chave(r), (ja.get(chave(r)) ?? 0) + 1);
  const novos: Registro[] = [];
  for (const r of h.registros) {
    const k = chave(r);
    const n = ja.get(k) ?? 0;
    if (n > 0) { ja.set(k, n - 1); continue; }
    novos.push({ ...r, id: novoId() });
  }
  store.set("registros", [...todos, ...novos].sort((a, b) => a.em - b.em).slice(-3000));
  const inicios = new Set(store.get("sessoes", []).map(x => x.inicio));
  const sessoes = h.sessoes.filter(x => !inicios.has(x.inicio));
  store.set("sessoes", [...store.get("sessoes", []), ...sessoes].sort((a, b) => a.inicio - b.inicio).slice(-300));
  const dias = new Set(store.get("feitos", []).map(f => f.data));
  store.set("feitos", [...store.get("feitos", []), ...h.feitos.filter(f => !dias.has(f.data))].sort((a, b) => a.data.localeCompare(b.data)).slice(-200));
  return { registros: novos.length, treinos: sessoes.length };
}

export interface EstadoAcademia {
  vez: { treino: Treino; feitoHoje: boolean; proximo: string | null } | null;
  /** O treino em andamento (o descanso correndo), ou null. */
  sessao: Sessao | null;
  /** Os exercícios do treino da vez (ou da sessão), com a última vez, o recorde, a sugestão e o gráfico. */
  exercicios: (Exercicio & { ultimo: Registro | null; recorde: number | null; hoje: Registro[]; descansoS: number; sugestao: number | null; historico: { data: string; kg: number; reps: number }[]; guia: GuiaDoExercicio | null })[];
  /** Tudo que anotou hoje (de qualquer treino). */
  hoje: Registro[];
  treinos: { id: string; nome: string; exercicios: number }[];
  treinosNoMes: number;
  temFichaAnterior: boolean;
}

/** O passo a passo, os músculos e o mapa do corpo do exercício (a imagem vem à parte, por id). */
export interface GuiaDoExercicio { id: string; nome: string; passos: string[]; primarios: string[]; secundarios: string[]; mapa: string }

export function guiaDoExercicio(nome: string): GuiaDoExercicio | null {
  const c = exercicioDoCatalogo(nome);
  return c ? guiaDo(c) : null;
}
const guiaDo = (c: ExercicioDoCatalogo): GuiaDoExercicio => ({ id: c.id, nome: c.nome, passos: c.passos, primarios: c.primarios.map(m => NOME_DO_MUSCULO[m]), secundarios: c.secundarios.map(m => NOME_DO_MUSCULO[m]), mapa: mapaDosMusculos(c.primarios, c.secundarios) });

export function estadoAcademia(agora = new Date()): EstadoAcademia {
  const hoje = diaDe(agora);
  const treinos = listarTreinos();
  const feitos = store.get("feitos", []);
  const registros = store.get("registros", []);
  const sessao = sessaoAtual(agora);
  const daSessao = sessao ? treinos.find(t => t.id === sessao.treinoId) : undefined;
  const vezRot = treinoDaVez(treinos, feitos, hoje);
  const vez = daSessao ? { treino: daSessao, feitoHoje: false } : vezRot;
  let proximo: string | null = null;
  if (vez && treinos.length > 1) proximo = treinos[(treinos.findIndex(t => t.id === vez.treino.id) + 1) % treinos.length].nome;
  const deHoje = registros.filter(r => r.data === hoje);
  return {
    vez: vez ? { ...vez, proximo } : null,
    sessao,
    exercicios: (vez?.treino.exercicios ?? []).map(e => ({
      ...e,
      ultimo: ultimoDoExercicio(registros, e.nome, hoje),
      recorde: recordeDe(registros, e.nome)?.kg ?? null,
      hoje: deHoje.filter(r => norm(r.exercicio) === norm(e.nome)),
      descansoS: descansoDe(e),
      sugestao: sugestaoDeCarga(e, ultimaVezDoExercicio(registros, e.nome, hoje)),
      historico: historicoDoExercicio(registros, e.nome),
      guia: guiaDoExercicio(e.nome),
    })),
    hoje: deHoje,
    treinos: treinos.map(t => ({ id: t.id, nome: t.nome, exercicios: t.exercicios.length })),
    treinosNoMes: feitos.filter(f => f.data.startsWith(hoje.slice(0, 7))).length,
    temFichaAnterior: !!store.get("fichaAnterior", null)?.length,
  };
}

// ── painel ───────────────────────────────────────────────────────────────────

export interface PainelCorpo {
  treinoHoje: { treino: Treino; feitoHoje: boolean; proximo: string | null } | null;
  treinos: Treino[];
  treinosNoMes: number;
  perfil: PerfilCorpo;
  faltaPerfil: string[];
  meta: MetaDoDia | null;
  corrida: ReturnType<typeof sessaoDoPlano> & { feitaHoje: boolean; ultimas: Corrida[] };
  pesos: { data: string; kg: number }[];
  sugestao: string | null;
}

export function montarPainelCorpo(agora = new Date()): PainelCorpo {
  const hoje = diaDe(agora);
  const treinos = listarTreinos();
  const feitos = store.get("feitos", []);
  const vez = treinoDaVez(treinos, feitos, hoje);
  let proximo: string | null = null;
  if (vez && treinos.length > 1) {
    const i = treinos.findIndex(t => t.id === vez.treino.id);
    proximo = treinos[(i + 1) % treinos.length].nome;
  }
  const perfil = lerPerfil();
  const corridas = store.get("corridas", []);
  const deHoje = corridas.filter(c => c.data === hoje);
  const kcalCorrida = perfil.pesoKg ? deHoje.reduce((s, c) => s + gastoDaCorrida(c.minutos, perfil.pesoKg!, c.km), 0) : 0;
  const mes = hoje.slice(0, 7);
  return {
    treinoHoje: vez ? { ...vez, proximo } : null,
    treinos,
    treinosNoMes: feitos.filter(f => f.data.startsWith(mes)).length,
    perfil,
    faltaPerfil: faltaNoPerfil(perfil),
    meta: metaDoDia(perfil, kcalCorrida),
    corrida: { ...sessaoDoPlano(corridas.filter(c => c.doPlano).length), feitaHoje: deHoje.length > 0, ultimas: corridas.slice(-5).reverse() },
    pesos: store.get("pesos", []).slice(-12),
    sugestao: sugestaoDoPeso(store.get("pesos", []), perfil.objetivo, agora),
  };
}

/** Os dados crus, para o backup. */
export function exportarCorpo(): Dados {
  return { treinos: store.get("treinos", []), feitos: store.get("feitos", []), perfil: lerPerfil(), pesos: store.get("pesos", []), corridas: store.get("corridas", []), registros: store.get("registros", []), andamento: store.get("andamento", null), encerrados: store.get("encerrados", []), sessoes: store.get("sessoes", []), feitosEm: store.get("feitosEm", {}), apagadosEm: store.get("apagadosEm", {}), preferencias: store.get("preferencias", null), fichaAnterior: store.get("fichaAnterior", null) };
}
/** Soma: o que já está aqui fica; do mesmo dia (peso) ou com o mesmo id, vale o daqui. */
export function importarCorpo(d: Partial<Dados>): void {
  const somar = (k: "treinos" | "feitos" | "pesos" | "corridas" | "registros" | "sessoes" | "encerrados") => {
    const chave = (x: any) => (k === "pesos" ? x?.data : x?.id) ?? JSON.stringify(x);
    const veio: unknown = d[k], daqui = store.get(k, []) as unknown[], tem = new Set(daqui.map(chave));
    if (Array.isArray(veio)) store.set(k, [...veio.filter(x => !tem.has(chave(x))), ...daqui] as never);
  };
  for (const k of ["treinos", "feitos", "pesos", "corridas", "registros", "sessoes", "encerrados"] as const) somar(k);
  // Só o que ele mudou aqui ganha da cópia: o valor de fábrica não é escolha dele.
  if (d.perfil && typeof d.perfil === "object") store.set("perfil", { ...PERFIL_PADRAO, ...d.perfil, ...Object.fromEntries(Object.entries(lerPerfil()).filter(([k, x]) => x !== PERFIL_PADRAO[k as keyof PerfilCorpo])) });
  if (Array.isArray(d.fichaAnterior) && !store.get("fichaAnterior", null)) store.set("fichaAnterior", d.fichaAnterior);
  if (d.preferencias && JSON.stringify(store.get("preferencias", null) ?? limparPreferencias(null)) === JSON.stringify(limparPreferencias(null))) salvarPreferencias(d.preferencias);
}

// ── puras: pedidos falados (atalho sem modelo) ──────────────────────────────

const sem = (t: string) => semAcento(t).replace(/[.!?]+$/, "").trim();

/** "treinei hoje", "fiz o treino", "terminei o treino B" → `{ nome? }`. */
export function pedidoDeTreino(texto: string): { nome?: string } | null {
  const t = sem(texto);
  if (/^(ja )?treinei( hoje)?$/.test(t) || /^(ja )?(fiz|terminei|acabei|conclui)( o)? treino( de hoje)?$/.test(t)) return {};
  const m = /^(?:ja )?(?:fiz|terminei|acabei|conclui)(?: o)? (treino [a-z0-9]+)$/.exec(t);
  return m ? { nome: m[1] } : null;
}

/** "corri 20 minutos", "corri 3 km em 25 min", "corri 2,5 quilometros em 20 minutos". */
export function pedidoDeCorrida(texto: string): { minutos: number; km?: number } | null {
  const t = sem(texto);
  if (!/^(ja )?(corri|fiz a corrida|fiz (a )?esteira)\b/.test(t)) return null;
  const minutos = /(\d+)\s*(?:min|minutos?)\b/.exec(t);
  if (!minutos) return null;
  const km = /(\d+(?:[.,]\d+)?)\s*(?:km|quilometros?|kilometros?)\b/.exec(t);
  return { minutos: Number(minutos[1]), ...(km ? { km: Number(km[1].replace(",", ".")) } : {}) };
}

/** "começa o treino", "bora treinar", "iniciar o treino B", "comecei a academia" → `{ nome? }`. Pura. */
export function pedidoDeInicioDeTreino(texto: string): { nome?: string } | null {
  const t = sem(texto).toLowerCase();
  if (/^(?:bora|vamos|vou) treinar(?: agora)?$/.test(t)) return {};
  const m = /^(?:(?:pode |vou |bora |vamos )?(?:comecar|comeca|comecei|iniciar|inicia|iniciei|abre|abrir|liga)|bora)(?: o| a)? (?:treino|academia)(?: ([a-z]|de [a-z ]+))?(?: agora)?$/.exec(t);
  if (!m) return null;
  return m[1] ? { nome: m[1].replace(/^de /, "") } : {};
}

/** "peguei 45 no supino", "fiz o leg press com 80", "subi pra 36 no supino" → a carga do exercício. Pura. */
export function pedidoDeCarga(texto: string): SerieFalada | null {
  const t = sem(texto).toLowerCase().replace(/\s+hoje$/, "");
  const kg = (s: string) => { const n = Number(s.replace(",", ".")); return n > 0 && n <= 500 ? n : null; };
  let m = /^(?:hoje )?(?:peguei|puxei|empurrei|levantei|botei|coloquei|subi(?: pra| para)?|usei|fiz)\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg|quilos?|kilos?)?\s+(?:no|na|em|de|pro|pra)\s+(.{3,60})$/.exec(t);
  if (m && kg(m[1])) return { exercicio: m[2].trim(), kg: kg(m[1])! };
  m = /^(?:hoje )?(?:fiz|peguei|mandei)\s+(?:o |a )?(.{3,60}?)\s+com\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg|quilos?|kilos?)?$/.exec(t);
  if (m && kg(m[2])) return { exercicio: m[1].trim(), kg: kg(m[2])! };
  return null;
}

/** "fiz o leg press", "terminei a rosca scott" → o exercício (as séries da ficha). Pura. */
export function pedidoDeExercicioFeito(texto: string): SerieFalada | null {
  const t = sem(texto).toLowerCase().replace(/\s+hoje$/, "");
  const m = /^(?:ja )?(?:fiz|terminei|acabei|mandei)\s+(?:o |a |os |as )?(.{3,60})$/.exec(t);
  if (!m || /\btreino\b|academia|\d/.test(m[1])) return null;
  return { exercicio: m[1].trim() };
}

/** "pesei 58 quilos", "estou com 58,5 kg", "meu peso hoje é 58". */
export function pedidoDePeso(texto: string): number | null {
  const t = sem(texto);
  const m = /^(?:hoje )?(?:pesei|me pesei e deu|estou pesando|to pesando|estou com|to com|meu peso(?: hoje)? (?:e|esta|ta))\s+(\d{2,3}(?:[.,]\d)?)\s*(?:kg|quilos?|kilos?)?$/.exec(t);
  if (!m) return null;
  const kg = Number(m[1].replace(",", "."));
  if (kg < 30 || kg > 250) return null;
  // "estou com 60" pode ser qualquer coisa; com "estou com" a unidade é obrigatória.
  if (/^(?:hoje )?(?:estou com|to com)/.test(t) && !/kg|quilo|kilo/.test(t)) return null;
  return kg;
}
