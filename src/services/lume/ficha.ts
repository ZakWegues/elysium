import type { Elemento } from "./tipos";
import { semAcento } from "./regras";

/**
 * A ficha "Meus dados" no Lume (24/12): o cérebro só vê os apelidos ({{endereco}}); o valor entra
 * na hora de escrever, aqui no PC, e o que já está num campo é coberto antes da foto sair.
 */

/** Troca os apelidos pelos valores. `falta` = um apelido que não está na ficha. Pura. */
export function porDados(texto: string, ficha: Record<string, string>): { texto: string; falta?: string } {
  let falta: string | undefined;
  const pronto = texto.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_t, nome: string) => {
    const chave = Object.keys(ficha).find((k) => semAcento(k) === semAcento(nome));
    if (chave && ficha[chave]) return ficha[chave];
    falta ??= nome;
    return "";
  });
  return { texto: pronto, falta };
}

const TAMBEM: Record<string, RegExp> = { email: /\be-? ?mail\b|correio eletronico/, telefone: /\b(telefone|celular|whatsapp)\b/, nascimento: /\bnascimento\b|\baniversario\b|nasceu/, endereco: /\b(endereco|rua)\b/ };
/** Os dados da ficha que a pergunta pede: ele já deu, então não se pergunta. Pura. */
export function pedidosDaFicha(pergunta: string, ficha: Record<string, string>): string[] {
  const t = semAcento(pergunta);
  return Object.keys(ficha).filter((k) => ficha[k] && (TAMBEM[k]?.test(t) || new RegExp(`\\b${k.replace(/_/g, " ").replace(/[^\p{L}\p{N} ]/gu, ".")}\\b`).test(t)));
}

/** O mesmo para texto solto: o que apareceu na tela ou foi respondido vai para a IA com o apelido no lugar do dado. Pura. */
export const esconderNoTexto = (texto: string, ficha: Record<string, string>): string =>
  Object.entries(ficha).filter(([, v]) => v?.trim().length >= 4).sort((a, b) => b[1].length - a[1].length)
    .reduce((t, [k, v]) => t.replace(new RegExp(v.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), () => `{{${k}}}`), texto);

const plano = (t: string) => semAcento(t).replace(/[^\p{L}\p{N}]/gu, "");
/**
 * Tira dos campos os valores da ficha (viram o apelido) e devolve os lugares a cobrir na foto.
 * Compara sem espaço e pontuação: o site pode mostrar o telefone com traço e parênteses.
 */
export function esconderDados(elementos: Elemento[], ficha: Record<string, string>): number[][] {
  const dados = Object.entries(ficha).map(([k, v]) => [k, plano(v)] as const).filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length);
  const cobrir: number[][] = [];
  if (!dados.length) return cobrir;
  for (const e of elementos) {
    if (!e.valor) continue;
    const v = plano(e.valor);
    // O campo pode vir cortado em 80 letras: um valor comprido vale pelo começo.
    const achou = dados.find(([, x]) => v.includes(x) || (x.length > 70 && v.length > 60 && x.startsWith(v)));
    if (achou) { e.valor = `{{${achou[0]}}}`; cobrir.push([e.l, e.t, e.w, e.h]); }
  }
  return cobrir;
}
