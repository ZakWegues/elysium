import { semAcento } from "../texto";
import { pedidoDeArquivo } from "./arquivos";
import { contaDe } from "./conta";
import { nomeConhecido } from "./partes";
import { pesquisaDireta } from "./rapido";

/** O que ficou dos últimos pedidos deste aparelho. */
export interface Memoria {
  /** Do que se falava, do mais antigo para o mais novo: "paint", "pasta documentos", "youtube". */
  assuntos: { nome: string; em: number }[];
  /** As janelas que o último pedido mexeu, para "desfaz" e "abre de novo". Null: foi outra coisa. */
  acao: { verbo: string; nome: string }[] | null;
  /** O último pedido, parte por parte. */
  partes: string[];
}
export const SEM_MEMORIA: Memoria = { assuntos: [], acao: null, partes: [] };
/** `pedido`: agora por inteiro. `duvida`: falta saber de quem se fala. `falta`: não dá, e por quê. */
export type Seguida = { pedido: string } | { duvida: string; verbo: string; opcoes: string[] } | { falta: string };

const FRESCO = 300_000;
const JANELA = /^(abr|fech|minimiz|maximiz|restaur)\S* (?:(?:o|a|os|as|meu|minha) )?(?:(?:programa|aplicativo|app|site) (?:d[oa] )?)?(.+?)(?: n[oa] (?:lado )?(?:esquerd|direit)[oa])?$/i;
const NAO_E_NOME = /^(?:tudo|todos|todas|uma?|nova|abas?|guias?|janelas?|primeir\w+|segund\w+|terceir\w+|ultim\w+|outr\w+|iss[oa]|ess[ea]s?|est[ea]s?|el[ea]s?|de novo)\b/;
const VERBO: Record<string, string> = { abr: "abre", fech: "fecha", minimiz: "minimiza", maximiz: "maximiza", restaur: "restaura" };
const VOLTA: Record<string, string> = { abr: "fecha", fech: "abre", minimiz: "abre", maximiz: "restaura", restaur: "maximiza" };
const QUANTOS: Record<string, number> = { dois: 2, duas: 2, tres: 3, quatro: 4 };
const ESCREVE = /^(?:me )?(?:escrev|digit|anot|col[ae]|apag|desenh|pint|traduz|corrig)/;
export const NAO_MUDA = /^(?:esper|aguard|quanto|me (?:fal|diz)|o que|le a pagina)/;
const comArtigo = (verbo: string, nome: string): string => `${verbo} ${/^(?:pasta|planilha)\b/i.test(nome) ? "a" : "o"} ${nome}`;
const junta = (l: string[]): string => l.join(" e ");

/** A janela em que esta parte mexeu ("fecha o Paint"), ou null. */
export function janelaDa(parte: string): { verbo: string; nome: string } | null {
  const m = JANELA.exec(parte.replace(/[.!?]+$/, "")), nome = m?.[2].trim() ?? "";
  return m && !NAO_E_NOME.test(semAcento(nome)) && nome.split(" ").length < 6 ? { verbo: semAcento(m[1]), nome } : null;
}
function assuntoDa(parte: string, antes: string, programas: readonly string[]): string {
  const j = janelaDa(parte); if (j) return j.nome;
  const arq = pedidoDeArquivo(parte); if (arq) return arq.op === "extrair" ? `pasta ${arq.de.replace(/\.zip$/i, "")}` : `${arq.tipo} ${arq.op === "criar" ? arq.nome : arq.op === "renomear" ? arq.para : arq.de}`;
  const busca = pesquisaDireta(parte, antes); if (busca) { const casa = new URL(busca.url).hostname.replace(/^(?:www|br|pt|lista|store)\./, "").split(".")[0]; return casa; }
  const ido = /^(?:entr|vai|volt|troc|bot|coloc|deix|poe|traz)\S* (?:(?:n|pr|para )?[oa] )?(.+?)(?: (?:n[oa]|pr[oa]) (?:lado )?(?:esquerd|direit)[oa]| pra frente)?$/i.exec(parte);
  return ido && nomeConhecido(semAcento(ido[1]), programas) ? ido[1] : "";
}

