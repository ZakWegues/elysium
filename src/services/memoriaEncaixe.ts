import { semAcento } from "./texto";
import type { MemoryFact } from "./memoryStore";

/**
 * Onde um fato novo entra na memória, sem modelo: repetido não entra de novo, o mais completo fica no
 * lugar do mais curto, e o que se contradiz ("mora em X" e depois "mora em Y") fica com o mais novo.
 * Na dúvida, os dois ficam: apagar o que não devia é pior que repetir. Tudo puro.
 */
const VAZIAS = new Set("o a os as um uma de do da dos das em no na nos nas para pro pra que e eu meu minha meus minhas usuario dono ele ela dele seu sua se me com por ao tem tenho ter".split(" "));
/** "eu gosto", "o usuário gosta": a mesma palavra dita pelos dois lados. */
const IGUAIS: Record<string, string> = {
  gosto: "gosta", adoro: "gosta", adora: "gosta", amo: "gosta", ama: "gosta", curto: "gosta", curte: "gosta",
  moro: "mora", trabalho: "trabalha", estudo: "estuda", torco: "torce", prefiro: "prefere", jogo: "joga", uso: "usa",
  chamo: "chama", chamado: "chama", chamada: "chama", sou: "e", eh: "e",
};
/** Palavra que muda o sentido ou de quem se fala: com ela, um fato não é "o mesmo com mais detalhe". */
const MUDA = /^(nao|nunca|nem|sem|menos|exceto|odeia|odeio|irmao|irma|mae|pai|amig[oa]|namorad[oa]|espos[oa]|marido|mulher|filh[oa]|prim[oa]|ti[oa]|avo|chefe|antes|era|morava)$/;

/** As palavras que contam, na ordem e no mesmo jeito de falar. */
export function miolo(texto: string): string[] {
  return semAcento(texto).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((p) => p && !VAZIAS.has(p)).map((p) => IGUAIS[p] ?? p);
}

/** `curto` está inteiro em `longo`, na mesma ordem e começando igual, sem nada no meio que mude o sentido. */
function cabeEm(curto: string[], longo: string[]): boolean {
  if (!curto.length || curto[0] !== longo[0]) return false;
  let i = 0;
  for (const p of longo) { if (p === curto[i]) i++; else if (MUDA.test(p)) return false; }
  return i === curto.length;
}

/** O que só pode ter UM valor por vez, e qual é: "mora em Recife" → onde mora: recife. `null` = pode ter vários. */
export function assuntoUnico(texto: string): { assunto: string; valor: string } | null {
  const cru = texto.trim().replace(/[.!]+$/, "").replace(/^(?:(?:o|a)\s+)?(?:usu[áa]rio|dono|eu|ele)\s+/i, "");
  const t = semAcento(cru);
  let m = /^(?:agora\s+)?(mor[ao]|trabalh[ao]|estud[ao]|(?:se |me )?mud(?:ou|ei)(?: se| me)?(?=\s+para))\s+(?:em|no|na|para(?:\s+[oa])?)\s+(.+)$/.exec(t);
  // Lugar tem nome próprio: "trabalha no sábado" e "mora em apartamento" não brigam com a cidade nem com a empresa.
  if (m && /^[A-ZÀ-Ý]/.test(cru.slice(cru.length - m[2].length))) return { assunto: /^mor|mud/.test(m[1]) ? "mora" : m[1].slice(0, 5), valor: m[2] };
  if ((m = /^(?:(?:meu |o )?nome(?: dele)? e|se chama|me chamo)\s+(.+)$/.exec(t))) return { assunto: "nome", valor: m[1] };
  if ((m = /^(?:tem|tenho|fez|fiz)\s+(\d{1,3})\s+anos$/.exec(t))) return { assunto: "idade", valor: m[1] };
  if ((m = /^(?:pesa|peso|mede|meco)\s+(\d.*)$/.exec(t))) return { assunto: t.slice(0, 2), valor: m[1] };
  if ((m = /^(?:(?:o|a|meu|minha|seu|sua)\s+)?([a-z]+(?: de [a-z]+)?)\s+(?:favorit|preferid)[oa](?: dele)?\s+(?:e|agora e)\s+(.+)$/.exec(t))) return { assunto: `favorito ${m[1]}`, valor: m[2] };
  if ((m = /^(?:torce|torco)\s+(?:para|pelo|pela|pro)\s+(?:o |a )?(.+)$/.exec(t))) return { assunto: "time", valor: m[1] };
  if ((m = /^(nao\s+)?(gosta|gosto|adora|adoro|ama|amo|curte|curto|odeia|odeio|detesta|detesto)\s+(?:mais\s+)?(?:muito\s+)?(?:de\s+|do\s+|da\s+)?(.+)$/.exec(t))) return { assunto: `gosto ${miolo(m[3]).join(" ")}`, valor: !!m[1] !== /^(odei|detest)/.test(m[2]) ? "nao" : "sim" };
  return null;
}

export type Encaixe = { tipo: "novo" } | { tipo: "repetido"; fato: MemoryFact } | { tipo: "troca"; fato: MemoryFact };

/** Compara o texto com o que já se sabe. "troca" = o novo fica no lugar do `fato` (mais completo, ou mais recente). */
export function encaixar(fatos: MemoryFact[], texto: string): Encaixe {
  const novo = miolo(texto), assunto = assuntoUnico(texto);
  for (const f of fatos) {
    const velho = miolo(f.text), deAntes = assunto && assuntoUnico(f.text);
    if (velho.join(" ") === novo.join(" ") && semAcento(f.text) === semAcento(texto)) return { tipo: "repetido", fato: f };
    if (deAntes && deAntes.assunto === assunto.assunto && deAntes.valor !== assunto.valor) return { tipo: "troca", fato: f };
    if (novo.length && cabeEm(novo, velho)) return { tipo: "repetido", fato: f };
    if (cabeEm(velho, novo)) return { tipo: "troca", fato: f };
  }
  return { tipo: "novo" };
}

/** A lista inteira passada a limpo, do mais antigo ao mais novo. O que não mudou sai igual. */
export function passarALimpo(fatos: MemoryFact[]): MemoryFact[] {
  let limpos: MemoryFact[] = [];
  for (const f of [...fatos].sort((a, b) => a.createdAt - b.createdAt)) {
    const e = encaixar(limpos, f.text);
    if (e.tipo === "repetido") continue;
    if (e.tipo === "troca") limpos = limpos.map((x) => (x.id === e.fato.id ? { ...f, id: x.id } : x));
    else limpos.push(f);
  }
  return limpos;
}
