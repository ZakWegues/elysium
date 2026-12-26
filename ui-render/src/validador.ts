// Validação local do programa (no lugar da correção da Thesys Cloud). Vai para o processo principal
// do PC como dist/validador.cjs: só o parser do lang-core e o schema da biblioteca, sem React.
import { createParser } from "@openuidev/lang-core";
import schema from "../dist/schema.json";

const parser = createParser(schema as Parameters<typeof createParser>[0]);
export const MAX_PROGRAMA = 200_000;

/**
 * O que o modelo devolveu → só o programa: tira cercas de Markdown e qualquer conversa antes do
 * primeiro `root =`. Puro.
 */
export function limparResposta(bruto: string): string {
  let t = String(bruto ?? "").replace(/\r\n/g, "\n").trim();
  const cerca = /```[a-zA-Z-]*\n([\s\S]*?)```/.exec(t);
  if (cerca) t = cerca[1].trim();
  const i = t.search(/^root\s*=/m);
  if (i > 0) t = t.slice(i);
  return t.trim();
}

export type Validacao = { ok: boolean; programa: string; erros: string[]; declaracoes: number };

/**
 * Parse + checagem de esquema. `erros` vem em texto curto, pronto para devolver ao modelo na
 * segunda tentativa. Puro.
 */
export function validarPrograma(bruto: string): Validacao {
  const programa = limparResposta(bruto);
  if (!programa) return { ok: false, programa, erros: ["resposta vazia: escreva o programa começando por root = ..."], declaracoes: 0 };
  if (programa.length > MAX_PROGRAMA) return { ok: false, programa: "", erros: ["programa grande demais"], declaracoes: 0 };
  if (!/^root\s*=/m.test(programa)) return { ok: false, programa, erros: ["falta a linha root = ..."], declaracoes: 0 };
  const r = parser.parse(programa);
  const erros: string[] = [];
  if (!r.root) erros.push("root não montou nenhum componente");
  if (r.meta.incomplete) erros.push("o programa terminou no meio (parênteses ou aspas abertos)");
  for (const e of r.meta.errors) erros.push(e.message);
  if (r.meta.unresolved.length) erros.push(`nomes usados e não definidos: ${r.meta.unresolved.join(", ")}`);
  // 24/10: mapas desligados nas telas novas.
  if (/\b(Map|MapMarker)\s*\(/.test(programa)) erros.push("there are no maps: put places in a List of ListItem (time, place, one line) with a SearchImage photo per place");
  return { ok: erros.length === 0, programa, erros: erros.slice(0, 12).map((e) => e.slice(0, 400)), declaracoes: r.meta.statementCount };
}

/**
 * Um bloco com defeito não derruba a tela (21/12): tira só as declarações que não passam (e as menções
 * a elas nas listas) e confere de novo. `null` = sobrou pouco (menos de 3 blocos ou menos de 70%). Puro.
 */
export function aproveitarPrograma(bruto: string): string | null {
  let programa = limparResposta(bruto);
  const inicio = validarPrograma(programa).declaracoes;
  for (let volta = 0; volta < 6; volta++) {
    const v = validarPrograma(programa);
    if (v.ok) return v.declaracoes >= 3 && v.declaracoes >= inicio * 0.7 ? v.programa : null;
    if (!v.programa || /\b(Map|MapMarker)\s*\(/.test(programa)) return null;
    const r = parser.parse(programa);
    const ruins = new Set<string>(r.meta.unresolved);
    for (const e of r.meta.errors) if (e.statementId) ruins.add(e.statementId);
    // Terminou no meio: a última declaração é a que ficou cortada.
    if (r.meta.incomplete) { const nomes = [...programa.matchAll(/^(\$?[A-Za-z_]\w*)\s*=/gm)]; if (nomes.length) ruins.add(nomes[nomes.length - 1][1]); }
    if (!ruins.size || ruins.has("root")) return null;
    programa = semDeclaracoes(programa, ruins);
  }
  return null;
}

/** Tira as declarações `nome = …` (até a próxima) e o nome de dentro das listas, sem mexer em texto entre aspas. */
function semDeclaracoes(programa: string, nomes: Set<string>): string {
  const blocos = programa.split(/\n(?=\$?[A-Za-z_]\w*\s*=[^=])/).filter((b) => !nomes.has(/^(\$?[A-Za-z_]\w*)/.exec(b)?.[1] ?? ""));
  return blocos.map((b) => b.split(/("(?:[^"\\]|\\.)*")/).map((parte, i) => {
    if (i % 2) return parte;
    for (const n of nomes) {
      const id = n.replace(/\$/g, "\\$&");
      parte = parte.replace(new RegExp(`([\\[,])\\s*${id}\\s*(?=[,\\]])`, "g"), "$1").replace(/\[\s*,/g, "[").replace(/,(\s*,)+/g, ",").replace(/,\s*\]/g, "]");
    }
    return parte;
  }).join("")).join("\n");
}
