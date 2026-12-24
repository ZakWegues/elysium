import { semAcento } from "../texto";
import type { Atalho, Janela, Passo } from "./tipos";

/** "12 vezes 8", "15% de 200", "3,5 mais 2": a conta como se digita e o resultado, ou null. Pura. */
export function contaDe(pedido: string): { digitar: string; mostra: string; valor: string } | null {
  let t = semAcento(pedido).trim().replace(/[?!.]+$/, "").replace(/^(?:me )?(?:faz|faca|calcul\w*|quanto (?:e|da)|soma|resolve)\s+(?:a conta (?:de )?|a soma de |ai )?/, "").replace(/ (?:na|nessa) calculadora$/, "");
  t = t.replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (n) => n.replace(/\./g, "")).replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(\d)\s*(?:%|por cento) d[eo] /g, "$1/100*").replace(/\b(?:vezes|multiplicado por)\b|(?<=\d) ?x ?(?=\d)|×/g, "*").replace(/\bmais\b/g, "+").replace(/\bmenos\b/g, "-").replace(/\bdividid[oa] por\b|÷/g, "/").replace(/\s+/g, "");
  if (t.length > 60 || !/^\d+(\.\d+)?([*/+-]\d+(\.\d+)?)+$/.test(t)) return null;
  const nums = t.split(/[*/+-]/).map(Number), ops = t.match(/[*/+-]/g)!;
  // Primeiro vezes e dividir, depois somar e tirar.
  for (let i = 0; i < ops.length;) if (/[*/]/.test(ops[i])) { nums.splice(i, 2, ops[i] === "*" ? nums[i] * nums[i + 1] : nums[i] / nums[i + 1]); ops.splice(i, 1); } else i++;
  const v = nums.slice(1).reduce((s, n, i) => (ops[i] === "+" ? s + n : s - n), nums[0]);
  if (!Number.isFinite(v)) return null;
  const br = (x: string) => x.replace(/\./g, ",");
  // A Calculadora padrão faz na ordem em que se digita: o "vezes" vai na frente. Dois deles não cabem.
  const termos = t.match(/[+-]?[^+-]+/g)!, grupos = termos.filter((x) => /[*/]/.test(x)), g = grupos[0];
  const digitar = grupos.length > 1 || g?.startsWith("-") ? "" : g ? [g.replace(/^\+/, ""), ...termos.filter((x) => x !== g).map((x) => (/^[+-]/.test(x) ? x : `+${x}`))].join("") : t;
  return { digitar: br(digitar), mostra: br(t.replace(/\*/g, " × ").replace(/\//g, " ÷ ").replace(/([+-])/g, " $1 ")), valor: br(String(Number(v.toPrecision(12)))) };
}

const passo = (p: Partial<Passo> & Pick<Passo, "acao" | "fala">): Passo => ({ arriscado: false, ...p });
/** Com a Calculadora na frente, digita a conta direto. */
export function contaNaCalculadora(pedido: string, janela: Janela): Atalho | null {
  const c = /^(calculadora|calculator)$/.test(semAcento(janela.titulo).trim()) ? contaDe(pedido) : null;
  return c?.digitar ? { passos: [passo({ acao: "tecla", tecla: "esc", fala: "Limpando a calculadora" }), passo({ acao: "escrever", texto: c.digitar, fala: `Fazendo ${c.mostra}` }), passo({ acao: "tecla", tecla: "enter", fala: "Vendo o resultado" })], fim: `${c.mostra} = ${c.valor}.` } : null;
}
