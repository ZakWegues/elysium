import * as crypto from "node:crypto";
import { semAcento } from "./texto";

/**
 * Tarefas em segundo plano (25/11): "pesquisa isso em segundo plano" — a conversa continua e ela avisa
 * quando terminar (e no celular, se ele saiu). Rodam no agente do PC, uma por vez, com as mesmas
 * confirmações de sempre. Puro, menos a fila.
 */
export type EstadoDaTarefa = "fila" | "fazendo" | "pronta" | "falhou" | "parada";
/**
 * Uma tarefa de fundo. `tipo` (21/12): "ely" roda no agente de sempre; "documento" escreve e
 * monta um arquivo (documentos.ts), com a etapa ao vivo e o arquivo no fim.
 */
export interface TarefaDeFundo {
  id: string; pedido: string; em: number; estado: EstadoDaTarefa; resultado: string;
  tipo: "ely" | "documento"; etapa: string; arquivos: string[]; fimEm: number | null;
}
/** Para contar o andamento e saber que mandaram parar. */
export interface Andamento { etapa: (texto: string) => void; sinal: AbortSignal }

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
let rodando = false;
let rodar: ((pedido: string) => Promise<string>) | null = null;
let rodarDocumento: ((pedido: string, a: Andamento) => Promise<{ fala: string; arquivos: string[] }>) | null = null;
let avisar: ((t: TarefaDeFundo) => void) | null = null;
let mudou: ((lista: TarefaDeFundo[]) => void) | null = null;

export function ligarSegundoPlano(o: {
  executar: (pedido: string) => Promise<string>;
  documento?: (pedido: string, a: Andamento) => Promise<{ fala: string; arquivos: string[] }>;
  aoTerminar: (t: TarefaDeFundo) => void;
  /** A cada etapa ou fim: o cartão do PC e o do celular se redesenham. */
  aoMudar?: (lista: TarefaDeFundo[]) => void;
}): void { rodar = o.executar; rodarDocumento = o.documento ?? null; avisar = o.aoTerminar; mudou = o.aoMudar ?? null; }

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

export function porEmSegundoPlano(pedido: string, op: { tipo?: "ely" | "documento"; agora?: number } = {}): string {
  if (!rodar) return "";
  const tipo = op.tipo === "documento" && rodarDocumento ? "documento" : "ely";
  const antes = vivas().length;
  if (antes >= 5) return "Já tenho cinco coisas na fila. Espera uma terminar.";
  tarefas.push({ id: crypto.randomBytes(4).toString("hex"), pedido, em: op.agora ?? Date.now(), estado: "fila", resultado: "", tipo, etapa: "", arquivos: [], fimEm: null });
  while (tarefas.length > 20) tarefas.shift();
  contar();
  void andar();
  if (antes) return `Pus na fila, atrás de ${antes}. Te aviso quando terminar.`;
  return tipo === "documento" ? "Tô nisso. Pode seguir com o resto, te aviso quando ficar pronto." : "Vou fazendo. Te aviso quando terminar.";
}

async function andar(): Promise<void> {
  if (rodando || !rodar) return;
  const t = tarefas.find((x) => x.estado === "fila");
  if (!t) return;
  rodando = true;
  t.estado = "fazendo";
  t.etapa = t.tipo === "documento" ? "Preparando…" : "Fazendo…";
  contar();
  const parar = new AbortController();
  paradas.set(t.id, parar);
  try {
    const parou = new Promise<never>((_, nao) => parar.signal.addEventListener("abort", () => nao(new Error("parada")), { once: true }));
    if (t.tipo === "documento" && rodarDocumento) {
      const r = await Promise.race([rodarDocumento(t.pedido, {
        sinal: parar.signal,
        etapa: (texto) => { if (t.estado === "fazendo" && texto && texto !== t.etapa) { t.etapa = texto; contar(); } },
      }), parou]);
      t.resultado = r.fala; t.arquivos = r.arquivos;
    } else t.resultado = await Promise.race([rodar(t.pedido), parou]);
    t.estado = "pronta";
  } catch (e) {
    t.estado = parar.signal.aborted ? "parada" : "falhou";
    t.resultado = parar.signal.aborted ? "Parei, como você pediu." : e instanceof Error ? e.message : "não deu certo";
  }
  t.etapa = ""; t.fimEm = Date.now();
  paradas.delete(t.id);
  rodando = false;
  contar();
  if (t.estado !== "parada") avisar?.(t);
  void andar();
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
