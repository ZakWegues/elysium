import { jogoDoPedido } from "./jogos/pedido";
import { pedidoDeArquivo } from "./arquivos";
import { gestoDeJanela, telaDoAjuste } from "./janelas";
import { siteConhecido } from "../../actions/sites";
import { lugarDireto } from "./navegador";
import { loginDe } from "./login";
import { contaNaCalc } from "./partes";
import { pediuParaEnsinar, pediuSoMostrar } from "./ensino";
import type { Fim } from "./tipos";
import { pedeVigia } from "./vigiar";

/** O Lume mora no processo principal (janelas, atalhos); as ferramentas e o RPC chegam nele por aqui. */
export interface PonteDoLume {
  /** `quieto`: pedido do celular; a pergunta aparece lá, sem falar em voz alta no PC. */
  usar(pedido: string, quieto?: boolean): Promise<Fim>;
  /** Falou com o próprio Lume: ele entende, conversa ou faz. A conversa fica só com ele. */
  atender(pedido: string): Promise<Fim>;
  /** "Continua", com algo para continuar. */
  retoma(texto: string): boolean;
  parar(p?: { id?: unknown; motivo?: unknown }): void;
  estado(): unknown;
  recado(texto: string): boolean;
  responder(sim: boolean): boolean;
  /** Velocidade, cor e bloqueados; com `novo`, muda antes de ler. */
  ajustes(novo?: Record<string, unknown>): Promise<unknown>;
  /** As tarefas que ele ensinou; com `op`, muda antes de ler. */
  tarefas(op?: unknown): unknown;
  /** O que ele aprendeu usando; com `op.apagar`, esquece antes de ler. */
  caminhos(op?: { apagar?: unknown }): unknown;
  /** Três pedidos que combinam com o app aberto. */
  sugestoes(noCelular?: { processo: string; titulo: string }): Promise<unknown>;
  ensinada(texto: string): boolean;
  /** Nomes que a transcrição precisa acertar: jogos, sites e os programas deste PC. */
  nomes(): string[];
  /** O Lume nos apps do celular: começar uma tarefa lá, ou uma visita do celular buscando ordens. */
  celular(p: Record<string, unknown>): Promise<unknown>;
  /** A ficha "Meus dados"; com `novo`, grava antes de ler. As senhas não passam por aqui. */
  dados(novo?: unknown): unknown;
  /** Os botões e o texto da tela do PC, para tocar pelo nome no celular. */
  tela(): Promise<unknown>;
  tocar(nome: string, x: number, y: number): Promise<Fim>;
  /** A próxima imagem da tela do PC para a conversa ao vivo do celular; null sem novidade. */
  olhar(fechar: boolean): Promise<{ jpg?: string; bloqueada?: boolean } | null>;
  pararDeVigiar(id?: string): boolean;
}
let ponte: PonteDoLume | null = null;
export function definirLume(p: PonteDoLume): void { ponte = p; }
export const lume = (): PonteDoLume => { if (!ponte) throw new Error("O Lume ainda não está pronto."); return ponte; };
export const nomesParaOLume = (): string[] => ponte?.nomes() ?? [];
export async function usarOLume(pedido: string): Promise<Fim> {
  if (!pedido.trim()) return { fim: "erro", texto: "Faltou dizer o que fazer. Diga, por exemplo, \"abre a calculadora\"." };
  return ponte ? ponte.usar(pedido.trim().slice(0, 2000)) : { fim: "erro", texto: "O Lume ainda está abrindo. Espere uns segundos e peça de novo." };
}

