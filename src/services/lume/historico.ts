import { semAcento } from "../texto";
import { desfazerArquivo, type Mexido } from "./fazerArquivo";
import { contaDe } from "./conta";
import type { JanelaAberta } from "./programas";
import { janelaDa, NAO_MUDA, seguir, SEM_MEMORIA } from "./seguida";
import type { Fim, Janela, Maos } from "./tipos";

/** O texto que o Lume pôs num campo: o que havia antes e o que ficou. */
export interface Escrito { h: number; processo: string; campo: string; antes: string; depois: string }
/** Uma parte do pedido, e como voltar atrás. `fica`: não tem volta. */
export type Volta = { arquivo: Mexido } | { janela: { verbo: string; nome: string } } | { texto: Escrito } | { fica: string };
export interface Registro { id: string; em: number; pedido: string; fim: Fim["fim"]; texto: string; voltas: Volta[]; /** JPG em base64. */ foto?: string; desfeito?: boolean }

export const QUANTAS_TAREFAS = 20;
const VALE = 80; // o tanto de um campo que as mãos leem: acima disso não dá para conferir

/** Como desfazer esta parte, ou null quando ela não mudou nada. Pura. */
export function voltaDa(parte: string, r: Fim, fez: { arquivo?: Mexido | null; texto?: Escrito | null }): Volta | null {
  if (fez.arquivo) return { arquivo: fez.arquivo };
  if (fez.texto && fez.texto.antes !== fez.texto.depois && Math.max(fez.texto.antes.length, fez.texto.depois.length) < VALE) return { texto: fez.texto };
  if (r.fim !== "feito" || contaDe(parte) || NAO_MUDA.test(semAcento(parte)) || /^(?:nao |certo, )|\bja (?:existia|esta)\b/.test(semAcento(r.texto))) return null;
  const janela = janelaDa(parte); return janela ? { janela } : { fica: parte };
}
export const podeDesfazer = (r: Registro): boolean => !r.desfeito && r.voltas.some((v) => !("fica" in v));

/** Guarda a tarefa, a mais nova primeiro. Programa bloqueado não entra, e pedido com senha entra sem o texto. Pura. */
export function guardarTarefa(l: Registro[], r: Registro, bloqueados: readonly string[]): Registro[] {
  const dito = ` ${semAcento(`${r.pedido} ${r.texto}`).replace(/[^a-z0-9]+/g, " ")} `;
  if (bloqueados.some((b) => { const x = semAcento(b).replace(/[^a-z0-9]+/g, " ").trim(); return x && dito.includes(` ${x} `); })) return l;
  const novo = /\bsenhas?\b/.test(dito) ? { ...r, pedido: "Pedido com senha", texto: "Não guardei o que foi dito.", foto: undefined, voltas: [] } : r;
  return [novo, ...l].slice(0, QUANTAS_TAREFAS);
}

/** Tira só o que o Lume escreveu, com Ctrl+Z, conferindo a cada um. Devolve por que não deu, ou "". */
async function tirarTexto(t: Escrito, maos: Maos, ignorar: number): Promise<string> {
  const { janelas } = await maos.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar });
  if (!janelas.some((j) => j.h === t.h && j.processo === t.processo && !j.bloqueada)) return "a janela em que escrevi já foi fechada";
  await maos.pedir("trazer", { h: t.h });
  const ler = async () => { const l = (await maos.pedir<Janela>("janela", { ignorar })).elementos.filter((e) => ["Edit", "Document"].includes(e.tipo) && e.nome === t.campo); return l.length === 1 ? l[0] : null; };
  const e = await ler(); let agora = e?.valor ?? "";
  if (!e || agora !== t.depois) return "o texto mudou depois que eu escrevi";
  if (!e.foco) await maos.pedir("clicar", { x: e.x, y: e.y, ms: 300 });
  for (let k = 0; k < VALE * 2; k++) {
    await maos.pedir("tecla", { combo: "ctrl+z" });
    const v = (await ler())?.valor ?? "";
    if (v === t.antes) return "";
    // Passou do ponto: devolve o que era dele.
    if (v.length < t.antes.length) { await maos.pedir("tecla", { combo: "ctrl+y" }); break; }
    if (v === agora) break;
    agora = v;
  }
  return "só deu para tirar uma parte do texto";
}

/** Desfaz o que tem volta, do fim para o começo, e conta o que ficou. As janelas voltam pelo pedido de sempre. */
export async function desfazerTarefa(r: Registro, o: { maos: Maos; ignorar: number; lixeira(caminho: string): Promise<unknown>; janelas(pedido: string): Promise<Fim> }): Promise<Fim> {
  const foi: string[] = [], ficou: string[] = [], janelas: { verbo: string; nome: string }[] = [];
  for (const v of [...r.voltas].reverse()) {
    if ("fica" in v) ficou.push(`"${v.fica}" não tem volta`);
    else if ("janela" in v) janelas.unshift(v.janela);
    else if ("arquivo" in v) { const x = await desfazerArquivo(v.arquivo, o.lixeira); (x.ok ? foi : ficou).push(x.texto); }
    else { const falta = await tirarTexto(v.texto, o.maos, o.ignorar); if (falta) ficou.push(falta); else foi.push("tirei o que escrevi"); }
  }
  const p = janelas.length ? seguir("desfaz", { ...SEM_MEMORIA, acao: janelas, partes: ["x"] }) : null;
  if (p && "pedido" in p) { const x = await o.janelas(p.pedido); if (x.fim === "parado") return x; (x.fim === "feito" ? foi : ficou).push(x.texto.replace(/[.\s]+$/, "")); }
  const frase = (l: string[]) => l.map((t) => `${t[0].toUpperCase()}${t.slice(1)}.`).join(" ");
  return { fim: foi.length ? "feito" : "erro", texto: `${foi.length ? `Desfiz. ${frase(foi)}` : "Não consegui desfazer."}${ficou.length ? ` ${frase(ficou)}` : ""}` };
}
