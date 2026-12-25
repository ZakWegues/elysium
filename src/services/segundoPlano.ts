import * as crypto from "node:crypto";
import { semAcento } from "./texto";

/**
 * Tarefas em segundo plano (25/11): "pesquisa isso em segundo plano" — a conversa continua e ela avisa
 * quando terminar (e no celular, se ele saiu). Rodam no agente do PC, uma por vez, com as mesmas
 * confirmações de sempre. Puro, menos a fila.
 */
export type EstadoDaTarefa = "fila" | "fazendo" | "pronta" | "falhou" | "parada";
/**
 * Uma tarefa de fundo. `tipo` (21/12): "ely" roda no agente de sempre; "hermes" é o trabalho de
 * várias etapas (criar documento, planilha, site, organizar arquivos), com a etapa ao vivo.
 */
export interface TarefaDeFundo {
  id: string; pedido: string; em: number; estado: EstadoDaTarefa; resultado: string;
  tipo: "ely" | "hermes"; etapa: string; pergunta: string | null; arquivos: string[]; fimEm: number | null;
}
/** O que o executor do Hermes recebe para contar o andamento, perguntar e saber que mandaram parar. */
export interface Andamento { etapa: (texto: string) => void; perguntar: (descricao: string) => Promise<boolean>; sinal: AbortSignal }

/** Tira o "em segundo plano" do pedido. null = não é disso. Pura. */
export function pedeSegundoPlano(texto: string): string | null {
  const re = /[,\s]*\b(?:em segundo plano|em background|por tr[aá]s|enquanto isso|e (?:me )?avisa (?:quando|assim que) (?:terminar|acabar|ficar pronto))\b[,\s]*/i;
  if (!re.test(texto)) return null;
  const resto = texto.replace(re, " ").replace(/\s+/g, " ").replace(/\s+([.!?])/g, "$1").trim().replace(/^(?:vai|v[aá])\s+(?=\w+(?:ndo|r)\b)/i, "");
  return resto.split(/\s+/).length >= 3 && resto.length <= 1500 ? resto : null;
}

/** "o que está fazendo em segundo plano?" Pura. */
export function perguntaDoFundo(texto: string): boolean {
  const t = semAcento(texto);
  return t.length < 80 && /\b(?:segundo plano|fundo)\b/.test(t) && /^(?:o que|quais|como (?:esta|vai|ta)|tem)\b/.test(t);
}

const tarefas: TarefaDeFundo[] = [];
const paradas = new Map<string, AbortController>();
const respostas = new Map<string, (sim: boolean) => void>();
let rodando = false;
let rodar: ((pedido: string) => Promise<string>) | null = null;
let rodarNoHermes: ((pedido: string, a: Andamento) => Promise<{ fala: string; arquivos: string[] }>) | null = null;
let avisar: ((t: TarefaDeFundo) => void) | null = null;
let mudou: ((lista: TarefaDeFundo[]) => void) | null = null;
/**
 * Quanto a tarefa espera o "sim" para uma ação sem volta. Sem resposta, vale "não". 25/12: eram 10 min,
 * mas o Hermes desiste em 5 e o cartão ficava pedindo um sim que não valia mais.
 */
const ESPERA_DA_PERGUNTA_MS = 270_000;

export function ligarSegundoPlano(o: {
  executar: (pedido: string) => Promise<string>;
  noHermes?: (pedido: string, a: Andamento) => Promise<{ fala: string; arquivos: string[] }>;
  aoTerminar: (t: TarefaDeFundo) => void;
  /** A cada etapa, pergunta ou fim: o cartão do PC e o do celular se redesenham. */
  aoMudar?: (lista: TarefaDeFundo[]) => void;
}): void { rodar = o.executar; rodarNoHermes = o.noHermes ?? null; avisar = o.aoTerminar; mudou = o.aoMudar ?? null; }

const vivas = () => tarefas.filter((t) => t.estado === "fila" || t.estado === "fazendo");
const contar = () => { try { mudou?.(tarefasDeFundo()); } catch { /* quem ouve não derruba a tarefa */ } };

/** As que estão rodando ou na fila e as últimas prontas (até 1 h), da mais nova para a mais velha. */
export function tarefasDeFundo(agora = Date.now()): TarefaDeFundo[] {
  return tarefas.filter((t) => t.fimEm === null || agora - t.fimEm < 60 * 60_000).slice(-6).reverse().map((t) => ({ ...t }));
}
/** As que ainda rodam e as que acabaram de `ms` para cá: o que o painel perdeu enquanto estava fora da memória. */
export function tarefasDesde(ms: number): TarefaDeFundo[] {
  return tarefas.filter((t) => t.fimEm === null || t.fimEm >= ms).reverse().map((t) => ({ ...t }));
}
export function tarefaDeFundo(id: string): TarefaDeFundo | null { return tarefas.find((t) => t.id === id) ?? null; }

