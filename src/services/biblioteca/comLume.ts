import Store from "electron-store";
import { lume } from "../lume/ponte";
import { NOME_DO_JOGO, type NomeDoJogo } from "../lume/jogos/pedido";
import type { Fim } from "../lume/tipos";

/**
 * "Jogar com o Lume" (25/12): a aba Jogos só escreve o pedido; quem joga é o Lume, do mesmo jeito de
 * quando ele pede por voz. Aqui fica o placar das partidas começadas pela aba.
 */

export type JogoDoLume = Exclude<NomeDoJogo, "velha"> | "paciencia";
export const JOGOS_DO_LUME: readonly JogoDoLume[] = ["xadrez", "damas", "geoguessr", "poker", "sudoku", "2048", "termo", "minado", "paciencia"];

/** O pedido, nas palavras que o Lume entende. Pura. */
export function pedidoParaOLume(jogo: JogoDoLume, o: { ensinar?: boolean; facil?: boolean } = {}): string {
  if (jogo === "paciencia") return "Joga paciência para mim, uma partida nova.";
  const nome = jogo === "poker" ? "pôquer com fichas de brincadeira" : NOME_DO_JOGO[jogo];
  if (o.ensinar) return `Me ensina a jogar ${nome}, me mostrando cada jogada.`;
  return `Joga ${nome}${jogo === "xadrez" || jogo === "damas" ? " contra o computador" : ""}${o.facil ? ", no fácil" : ""}. Se não houver partida aberta, começa uma.`;
}

export interface PlacarDoLume { partidas: number; vitorias: number; derrotas: number; /** A maior peça do 2048. */ recorde: number | null; ultima: { em: number; texto: string } }
type Placares = Partial<Record<JogoDoLume, PlacarDoLume>>;

/** O que a frase final do Lume conta. Pura. */
export function resultado(jogo: JogoDoLume, texto: string): "ganhou" | "perdeu" | null {
  if (jogo === "2048" || jogo === "poker" || jogo === "geoguessr" || jogo === "paciencia") return null;
  if (/n[ãa]o acertei|perdi|levei xeque|explodiu/i.test(texto)) return "perdeu";
  return /ganhei|acertei|completo:|campo limpo/i.test(texto) ? "ganhou" : null;
}
/** Partida que ele parou no meio, ou que nem começou, não entra. Pura. */
export function somarPartida(p: PlacarDoLume | undefined, jogo: JogoDoLume, fim: Fim, em: number): PlacarDoLume | undefined {
  if (fim.fim !== "feito") return p;
  const r = resultado(jogo, fim.texto), peca = jogo === "2048" ? Number(/\bno (\d+)\./.exec(fim.texto)?.[1]) || 0 : 0;
  return {
    partidas: (p?.partidas ?? 0) + 1, vitorias: (p?.vitorias ?? 0) + Number(r === "ganhou"), derrotas: (p?.derrotas ?? 0) + Number(r === "perdeu"),
    recorde: Math.max(p?.recorde ?? 0, peca) || null, ultima: { em, texto: fim.texto.slice(0, 200) },
  };
}

let store: Store<{ placares: Placares }> | null = null;
const loja = (): Store<{ placares: Placares }> => (store ??= new Store<{ placares: Placares }>({ name: "jogos-lume", defaults: { placares: {} } }));
export const placaresDoLume = (): Placares => loja().get("placares");

/** Começa e volta na hora: o andamento sai em `lume.estado`. */
export function jogarComLume(jogo: JogoDoLume, o: { ensinar?: boolean; facil?: boolean }): { pedido: string } {
  const l = lume(), pedido = pedidoParaOLume(jogo, o);
  if ((l.estado() as { trabalhando?: boolean }).trabalhando) throw new Error("O Lume está no meio de outra coisa. Espere ele terminar.");
  void l.usar(pedido, true).then((fim) => {
    // Aula não é partida dele nem do Lume.
    const novo = o.ensinar ? undefined : somarPartida(placaresDoLume()[jogo], jogo, fim, Date.now());
    if (novo) loja().set("placares", { ...placaresDoLume(), [jogo]: novo });
  }).catch((e) => console.error("[lume]", e));
  return { pedido };
}
