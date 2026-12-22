import { getConfig } from "../main/config";
import { MATERIAS } from "./edital";
import { pediuParaEscrever } from "./escreverNoApp";
import { nomesParaOuvir } from "./gostos";
import { pedidoDeDitado } from "./listas";
import { transcreverLimpo } from "./stt";

/**
 * 21/12 — ditado limpo. "Digita, ééé, entrego na quinta, não, na sexta" escreve "Entrego na sexta":
 * o áudio passa de novo pelo modelo de transcrição que tira os vícios da fala e aplica o que ele
 * corrigiu falando. Sem ele (cota, rede, frase curta), uma limpeza local simples. "Digita literal …"
 * e o ajuste desligado escrevem do jeito que foi falado.
 */

const LITERAL = /^(?:literal(?:mente)?|exatamente|(?:do|d[oe]) jeito que eu (?:falei|falar|disse|disser))\s*[:,]?\s+/i;
/** Pedido de compor ("digita uma mensagem pedindo…"), que é do agente. Só no começo da frase. */
const COMPOR = /^(?:um|uma|o|a)?\s*(?:prompt|mensagem|e-?mail|carta|post|coment[áa]rio|resposta|texto|poema|hist[óo]ria|resumo|lista|c[óo]digo|reda[çc][ãa]o)\s+(?:sobre|pedindo|dizendo|falando|explicando|para|pra|pro|de|que|com)\b/i;

/** O que ditar, quando o pedido é só ditado: sem programa citado e sem nada para compor. Pura. */
export function ditadoDoPedido(pedido: string): { texto: string; literal: boolean } | null {
  const corpo = pedidoDeDitado(pedido.replace(/^\s*(?:ei\s+)?(?:ely|eli)[,!.]?\s+/i, ""));
  if (!corpo) return null;
  const literal = LITERAL.test(corpo);
  const texto = corpo.replace(LITERAL, "").trim();
  if (!texto || COMPOR.test(texto)) return null;
  // "digita oi no Chrome" / "digita no Word: …": o destino vem no começo ou no fim.
  const p = texto.replace(/\baqui\b/gi, "").split(/\s+/);
  if (pediuParaEscrever(`digita ${p.slice(0, 4).join(" ")}`) || pediuParaEscrever(`digita ${p.slice(-4).join(" ")}`)) return null;
  return { texto, literal };
}

/** Limpeza local: sons de hesitação e palavra gaguejada. Não mexe em "tipo" nem "né", que podem ser texto. Pura. */
export function limparHesitacao(texto: string): string {
  const t = texto
    .replace(/(^|[\s,])(?:[ée]{2,}|h[uã]+m+|hm+|ã+h*|ahn+|uhn+)(?=[\s,.!?…]|$)[,…]?/gi, "$1")
    .replace(/(^|\s)([\p{L}]{1,12})(?:,?\s+\2){1,3}(?=[\s,.!?]|$)/giu, (tudo, antes: string, p: string) => (/^(muito|bem|sim|não|nao|já|ja)$/i.test(p) ? tudo : antes + p))
    .replace(/\s+([,.!?])/g, "$1").replace(/,(?:\s*,)+/g, ",").replace(/^[\s,]+/, "").replace(/\s{2,}/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : texto;
}

/** O texto limpo ainda é o que ele falou? Curto ou longo demais é o modelo inventando ou resumindo. Pura. */
export function limpezaConfiavel(falado: string, limpo: string): boolean {
  return limpo.length >= Math.min(12, falado.length * 0.25) && limpo.length >= falado.length * 0.25 && limpo.length <= falado.length * 1.4 + 30;
}

/** Nomes que a transcrição costuma errar no ditado: do gosto dele, das matérias e de programas. */
const DE_PROGRAMA = ["Classroom", "ELYSIUM", "WhatsApp", "Discord", "Spotify", "YouTube", "Chrome", "Word", "Excel", "Google Drive", "ETEC", "Fuvest", "Enem", "Provão Paulista"];
const vocabulario = () => [...DE_PROGRAMA, ...MATERIAS.map((m) => m.nome), ...nomesParaOuvir(24)];

/** O pedido de voz com o ditado já limpo ("Digita Entrego na sexta."). Não é ditado: volta igual. */
export async function melhorarDitado(pedido: string, audio: Uint8Array): Promise<string> {
  const d = ditadoDoPedido(pedido);
  if (!d) return pedido;
  if (d.literal || getConfig().ditadoLimpo === false) return `Digita ${d.texto}`;
  const local = limparHesitacao(d.texto);
  if (d.texto.split(/\s+/).length < 5) return `Digita ${local}`;
  const t0 = Date.now();
  const bruto = await transcreverLimpo(audio, vocabulario());
  const limpo = bruto ? (pedidoDeDitado(bruto) ?? bruto) : "";
  const ok = !!limpo && limpezaConfiavel(d.texto, limpo);
  console.log(`[ditado] ${ok ? "limpo pelo modelo" : bruto ? "limpeza recusada, foi a local" : "sem o modelo, limpeza local"} em ${Date.now() - t0} ms`);
  return `Digita ${ok ? limpo : local}`;
}
