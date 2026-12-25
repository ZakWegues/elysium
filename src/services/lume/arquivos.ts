import { semAcento } from "../texto";

/** Criar, renomear, mover e extrair .zip (25/12): o Windows faz na hora. Apagar nunca passa por aqui. */
export type PedidoDeArquivo =
  | { op: "criar"; tipo: "pasta" | "arquivo"; nome: string; /** "documents", "downloads"… ou o nome de uma pasta dele. */ onde: string }
  | { op: "renomear"; tipo: "pasta" | "arquivo"; de: string; para: string; onde: string }
  | { op: "mover"; tipo: "pasta" | "arquivo"; de: string; para: string; onde: string }
  | { op: "extrair"; de: string; onde: string };

const LUGARES: [RegExp, string][] = [[/^(?:area de trabalho|desktop|arquivos|meus arquivos|explorador(?: de arquivos)?)$/, "desktop"], [/^(?:meus )?documentos$/, "documents"], [/^downloads?$/, "downloads"], [/^(?:minhas )?(?:imagens|fotos)$/, "pictures"], [/^(?:meus )?videos$/, "videos"], [/^(?:minhas )?musicas$/, "music"]];
const LUGAR = "(?:pasta (?:d[eoa]s? )?[^ ]+(?: [^ ]+){0,3}|(?:minha |minhas |meus )?(?:area de trabalho|desktop|arquivos|explorador(?: de arquivos)?|documentos|downloads?|imagens|fotos|videos|musicas))";
const EM = `(?: (?:n[oa]s?|em|d[oa]s?|dentro d[aoe]s?|que (?:ta|esta|tem) (?:n[oa]s?|em)) (${LUGAR}))?`;
const lugar = (dito: string | undefined, inteiro: string): string => { if (!dito) return ""; const nome = semAcento(dito).replace(/^pasta (?:d[eoa]s? )?/, ""); return LUGARES.find(([r]) => r.test(nome))?.[1] ?? inteiro.slice(-nome.length); };
/** Um nome que ele disse, e não o resto de uma frase. */
const ehNome = (t: string): boolean => !!t && t.split(" ").length < 8 && !/^(?:pra|para|com|de|em|n[oa]s?|que|tudo|todos|todas|nov[oa]|iss[oa]|el[ea]s?)\b/.test(t) && !/ (?:n[oa]s?|e|que|para|pra) /.test(t) && !/[:,;]/.test(t);

/** "Cria uma pasta chamada X nos documentos", "extrai o trabalho.zip", ou null quando não é claro. Pura. */
export function pedidoDeArquivo(pedido: string): PedidoDeArquivo | null {
  const p = pedido.normalize("NFC").trim().replace(/[.!?]+$/, ""), n = semAcento(p); if (n.length !== p.length || n.length > 160) return null;
  const ler = (r: string) => new RegExp(r, "d").exec(n), parte = (m: RegExpExecArray, i: number): string => { const x = m.indices![i]; return x ? p.slice(x[0], x[1]).trim() : ""; };
  const tipo = (t: string | undefined, nome: string) => (t ?? (/\.\w{1,5}$/.test(nome) ? "arquivo" : "pasta")) as "pasta" | "arquivo";
  let m = ler(`^(?:cri|faz|ger)\\w* (?:uma? )?(?:nov[oa] )?(pasta|arquivo)(?: nov[oa])?(?: de texto)?(?: chamad[oa]| com (?:o )?nome(?: de)?| de nome)? (.+?)${EM}$`);
  if (m && ehNome(m[2])) { const onde = lugar(m[3], parte(m, 3)); return { op: "criar", tipo: m[1] as "pasta", nome: parte(m, 2), onde: onde || "desktop" }; }
  m = ler(`^(?:renome\\w*|(?:mud|troc)\\w* o nome d[aoe]) ?(?:[ao] )?(?:(pasta|arquivo) )?(?:chamad[oa] )?(.+?)${EM} (?:pra|para|por) (.+)$`);
  if (m && (m[1] || /\.\w{1,5}$/.test(m[2])) && ehNome(m[2]) && ehNome(m[4])) return { op: "renomear", tipo: tipo(m[1], m[2]), de: parte(m, 2), para: parte(m, 4), onde: lugar(m[3], parte(m, 3)) };
  m = ler(`^(?:mov|pass|coloc|bot|jog|lev)\\w* (?:[ao] )?(?:(pasta|arquivo) )?(?:chamad[oa] )?(.+?)${EM} (?:pr[ao]s?|para(?: [ao]s?)?|dentro d[ao]s?|n[ao]s?) (${LUGAR})$`);
  if (m && (m[1] || /\.\w{1,5}$/.test(m[2])) && ehNome(m[2])) return { op: "mover", tipo: tipo(m[1], m[2]), de: parte(m, 2), para: lugar(m[4], parte(m, 4)), onde: lugar(m[3], parte(m, 3)) };
  m = ler(`^(?:extra[ie]\\w*|descompa[c]?t\\w*|dezip\\w*|abr\\w* e extra\\w*) (?:[oa] |esse |meu )?(?:arquivo )?(?:zip )?(?:chamado )?(.+?)${EM}$`);
  if (m && (/\.zip\b/.test(m[1]) || /^(?:descomp|dezip)/.test(n) || / zip /.test(n)) && ehNome(m[1])) return { op: "extrair", de: `${parte(m, 1).replace(/\.zip$/i, "")}.zip`, onde: lugar(m[2], parte(m, 2)) };
  return null;
}