const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const VERBO = /^(?:(?:ei|oi|lume|ely|mano|cara|por favor|pode|consegue|quero que voce|voce|agora|entao|tambem),? )*(abr[ea]|abrir|entr[ae]|entrar|imprim[ae]|esvazi[ae]|desenh[ae]|acess[ae]|vai (?:em|na|no|ate|pra|para)|cria|crie|mov[ea]|arrast[ae]|renomei[ae]|organiz[ae]|preench[ea]|clic[ae]|clique|apert[ae]|selecion[ae]|escolh[ea]|marca a|desmarc[ae]|desliz[ae]|rol[ae]|sob[ea]|desc[ea]|fech[ae]|maximiz[ae]|minimiz[ae]|escrev[ea]|digit[ae]|copi[ae]|col[ae]|apag[ae]|exclui|baix[ae]|envi[ae]|mand[ae]|respond[ea]|lig[ae]|deslig[ae]|ativ[ae]|desativ[ae]|exporta|salva|troc[ae]|mud[ae]|jog[ae]|procur[ae]|pesquis[ae]|coloc[ae]|bot[ae]|poe|faz(?:er)? login|loga)r?\b/;
/** Só faz sentido olhando a tela: "resume essa página", "pausa o vídeo", "aumenta o zoom". */
const DO_QUE_SE_VE = /^(?:me )?(?:(?:resum|traduz|corrig|explic|le\b|leia|revis|melhor)\w* (?:para mim |pra mim )?(?:ess[ea]|est[ea]|[oa]) (?:pagina|texto|conversa|mensagem|tela|artigo|e-?mail|site|print|imagem|documento|frase)\b|(?:paus|continu|acelera|adiant|volt)\w* (?:o|esse|este) (?:video|filme|episodio)\b|(?:aument|diminu|tir|abaix)\w* o zoom\b|anot\w* .*\bn[oa]s? (?:bloco|notas|word|excel|notepad)\b|clic\w* )/;
/** O que não é da tela: a Ely já faz na hora ou é conversa. */
const DA_ELY = /\b(lembrete|lembra|alarme|timer|cronometro|musica|playlist|spotify|toca\b|volume|treino|serie|plano|tarefa|rotina|celular|pro meu telefone|luz(?:es)? do quarto|deslig\w* o (?:pc|computador)|reinici)\b/;
/** O som de dentro do jogo se muda no menu dele, não no volume do PC. */
const SOM_DO_JOGO = /^(?:aument|diminu|abaix|baix|tir|deslig|lig|mut)\w* .*\b(?:musica|som|efeitos|vozes|legendas?) d(?:o|esse|este) jogo$/;
const NA_TELA = /\b(?:na|nessa|nesta|da|dessa) (?:minha )?(?:tela|janela|pagina|aba)\b/;
/** O que dá para ver acontecer na tela: "me avisa quando o download terminar". */
const COISA_DA_TELA = /\b(?:tela|download|baix\w*|instala\w*|render\w*|export\w*|partida|fila|carreg\w*|video|upload|envi\w*|compil\w*|copia\w*|termin\w*|acab\w*|conclu\w*|aparec\w*|sumi\w*|surg\w*|\d+ ?%|por cento)\b/;
/** Música, lembrete, volume…: a Ely resolve, sem precisar pensar nem mexer na tela. Pura. */
export const ehDaEly = (texto: string): boolean => DA_ELY.test(norm(texto)) && !SOM_DO_JOGO.test(norm(texto)) && !telaDoAjuste(texto);
/** Num pedido de várias coisas, esta parte é da Ely? "Abre o Spotify" é da tela; "coloca Linkin Park", logo depois, não. Pura. */
export function parteDaEly(parte: string, anterior = "", noCelular = false): boolean {
  const t = norm(parte);
  // A parte é no outro aparelho: "abre a calculadora e o WhatsApp no celular".
  if (noCelular ? /\b(?:no|do|pelo) (?:meu )?(?:pc|computador|notebook)\b/.test(t) : /\b(?:no|pelo) (?:meu )?(?:celular|telefone)\b/.test(t)) return true;
  if (/^(?:me )?(abr|escrev|digit|anot|clic|entr|acess|pesquis|procur|cri[ae]|fech|marc)/.test(t) || telaDoAjuste(parte) || gestoDeJanela(parte)) return false;
  return DA_ELY.test(t) || (/^(?:toca|coloc|bot|poe)/.test(t) && !/\b(na|no|nas|nos|em) /.test(t) && /\b(spotify|musica|som)\b/.test(norm(anterior)));
}
/**
 * Pedido feito na cápsula ou na janela do Lume que é para ele fazer com o mouse (e não conversa com a
 * Ely). Fora dali, quem decide é a ferramenta `usar_o_pc`. Pura.
 */
export function ehTarefaDoLume(texto: string): boolean {
  const t = norm(texto).replace(/[!?.]+$/, "");
  if (pedeVigia(texto) && COISA_DA_TELA.test(t)) return true;
  if (jogoDoPedido(texto) || pediuParaEnsinar(texto) || pediuSoMostrar(texto) || ponte?.ensinada(texto) || ponte?.retoma(texto)) return true;
  if (SOM_DO_JOGO.test(t) || telaDoAjuste(texto) || pedidoDeArquivo(texto) || loginDe(texto) || contaNaCalc(texto)) return true;
  if (!t || DA_ELY.test(t)) return false;
  const g = gestoDeJanela(texto); if (g?.op === "navegador" && !g.solto && !g.site || g?.op === "aba" || lugarDireto(texto, "", siteConhecido)) return true;
  return VERBO.test(t) || DO_QUE_SE_VE.test(t) || (NA_TELA.test(t) && /^(o que|qual|quais|quant|tem|le|leia|resume)\b/.test(t));
}
