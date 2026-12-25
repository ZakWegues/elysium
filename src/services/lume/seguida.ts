import { semAcento } from "../texto";
import { dividir, nomeConhecido } from "./partes";

const SIMPLES = /^(abr|fech|minimiz|maximiz)(\S*) (?:(?:o|a|os|as|meu|minha) )?(\S+(?: \S+){0,3})$/i;
const QUANTOS: Record<string, number> = { dois: 2, duas: 2, tres: 3, quatro: 4 };
const VOLTA: Record<string, string> = { abr: "fecha", fech: "abre", minimiz: "abre", maximiz: "minimiza" };
const LIGA = " e ";

/**
 * "Agora fecha ele", "e o Spotify também", "faz o mesmo com o Steam", "desfaz": o pedido inteiro, a partir
 * do que ele acabou de pedir. Null: não depende do anterior, ou não dá para ter certeza. Pura.
 */
export function seguirDoAnterior(pedido: string, anterior: string, programas: readonly string[] = []): string | null {
  const t = semAcento(pedido).trim().replace(/[.!?]+$/, "").replace(/^(?:(?:lume|agora|ai|entao|ok|beleza|depois|pode|mano)[, ]+)+/, "").replace(/(?:,? (?:agora|ai|por favor))+$/, "").trim();
  if (!t || t.length > 80) return null;
  const { partes, restricao } = dividir(anterior, programas); if (restricao) return null;
  const antes = partes.flatMap((p) => { const m = SIMPLES.exec(p); return m ? [{ verbo: semAcento(m[1]), nome: m[3] }] : []; });
  const nomes = [...new Set(antes.map((a) => a.nome))]; if (!nomes.length) return null;
  const junta = (l: string[]) => l.join(LIGA);

  // Ele, ela, os dois: os programas de que falavam, e não o que estiver na frente.
  const p = /^(abr|fech|minimiz|maximiz)\w* (?:(el[ea])|(el[ea]s|tudo isso|(?:os|as) (dois|duas|tres|quatro)))(?: (?:de novo|tambem))?$/.exec(t);
  if (p) {
    const n = p[2] ? 1 : p[4] ? QUANTOS[p[4]] : nomes.length; if (n > nomes.length) return null;
    const verbo = { abr: "abre", fech: "fecha", minimiz: "minimiza", maximiz: "maximiza" }[p[1]]!;
    return junta(nomes.slice(-n).map((x) => `${verbo} o ${x}`));
  }
  if (/^(?:desfa(?:z|ca)|volta (?:como|ao que|do jeito que) (?:tava|estava|era))(?: isso| tudo)?$/.test(t)) return antes.length === partes.length ? junta([...antes].reverse().map((a) => `${VOLTA[a.verbo]} o ${a.nome}`)) : null;

  const m = /^(?:faz|faca) (?:o mesmo|a mesma coisa|isso|igual)(?: tambem)? (?:com|n)?(?: ?(?:o|a|os|as))? (.+?)(?: tambem)?$/.exec(t) ?? /^(?:e )?(?:o|a) (.+?) tambem$/.exec(t) ?? /^e (?:o|a) (.+)$/.exec(t);
  const outros = m?.[1].split(/, (?:e )?(?:o |a )?| e (?:o |a )?/).filter(Boolean) ?? [];
  if (!outros.length || !outros.every((x) => nomeConhecido(x, programas))) return null;
  // Uma coisa só com um programa ("abre o Discord e deixa na esquerda"): tudo de novo, com o outro nome.
  if (nomes.length === 1) return junta(outros.flatMap((x) => partes.map((q) => q.split(nomes[0]).join(x))));
  return antes.every((a) => a.verbo === antes[0].verbo) ? junta(outros.map((x) => `${partes[0].split(" ")[0]} o ${x}`)) : null;
}