export function porEmSegundoPlano(pedido: string, op: { tipo?: "ely" | "hermes"; agora?: number } = {}): string {
  if (!rodar) return "";
  const tipo = op.tipo === "hermes" && rodarNoHermes ? "hermes" : "ely";
  const antes = vivas().length;
  if (antes >= 5) return "Já tenho cinco coisas na fila. Espera uma terminar.";
  tarefas.push({ id: crypto.randomBytes(4).toString("hex"), pedido, em: op.agora ?? Date.now(), estado: "fila", resultado: "", tipo, etapa: "", pergunta: null, arquivos: [], fimEm: null });
  while (tarefas.length > 20) tarefas.shift();
  contar();
  void andar();
  if (antes) return `Pus na fila, atrás de ${antes}. Te aviso quando terminar.`;
  return tipo === "hermes" ? "Tô nisso. Pode seguir com o resto, te aviso quando ficar pronto." : "Vou fazendo. Te aviso quando terminar.";
}

async function andar(): Promise<void> {
  if (rodando || !rodar) return;
  const t = tarefas.find((x) => x.estado === "fila");
  if (!t) return;
  rodando = true;
  t.estado = "fazendo";
  t.etapa = t.tipo === "hermes" ? "Preparando…" : "Fazendo…";
  contar();
  const parar = new AbortController();
  paradas.set(t.id, parar);
  try {
    const parou = new Promise<never>((_, nao) => parar.signal.addEventListener("abort", () => nao(new Error("parada")), { once: true }));
    if (t.tipo === "hermes" && rodarNoHermes) {
      const r = await Promise.race([rodarNoHermes(t.pedido, {
        sinal: parar.signal,
        etapa: (texto) => { if (t.estado === "fazendo" && texto && texto !== t.etapa) { t.etapa = texto; contar(); } },
        perguntar: (descricao) => perguntar(t, descricao),
      }), parou]);
      t.resultado = r.fala; t.arquivos = r.arquivos;
    } else t.resultado = await Promise.race([rodar(t.pedido), parou]);
    t.estado = "pronta";
  } catch (e) {
    t.estado = parar.signal.aborted ? "parada" : "falhou";
    t.resultado = parar.signal.aborted ? "Parei, como você pediu." : e instanceof Error ? e.message : "não deu certo";
  }
  t.etapa = ""; t.fimEm = Date.now();
  // Parada no meio de uma pergunta: vale "não" já, em vez de o agente ficar esperando o prazo.
  respostas.get(t.id)?.(false);
  paradas.delete(t.id);
  rodando = false;
  contar();
  if (t.estado !== "parada") avisar?.(t);
  void andar();
}

function perguntar(t: TarefaDeFundo, descricao: string): Promise<boolean> {
  if (t.fimEm !== null) return Promise.resolve(false);
  return new Promise((ok) => {
    const fim = (sim: boolean) => { clearTimeout(prazo); respostas.delete(t.id); t.pergunta = null; contar(); ok(sim); };
    const prazo = setTimeout(() => fim(false), ESPERA_DA_PERGUNTA_MS);
    prazo.unref?.();
    respostas.set(t.id, fim);
    t.pergunta = descricao;
    contar();
  });
}

/** O "Sim"/"Não" do cartão. `false` = não havia pergunta. */
export function responderTarefa(id: string, sim: boolean): boolean {
  const r = respostas.get(id);
  r?.(sim);
  return !!r;
}

/** Para a que está rodando ou tira da fila. `false` = já tinha acabado. */
export function pararTarefa(id: string): boolean {
  const t = tarefas.find((x) => x.id === id);
  if (!t || t.fimEm !== null) return false;
  if (t.estado === "fila") { t.estado = "parada"; t.resultado = "Tirei da fila."; t.fimEm = Date.now(); contar(); return true; }
  paradas.get(id)?.abort();
  return true;
}

export function situacaoDoFundo(): string {
  const agora = vivas();
  if (!agora.length) {
    const u = [...tarefas].reverse().find((t) => t.estado === "pronta");
    return u ? `Nada rodando. A última foi “${u.pedido.slice(0, 80)}”, pronta.` : "Nada rodando em segundo plano.";
  }
  return `${agora.map((t) => `“${t.pedido.slice(0, 70)}” (${t.estado === "fila" ? "na fila" : (t.etapa || "fazendo").replace(/…$/, "").toLowerCase()})`).join("; ")}.`;
}
