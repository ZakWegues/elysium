import { AsyncLocalStorage } from "node:async_hooks";
import type { Canal } from "./estiloResposta";
import type { AlvoNoCelular, Aparelho } from "./destino";

/**
 * O que um pedido carrega pelo caminho inteiro (bloco 131), sem passar parâmetro por
 * dez funções: o canal (voz/texto) e as fontes que a busca na web usou.
 *
 * A busca roda lá no fundo — dentro do agente, numa ferramenta, pelo roteador — e quem
 * precisa das fontes é o topo (`executarComando`, que entrega ao dashboard e ao celular).
 * O `AsyncLocalStorage` amarra os dois ao MESMO pedido: dois pedidos ao mesmo tempo (voz
 * no PC e texto do celular) não misturam as fontes um do outro.
 */
export interface Fonte { titulo: string; url: string }

/** 23/11: as músicas sugeridas nesta resposta, com os botões de tocar embaixo dela. */
export interface MusicasDaResposta { itens: { id: number; titulo: string; artista: string; capa: string | null; motivo: string }[]; aprendi: string[] }

/** 15/12: o plano que este pedido criou ou mudou — o chat do celular desenha um cartão com "Abrir". */
export interface PlanoDaResposta { id: string; titulo: string; emoji: string; modelo: string; feitos: number; total: number; linhaDoTotal?: string; secoes: { nome: string; n: number }[] }

interface Contexto { canal: Canal; fontes: Fonte[]; pedido?: string; reserva?: boolean; origem: Aparelho; abreNoCelular: boolean; abrir?: AlvoNoCelular; musicas?: MusicasDaResposta; caminho?: Caminho; motivoReserva?: string; modelo?: string; plano?: PlanoDaResposta; fez?: boolean }

const als = new AsyncLocalStorage<Contexto>();

export function comContexto<T>(canal: Canal, fn: () => Promise<T>, pedido?: string, origem: Aparelho = "pc", abreNoCelular = false): Promise<T> {
  return als.run({ canal, fontes: [], pedido, origem, abreNoCelular }, fn);
}

/** Uma ação rodou e deu certo neste pedido: é a prova de um "abri" ou "marquei" na resposta. */
export function marcarFeito(): void {
  const c = als.getStore();
  if (c) c.fez = true;
}
export function fezAlgo(): boolean {
  return als.getStore()?.fez === true;
}

/** De que aparelho veio o pedido (23/11). App antigo, que não sabe abrir nada, conta como PC. */
export function aparelhoDoPedido(): Aparelho {
  const c = als.getStore();
  return c?.origem === "celular" && c.abreNoCelular ? "celular" : "pc";
}

/** Põe o alvo na resposta deste pedido, se ele veio do celular. false = não veio de lá. */
export function abrirNoCelularAtual(alvo: AlvoNoCelular): boolean {
  const c = als.getStore();
  if (!c || c.origem !== "celular" || !c.abreNoCelular) return false;
  c.abrir = alvo;
  return true;
}
export function aberturaDoPedido(): AlvoNoCelular | undefined {
  return als.getStore()?.abrir;
}

export function registrarPlano(p: PlanoDaResposta): void {
  const c = als.getStore();
  if (c) c.plano = p;
}
export function planoDaResposta(): PlanoDaResposta | undefined {
  return als.getStore()?.plano;
}

export function registrarMusicas(m: MusicasDaResposta): void {
  const c = als.getStore();
  if (c) c.musicas = m;
}
export function musicasDaResposta(): MusicasDaResposta | undefined {
  return als.getStore()?.musicas;
}

/**
 * O texto do pedido que está rodando (fase 17): o lembrete tira o dia e a hora da fala em
 * vez de confiar na conta de calendário do modelo.
 */
export function pedidoAtual(): string | undefined {
  return als.getStore()?.pedido;
}

export function canalAtual(): Canal {
  return als.getStore()?.canal ?? "voz";
}

export function registrarFontes(fontes: Fonte[]): void {
  const c = als.getStore();
  if (!c) return;
  for (const f of fontes) if (!c.fontes.some(x => x.url === f.url)) c.fontes.push(f);
}

/** Todos os endereços que a pesquisa deste pedido trouxe (a resposta mostra só cinco). */
export function enderecosAchados(): string[] {
  return als.getStore()?.fontes.map((f) => f.url) ?? [];
}

/** O Hermes e o ao vivo chamam ferramentas fora de um comando: as fontes ficam aqui enquanto o pedido é o mesmo. */
let foraDeComando = { pedido: "", fontes: [] as Fonte[] };

/** Roda `fn` com as fontes do pedido à mão, também fora de um comando. */
export function comFontesDoPedido<T>(pedido: string, fn: () => Promise<T>): Promise<T> {
  if (als.getStore()) return fn();
  if (!pedido || foraDeComando.pedido !== pedido) foraDeComando = { pedido, fontes: [] };
  return als.run({ canal: "voz", fontes: foraDeComando.fontes, origem: "pc", abreNoCelular: false }, fn);
}

/**
 * Fase 18: a resposta veio do cérebro LOCAL porque a nuvem falhou. A pesquisa apontou o
 * fallback silencioso como o que mais confunde ("por que ela ficou burra?"): o app mostra um
 * selo discreto "modo local" nessa resposta.
 */
export function marcarReserva(): void {
  const c = als.getStore();
  if (c) c.reserva = true;
}
export function usouReserva(): boolean {
  return als.getStore()?.reserva === true;
}

export function fontesDoPedido(): Fonte[] {
  return als.getStore()?.fontes.slice(0, 5) ?? [];
}

/**
 * 10/12 (o dono: "as últimas 5 vezes falou que a reserva respondeu"): por onde o pedido passou e
 * qual modelo escreveu a resposta — vai no log `[comando]` e no frame `reply`, e a bancada
 * (`scripts/testeVelocidade.mjs`) mede cada caminho.
 */
export type Caminho = "atalho" | "sem-censura" | "via-rapida" | "pesquisa" | "hermes" | "agente" | "roteador";

export function marcarCaminho(c: Caminho): void {
  const x = als.getStore();
  if (x) x.caminho = c;
}
export function caminhoDoPedido(): Caminho | undefined {
  return als.getStore()?.caminho;
}
/** Por que o Hermes não respondeu (o pedido seguiu por outro caminho). */
export function marcarMotivoReserva(motivo: string): void {
  const x = als.getStore();
  if (x) x.motivoReserva = motivo;
}
export function motivoDaReserva(): string | undefined {
  return als.getStore()?.motivoReserva;
}
/** O modelo que acabou de responder neste pedido ("groq/openai/gpt-oss-120b"). O último vale. */
export function registrarModelo(provedorEModelo: string): void {
  const x = als.getStore();
  if (x) x.modelo = provedorEModelo;
}
export function modeloDoPedido(): string | undefined {
  return als.getStore()?.modelo;
}
