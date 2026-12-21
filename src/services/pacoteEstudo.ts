import bruto from "./conteudoEstudo.json";

/**
 * Conteúdo pronto do Estudo (21/12): apostila, questões e vídeos de cada tema, as obras da Fuvest,
 * as provas e a redação. Escrito em `conteudo/estudo/*.md` e montado por `scripts/montar-estudo.mjs`;
 * o celular leva a mesma cópia. As questões são "no estilo", nunca oficiais.
 */
export interface QuestaoPronta { id: string; e: string; a: string[]; c: number; x: string }
export interface VideoPronto { titulo: string; canal: string; url: string; dur?: string }
export interface ObraPronta { id: string; titulo: string; autor: string; ano: string; t: string; q: QuestaoPronta[] }
export interface FaseDaProva { nome: string; data: string; previsao: boolean; quando: string; oque: string }
export interface PacoteEstudo {
  versao: string;
  temas: Record<string, { t: string; q: QuestaoPronta[]; v: VideoPronto[] }>;
  obras: ObraPronta[];
  conferidoEm: string;
  provas: { id: string; nome: string; fases: FaseDaProva[]; fontes: { nome: string; url: string }[] }[];
}

export const PACOTE = bruto as unknown as PacoteEstudo;
