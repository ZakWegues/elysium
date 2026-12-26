import Store from "electron-store";
import { diaLocal } from "./hora";
import { mudouDepois } from "./maisRecente";

/**
 * 26/12: o dia montado em um toque ("Montar meu dia"): cada coisa de hoje com a sua hora. Quem monta é a
 * tela (`meuDia.ts`, a mesma regra nos dois aparelhos); aqui fica guardado só o de hoje.
 */
const TIPOS = ["escola", "estudo", "treino", "tarefa", "jogo"] as const;
export interface BlocoDoDia { ref: string; tipo: (typeof TIPOS)[number]; titulo: string; hora: string; min: number }
export interface MeuDia { dia: string; blocos: BlocoDoDia[] }

const store = new Store<{ atual: (MeuDia & { em: number }) | null }>({ name: "meu-dia", defaults: { atual: null } });

/** Só o que tem cara de bloco. Pura. */
export function limparBlocos(x: unknown): BlocoDoDia[] {
  return (Array.isArray(x) ? x : []).slice(0, 30).flatMap((b): BlocoDoDia[] => {
    const o = (b ?? {}) as Record<string, unknown>;
    const ref = String(o["ref"] ?? "").slice(0, 80), titulo = String(o["titulo"] ?? "").trim().slice(0, 200), hora = String(o["hora"] ?? ""), min = Number(o["min"]);
    const tipo = TIPOS.find((t) => t === o["tipo"]);
    return ref && titulo && tipo && /^([01]\d|2[0-3]):[0-5]\d$/.test(hora) ? [{ ref, tipo, titulo, hora, min: min > 0 && min <= 600 ? Math.round(min) : 30 }] : [];
  });
}

export function meuDia(hoje = diaLocal()): MeuDia | null {
  const a = store.get("atual", null);
  return a && a.dia === hoje && a.blocos.length ? { dia: a.dia, blocos: a.blocos } : null;
}

/** Vazio = desmontar. O de outro dia (celular que ficou sem internet) e o mais velho que o daqui não entram. */
export function guardarMeuDia(dia: string, blocos: unknown, em: number, veio?: unknown): MeuDia | null {
  const a = store.get("atual", null);
  if (dia === diaLocal() && !(a?.dia === dia && mudouDepois(a.em, veio))) store.set("atual", { dia, blocos: limparBlocos(blocos), em });
  return meuDia();
}
