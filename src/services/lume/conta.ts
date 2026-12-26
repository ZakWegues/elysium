import { semAcento } from "../texto";
import type { Atalho, Janela, Passo } from "./tipos";

/** "12 vezes 8", "15% de 200", "3,5 mais 2": a conta como se digita e o resultado, ou null. Pura. */
type Conta = { digitar: string; mostra: string; valor: string };
const DEPOIS = /(?:,| e| ai)? (?:e |ai |depois |entao )*(?:(multiplic\w*(?: tudo)? por|vezes)|(divid\w*(?: tudo)? por)|(som\w*(?: com| mais)?|mais)|(subtra\w*|tir\w*|diminu\w*|menos)) (\d+(?:[.,]\d+)?)$/;
/** "Soma 10 e divide por 2": continua a conta de antes, em vez de ser outro pedido. Pura. */
export const continuaConta = (parte: string): boolean => { let t = ` ${semAcento(parte).trim().replace(/[?!.]+$/, "")}`, m; while ((m = DEPOIS.exec(t))) { t = t.slice(0, m.index); if (!t.trim()) return true; } return false; };
const UM_A_UM: Record<string, number> = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 };
const POR_EXTENSO = new RegExp(`\\b(?:${Object.keys(UM_A_UM).join("|")})\\b(?:(?: e)? (?:${Object.keys(UM_A_UM).join("|")})\\b)*`, "g");
/** "Vinte e cinco vezes quatro" → "25 vezes 4". `t` já sem acento. Pura. */
export const emDigitos = (t: string): string => t.replace(POR_EXTENSO, (dito) => {
  let total = 0, grupo = 0, ultimo = Infinity; const sai: number[] = [];
  for (const w of dito.split(/ e | /)) {
    const v = UM_A_UM[w];
    if (v === 1000 && total === 0) { total = (grupo || 1) * 1000; grupo = 0; ultimo = 1000; continue; }
    // "Dois e três" são dois números; "vinte e três" é um.
    if (v >= ultimo || (ultimo < 20) || (ultimo < 100 && v > 9)) { sai.push(total + grupo); total = 0; grupo = 0; }
    grupo += v; ultimo = v;
  }
  return [...sai, total + grupo].join(" e ");
});
export function contaDe(pedido: string): Conta | null {
  const simples = raizOuPotencia(pedido) ?? contaSimples(pedido) ?? contaSimples(emDigitos(semAcento(pedido))); if (simples) return simples;
  // "15% de 240, depois multiplica por 3": na ordem falada, que é como a Calculadora padrão faz.
  const n = semAcento(pedido).trim().replace(/[?!.]+$/, "").replace(ALI, ""), m = DEPOIS.exec(n); if (!m) return null;
  const antes = contaDe(n.slice(0, m.index)); if (!antes?.digitar) return null;
  const op = m[1] ? "*" : m[2] ? "/" : m[3] ? "+" : "-", a = Number(antes.valor.replace(",", ".")), b = Number(m[5].replace(",", ".")), v = op === "*" ? a * b : op === "/" ? a / b : op === "+" ? a + b : a - b;
  if (!Number.isFinite(v)) return null;
  const br = (x: string) => x.replace(/\./g, ",");
  return { digitar: `${antes.digitar}${op}${br(String(b))}`, mostra: `(${antes.mostra}) ${{ "*": "×", "/": "÷", "+": "+", "-": "-" }[op]} ${br(String(b))}`, valor: br(String(Number(v.toPrecision(12)))) };
}
/** "Faz 12 vezes 8 por lá", "nela", "na calculadora": onde, e não parte da conta. */
const ALI = /(?:,? (?:(?:na|nessa|com a|pela|usando a) calculadora|(?:por )?(?:la|ali|aqui)|nela|pra mim|para mim))+$/;
const VE = "(?:(?:me )?(?:v[eê]j?a?|ver|desc[ou]br\\w*|calcul\\w*|faz\\w*|faca|diz|diga|fal[ae]|mostr\\w*|ach\\w*|sab\\w*|resolv\\w*|tir\\w*|bot\\w*|coloc\\w*|peg\\w*|extra\\w*)(?: (?:(?:pra|para) mim|(?:por )?(?:ali|la|aqui)|nela))?|qual|quanto|quero saber)(?: (?:quanto |qual )?que(?= (?:e|da) ))?";
const RAIZ = new RegExp(`^(?:${VE} (?:(?:e|da|quanto (?:e|da)|qual (?:e|a)|a conta d[ea]|o valor d[ea]) )?)?(?:a )?rai[zs](?: (quadrada|cubica))?(?: d[eo](?: numero)?)? (\\d[\\d.]*(?:,\\d+)?)$`);
const POTENCIA = new RegExp(`^(?:${VE} (?:(?:e|da|quanto e) )?)?(\\d+(?:,\\d+)?) (?:(?:elevad[oa] )?a[o]? (quadrado|cubo)|elevad[oa] (?:a|ao|na) (?:potencia )?(\\d{1,2}))$`);
/** "Raiz de 259", "5 ao quadrado", "2 elevado a 10". */
function raizOuPotencia(pedido: string): Conta | null {
  const n = emDigitos(semAcento(pedido).replace(/√ ?/g, "raiz de ").trim().replace(/[?!.]+$/, "")).replace(ALI, ""), r = RAIZ.exec(n), p = r ? null : POTENCIA.exec(n), br = (x: number) => String(Number(x.toPrecision(12))).replace(".", ",");
  if (r) { const x = Number(r[2].replace(/\.(?=\d{3})/g, "").replace(",", ".")), v = r[1] === "cubica" ? Math.cbrt(x) : Math.sqrt(x); return Number.isFinite(v) ? { digitar: r[1] === "cubica" ? "" : `${br(x)}@`, mostra: `${r[1] === "cubica" ? "∛" : "√"}${br(x)}`, valor: br(v) } : null; }
  if (!p) return null;
  const base = Number(p[1].replace(",", ".")), e = p[2] === "quadrado" ? 2 : p[2] === "cubo" ? 3 : Number(p[3]), v = base ** e;
  return Number.isFinite(v) && v < 1e15 ? { digitar: Array(e).fill(br(base)).join("*").slice(0, 60), mostra: `${br(base)}${p[2] === "quadrado" ? "²" : p[2] === "cubo" ? "³" : ` elevado a ${e}`}`, valor: br(v) } : null;
}
function contaSimples(pedido: string): Conta | null {
  let t = semAcento(pedido).trim().replace(/[?!.]+$/, "").replace(ALI, "").replace(/^(?:me )?(?:(?:ve|desc[ou]br\w*|diz|diga|fal[ae]) )?(?:faz|faca|calcul\w*|quanto (?:e|da)|soma|resolve)\s+(?:a conta (?:de )?|a soma de |ai )?/, "");
  if (/^(?:faz(?:er)? a )?som[ae]/.test(semAcento(pedido).trim())) t = t.replace(/(\d) (?:com|e) (?=\d)/g, "$1 mais ");
  t = t.replace(/^(?:a )?metade d[eo] (\d[\d.,]*)$/, "$1 / 2").replace(/^o dobro d[eo] (\d[\d.,]*)$/, "$1 * 2").replace(/^o triplo d[eo] (\d[\d.,]*)$/, "$1 * 3");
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
