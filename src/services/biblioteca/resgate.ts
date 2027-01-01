import Store from "electron-store";
import { lume } from "../lume/ponte";
import { ofertas, type JogoGratis } from "./ofertas";

/**
 * O jogo grátis da semana, sozinho (01/01): com o PC parado, o Lume abre a página na Epic e pega. Só confirma com
 * total R$ 0,00; termo novo, robô ou qualquer valor param e viram aviso. Duas tentativas por jogo, em dias diferentes.
 */
export interface Tentativa { nome: string; em: number; vezes: number; pegou: boolean }
const DIA = 20 * 3_600_000;

/** O próximo a pegar, ou null. Pura. */
export function qualPegar(gratis: readonly JogoGratis[], feitas: readonly Tentativa[], agora: number): JogoGratis | null {
  return gratis.find((g) => {
    const t = feitas.find((x) => x.nome === g.nome);
    return !g.surpresa && g.inicio <= agora && g.fim > agora && /^https:\/\/store\.epicgames\.com\/[\w-]+\/(?:p|bundles)\/[\w-]+$/.test(g.url) && !(t && (t.pegou || t.vezes >= 2 || agora - t.em < DIA));
  }) ?? null;
}

let store: Store<{ feitas: Tentativa[] }> | null = null;
const loja = (): Store<{ feitas: Tentativa[] }> => (store ??= new Store<{ feitas: Tentativa[] }>({ name: "jogos-resgate", defaults: { feitas: [] } }));
export const resgates = (): Tentativa[] => loja().get("feitas");
const JA_TEM = /\b(?:j[áa] (?:est[áa]|tem|tinha|[ée] seu)|na (?:sua )?biblioteca)\b/i;

/** Pega um, se houver. Devolve o aviso, ou null se não havia o que fazer. */
export async function pegarGratis(abrir: (url: string) => Promise<void>, agora = Date.now()): Promise<{ titulo: string; corpo: string } | null> {
  const g = qualPegar((await ofertas(false, agora)).gratis, resgates(), agora); if (!g) return null;
  const antes = resgates().find((x) => x.nome === g.nome), anotar = (pegou: boolean): void => loja().set("feitas", [{ nome: g.nome, em: agora, vezes: (antes?.vezes ?? 0) + 1, pegou }, ...resgates().filter((x) => x.nome !== g.nome)].slice(0, 80));
  anotar(false); // conta antes: se o app cair no meio, não repete sem parar
  await abrir(g.url);
  const r = await lume().usar(`resgata o jogo grátis ${g.nome}, que já está aberto na página da Epic Games`, true);
  const pegou = r.fim === "feito" && !/\bn[ãa]o (?:consegui|achei|deu|confirmei)\b/i.test(r.texto) || JA_TEM.test(r.texto); anotar(pegou);
  if (pegou) return { titulo: "Peguei o jogo grátis", corpo: `${g.nome} já está na sua biblioteca da Epic.` };
  return antes ? null : { titulo: "Jogo grátis esperando você", corpo: `Tentei pegar ${g.nome} na Epic e não terminei. ${r.texto}`.slice(0, 300) };
}