/** Guarda o que este pedido fez. Uma conta ou uma espera no meio não apaga o que veio antes. Pura. */
export function guardar(m: Memoria, partes: string[], agora: number, programas: readonly string[] = []): Memoria {
  const nomes = [...new Set(partes.map((p, i) => assuntoDa(p, partes[i - 1] ?? "", programas)).filter(Boolean))], igual = (a: string, b: string) => semAcento(a) === semAcento(b);
  const vivos = m.assuntos.filter((a) => agora - a.em < FRESCO), fim = vivos.slice(-nomes.length);
  // Falou dos mesmos dois: ficam na ordem em que estavam.
  const mesmos = nomes.length > 1 && fim.length === nomes.length && fim.every((a) => nomes.some((n) => igual(n, a.nome)));
  const assuntos = [...vivos.filter((a) => !nomes.some((n) => igual(n, a.nome))), ...(mesmos ? fim.map((a) => a.nome) : nomes).map((nome) => ({ nome, em: agora }))].slice(-12);
  const mexeu = partes.filter((p) => !contaDe(p) && !NAO_MUDA.test(semAcento(p)));
  if (!mexeu.length) return { ...m, assuntos };
  const acao = mexeu.map(janelaDa);
  return { assuntos, acao: acao.every(Boolean) ? (acao as { verbo: string; nome: string }[]) : null, partes };
}

/**
 * "Agora fecha ele", "minimiza os dois", "e o Spotify também", "abre de novo", "desfaz", "naquela pasta cria
 * outra": o pedido inteiro, a partir do que ele pediu há pouco. Null: não depende do que veio antes. Pura.
 */
export function seguir(pedido: string, m: Memoria, programas: readonly string[] = [], agora = Date.now()): Seguida | null {
  const cru = semAcento(pedido).trim().replace(/[.!?]+$/, ""), t = cru.replace(/^(?:(?:lume|agora|ai|entao|ok|beleza|depois|pode|mano)[, ]+)+/, "").replace(/(?:,? (?:agora|ai|por favor))+$/, "").trim();
  if (!t || t.length > 80) return null;
  const nomes = m.assuntos.filter((a) => agora - a.em < FRESCO).map((a) => a.nome), ultima = m.partes.at(-1) ?? "", fim = semAcento(ultima);
  const conhece = (x: string) => nomeConhecido(x, programas), dito = (x: string) => (cru.length === pedido.trim().replace(/[.!?]+$/, "").length ? pedido.trim().slice(cru.lastIndexOf(x), cru.lastIndexOf(x) + x.length) : x);
  const qual = (verbo: string): Seguida => ({ duvida: `${verbo[0].toUpperCase()}${verbo.slice(1).replace(/a$/, "ar").replace(/e$/, "ir")} qual?`, verbo, opcoes: [...nomes].reverse().slice(0, 4) });

  // Ele, ela, os dois: do que falavam, e não o que estiver na frente.
  const p = /^(abr|fech|minimiz|maximiz|restaur)\w* (?:(el[ea])|(el[ea]s|tudo isso|(?:os|as) (dois|duas|tres|quatro)|amb[oa]s))(?: (?:de novo|tambem|outra vez))?$/.exec(t);
  if (p) {
    const n = p[2] ? 1 : p[4] ? QUANTOS[p[4]] : p[3].startsWith("amb") ? 2 : m.acao?.length && m.acao.length > 1 ? m.acao.length : Math.max(2, nomes.length);
    return n > nomes.length ? qual(VERBO[p[1]]) : { pedido: junta(nomes.slice(-n).map((x) => comArtigo(VERBO[p[1]], x))) };
  }
  const denovo = /^(abr|fech|minimiz|maximiz)\w* (?:de novo|outra vez|novamente|dnv)$/.exec(t);
  if (denovo) { const l = m.acao?.length ? [...new Set(m.acao.map((a) => a.nome))] : nomes.slice(-1); return l.length ? { pedido: junta(l.map((x) => comArtigo(VERBO[denovo[1]], x))) } : qual(VERBO[denovo[1]]); }
  const outro = /^(?:(volt|vai|troc|abr|mostr)|(fech|minimiz|maximiz))\w* (?:(?:pr|para |para)?[oa] )outr[oa]$/.exec(t);
  if (outro) { const verbo = VERBO[outro[2] ?? "abr"]; return nomes.length > 1 ? { pedido: comArtigo(verbo, nomes.at(-2)!) } : qual(verbo); }
  if (/^(?:desfa(?:z|ca)|volta (?:como|ao que|do jeito que) (?:tava|estava|era))(?: isso| tudo| o que (?:voce |vc )?fez)?$/.test(t)) {
    if (m.acao) return { pedido: junta([...m.acao].reverse().map((a) => comArtigo(VOLTA[a.verbo], a.nome))) };
    // Texto e desenho o próprio programa desfaz, com Ctrl+Z.
    if (!ultima || ESCREVE.test(fim)) return null;
    return { falta: `Isso eu não sei desfazer: "${ultima}". Me diga como quer que fique, por exemplo "fecha o ${nomes.at(-1) ?? "Discord"}".` };
  }

  // Pastas: "naquela pasta cria outra chamada X", "renomeia ela pra Y".
  const dir = [...nomes].reverse().find((x) => /^pasta /i.test(x));
  if (dir) {
    const q = /^(?:(?:dentro |ai )?(?:n(?:aquela|essa|ela|a mesma)|d(?:aquela|essa|ela))(?: pasta)?,? )?(?:cri|faz)\w* (?:outra|mais uma|uma)(?: pasta)? (?:chamada |com o nome (?:de )?)?(.+?)(?: (?:n(?:ela|essa|aquela)|dentro d(?:ela|essa|aquela))(?: pasta)?)?$/.exec(t);
    if (q && /^(?:dentro|ai|n|d)|outra|mais uma|n(?:ela|essa|aquela)|d(?:ela|essa|aquela)\b/.test(t) && !/^pasta\b/.test(q[1])) return { pedido: `cria uma pasta chamada ${dito(q[1])}${/\b(?:n|d)(?:aquela|essa|ela|a mesma)\b/.test(t) ? ` na ${dir}` : ""}` };
    const r = /^(renome\w*|mov\w*|muda o nome) (?:d?(?:ela|essa pasta|aquela pasta)) (?:pr[ao]|para(?: [ao])?) (.+)$/.exec(t); if (r) return { pedido: `${r[1] === "muda o nome" ? "renomeia" : r[1]} a ${dir} pra ${dito(r[2])}` };
    if (/^(?:abr|entr)\w* (?:n)?(?:essa|aquela|a mesma) pasta$/.test(t)) return { pedido: `abre a ${dir}` };
  }
  // "Manda isso pro Paint", depois de um print ou de copiar.
  const leva = /^(?:mand|col|bot|coloc|jog|poe|abr)\w* (?:iss[oa]|el[ea]|o print)? ?(?:n[oa]|pr[oa]|para [oa]) (.+)$/.exec(t);
  if (leva && /\bprint\b|^copi/.test(fim) && conhece(leva[1])) return { pedido: `abre o ${dito(leva[1])} e cola` };
  // "Abre o segundo", depois de uma busca.
  const lugar = /^(?:abr|clic|coloc|bot|toc|assist|ve)\w* (?:n?[oa] )?((?:primeir|segund|terceir|quart|quint|ultim)[oa])(?: (?:video|resultado|link|da lista))?$/.exec(t), video = /\byoutube\b|\byt\b|video dos resultados/;
  if (lugar && (/^(?:pesquis|procur|busc)/.test(fim) || /\bd?os resultados$/.test(fim))) return { pedido: `clica no ${lugar[1].replace(/a$/, "o")} ${video.test(semAcento(m.partes.join(" "))) ? "vídeo" : "link"} dos resultados` };
  const aberto = /^(?:abr|entr|vai|volt|acess)\S* (?:(?:n|pr)?[oa] )?(.+)$/i.exec(ultima)?.[1], busca = /^(?:pesquis|procur|busc)\w* (?:por |sobre )?(.+)$/.exec(t);
  if (busca && aberto && !pesquisaDireta(t)?.disse && !/^(?:o que|quant|quem|quando|onde|qual|por ?que)\b/.test(busca[1])) { const b = pesquisaDireta(`pesquisa x no ${aberto}`); if (b?.disse && !/google\./.test(b.url)) return { pedido: `pesquisa ${dito(busca[1])} no ${aberto}` }; }
  // "O mesmo na Shopee", "e na Amazon".
  const la = /^(?:(?:faz|pesquis\w*|procur\w*|busc\w*) )?(?:o mesmo|a mesma coisa|iss[oa]|e|igual)(?: tambem)? n[oa] (.+?)(?: tambem)?$/.exec(t), antiga = la && pesquisaDireta(ultima, m.partes.at(-2) ?? "");
  if (la && antiga && pesquisaDireta(`pesquisa x no ${la[1]}`)?.disse) return { pedido: `pesquisa ${antiga.busca} no ${dito(la[1])}` };
  // "Agora no celular": o mesmo pedido, no outro aparelho.
  const la2 = /^(?:(?:faz|abre|e) )?(?:(?:o mesmo|a mesma coisa|iss[oa]|el[ea]) )?(?:n[oa]) (?:meu )?(celular|telefone|pc|computador)(?: tambem)?$/.exec(t);
  if (la2 && m.partes.length) return { pedido: junta(m.partes.map((x) => `${x} no ${la2[1]}`)) };
  // "Liga a lanterna", "desliga".
  const chave = /^(lig|deslig|ativ|desativ)\w*(?: (?:el[ea]|de novo))?$/.exec(t), era = /^(?:lig|deslig|ativ|desativ|acend)\S* (.+)$/i.exec(ultima);
  if (chave && era) return { pedido: `${t.split(" ")[0]} ${era[1]}` };

  const antes = m.partes.flatMap((x) => janelaDa(x) ?? []), todos = [...new Set(antes.map((a) => a.nome))]; if (!todos.length) return null;
  const mais = /^(?:faz|faca) (?:o mesmo|a mesma coisa|isso|igual)(?: tambem)? (?:com|n)?(?: ?(?:o|a|os|as))? (.+?)(?: tambem)?$/.exec(t) ?? /^(?:e )?(?:o|a) (.+?) tambem$/.exec(t) ?? /^(?:(?:e|agora) )+(?:o|a) (.+)$/.exec(cru);
  const outros = mais?.[1].split(/, (?:e )?(?:o |a )?| e (?:o |a )?/).filter(Boolean) ?? [];
  if (!outros.length || !outros.every(conhece)) return null;
  // Uma coisa só com um programa ("abre o Discord e deixa na esquerda"): tudo de novo, com o outro nome.
  if (todos.length === 1) return { pedido: junta(outros.flatMap((x) => m.partes.map((q) => q.split(todos[0]).join(x)))) };
  return antes.every((a) => a.verbo === antes[0].verbo) ? { pedido: junta(outros.map((x) => comArtigo(VERBO[antes[0].verbo], x))) } : null;
}
/** "Não era isso", "errou", "não era esse, era o do Chrome": o que ele explicou depois, "" se só reclamou, null se não é isso. Pura. */
export function naoEraIsso(t: string): string | null {
  const m = /^(?:(?:lume|ely|mano|cara|po|ah|ih|opa),? )*(?:n[aã]o,? )?(?:n[aã]o (?:era|é|foi) (?:iss[oa]|ess[ea]|a[ií]|assim)(?: (?:que eu (?:pedi|queria|disse)|n[aã]o|a[ií]))?|(?:voc[eê] |vc |tu )?(?:errou|fez errado|clicou errado|abriu errado)|(?:t[aá]|est[aá]) errado|lugar errado|bot[aã]o errado)(?:[\s,.;:!]+(.*))?$/i.exec(t.trim());
  return m ? (m[1] ?? "").replace(/^(?:n[aã]o,? )?(?:(?:eu )?(?:quero|queria|pedi|disse)(?: (?:pra|para))?(?: voc[eê]| vc)? |(?:é|era) (?:pra|para) |(?:é|era) |mas )/i, "").replace(/[.!\s]+$/, "").trim() : null;
}
/** A correção já é um pedido que se entende sozinho: "abre o histórico". Pura. */
export const pedidoInteiro = (t: string): boolean => /^(?:abr[aei]|abrir|entr[aeo]|entrar|vai|ir|clic|apert|fech|pesquis|procur|escrev|digit|toc[aou]|bot[ae]|coloc|mand|cri[ae]|apag|mostr|volt|lig|deslig|aument|diminu|troc|mud)\w*\s+\S/i.test(t.trim());
