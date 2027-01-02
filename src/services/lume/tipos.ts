import type { ACOES } from "./regras";
import type { Ensinada } from "./ensino";
import type { Mexido } from "./fazerArquivo";
import type { Lido } from "./leitura";
import type { Pegada } from "./caminhos";
import type { Lugar } from "./lugar";

/** O Lume dentro do ELYSIUM (24/12): os formatos que o motor, as mãos e as telas dividem. */

export interface Elemento {
  id: number; tipo: string; nome: string; valor?: string; estado?: string; foco?: boolean; senha?: boolean;
  /** Outro controle tem o mesmo nome, ou este não tem nome: o que está escrito perto, para saber qual é. */
  perto?: string;
  /** Num navegador: o botão é dele ou da página aberta. */
  zona?: "navegador" | "pagina";
  x: number; y: number; l: number; t: number; w: number; h: number; coberto?: boolean;
}
export interface Janela { titulo: string; processo: string; elementos: Elemento[]; textos?: string[]; /** O tamanho da tela, para dizer onde fica um ícone sem nome. */ tela?: { w: number; h: number }; area?: boolean; bloqueada?: boolean; /** Roda como administrador: o Windows joga fora o clique de um programa comum. */ administrador?: boolean; endereco?: string }
export interface Foto { jpg: string; mini?: string; w: number; h: number }
export interface Focado { nome: string; tipo: string; senha?: boolean; processo: string; titulo?: string; bloqueada?: boolean }
export interface Visto { janela: Janela; foto: Foto }

export interface Passo {
  /** "ajustar" não vem do cérebro: é ele escrevendo um número numa barra de ajuste. */
  acao: (typeof ACOES)[number] | "ajustar"; valor?: number; fala: string; arriscado: boolean;
  x?: number; y?: number; alvo?: string; caixa?: { l: number; t: number; w: number; h: number };
  /** Arrastar: onde solta. Sem o ponto, `para` é procurado na foto. */
  para?: string; x2?: number; y2?: number;
  /** Havia mais de um com este nome: o que está escrito perto dele. */
  perto?: string;
  procurar?: string; texto?: string; tecla?: string; passos?: number; ate?: string;
  /** Digitar foi pensado olhando a janela deste programa: se outro entrou na frente, não vale. */
  naJanela?: string;
  /** Os passos seguintes da mesma resposta não valem mais. */
  corta?: boolean;
}
export interface Rodada { vejo: string; passos: Passo[]; fim?: string }
export interface Atalho { passos: Passo[]; fim: string; /** Já aconteceu, sem passo de mouse (abrir um app no celular). */ feito?: string; /** O arquivo ou a pasta que mudou, para poder desfazer. */ mexido?: Mexido }
export interface Fim { fim: "feito" | "parado" | "erro"; texto: string }

/** Quem mexe no mouse e no teclado (maos.exe; nos testes, uma página de mentira). */
export interface Maos { pedir<T = Record<string, unknown>>(cmd: string, dados?: Record<string, unknown>): Promise<T> }

export interface DadosParaPensar {
  pedido: string; conversa: { de: string; texto: string }[]; passos: string[]; janela: Janela; jpg: string; icones?: string[];
  /** A última rolagem não andou: rolar de novo não adianta. */
  noFim?: boolean;
  /** A tela é a do celular: toque, Voltar e apps. */
  celular?: boolean;
  /** Num pedido de várias partes: o pedido inteiro, o que já ficou pronto e qual é a parte de agora. */
  contexto?: string;
  /** Os apelidos da ficha ("nome", "endereco"): o valor nunca vai no pedido. */
  apelidos?: string[];
  /** O alvo do primeiro clique, assim que ele aparece na resposta que ainda está chegando. */
  aoMirar?(id: number): void;
  /** Todas as IAs no limite: em quantos segundos tenta de novo. */
  /** `aqui`: é o modelo deste PC abrindo, há tantos segundos. */
  aoEsperar?(segundos: number, aqui?: boolean): void;
}
/** O que ele mostrou: clicou no lugar (`clicou`: na tela de verdade, então já foi), ou explicou em palavras. */
export interface Mostrado { x: number; y: number; nome: string; clicou: boolean }
export interface OpcoesDaTarefa {
  pedido: string;
  conversa: { de: string; texto: string }[];
  maos: Maos;
  sinal: AbortSignal;
  /** O processo do app: a janela dele nunca é o alvo. */
  pid: number;
  cor: string;
  ms: number;
  atalho(janela: Janela, pedido: string): Promise<Atalho | null>;
  contexto?: string;
  abrir(nome: string): Promise<Atalho | null>;
  /** Os programas instalados, para o cérebro escolher quando o nome que ele pensou não existe aqui. */
  programas?(): Promise<string[]>;
  icones(): Promise<string[]>;
  /** O texto da foto, lido pelo próprio Windows. */
  lerFoto?(jpg: string): Promise<Lido | null>;
  pensar(dados: DadosParaPensar, sinal: AbortSignal, ler: (texto: string) => Rodada): Promise<Rodada>;
  localizar(oque: string, jpg: string, sinal: AbortSignal): Promise<{ x: number; y: number } | null>;
  ocupado(): Promise<string>;
  avisar(evento: "estado" | "visto" | "alvo" | "passo", dados: unknown): void;
  desenhar(passo: (Passo & { ritmo?: number }) | null): void;
  /** true = pode, false = não, null = parou. */
  confirmar(motivo: string): Promise<boolean | null>;
  perguntar(texto: string): Promise<string | null>;
  liberarPonto(x: number, y: number): Promise<void>;
  /** A cápsula fica fora desta parte da tela até a tarefa acabar. */
  liberarArea?(q: { l: number; t: number; w: number; h: number }): void;
  /** Não achei: ele clica no lugar, ou diz onde é. null = parou ou não respondeu. */
  mostreOnde?(texto: string): Promise<Mostrado | string | null>;
  semEsc(tecla: string, fn: () => Promise<unknown>): Promise<unknown>;
  /** Programas e títulos que ele não vê, não fotografa e não toca. */
  bloqueados?: string[];
  /** A ficha "Meus dados": apelido -> valor. */
  ficha?: Record<string, string>;
  /** A senha guardada para onde o cursor está agora, ou por que não tem. */
  senha?(onde: { url: string; urls?: string[]; processo: string }): { valor: string; usuario?: string } | { falta: string };
  /** O pedido é entrar numa conta, e a página de entrar já foi aberta. */
  login?: { nome: string; url: string; direta: boolean };
  /** No fim, para o registro: o que aconteceu, sem nada da tela nem do que foi escrito. */
  relato?(r: { passos: string[]; parou: string }): void;
  /** Vai escrever num campo, e o que havia nele; null: não dá para saber. */
  escreveu?(onde: { campo: string; antes: string } | null): void;
  /** Um jogo na tela: o cenário se mexe sozinho, então "a tela mudou" não prova nada. */
  cena?: boolean;
  /** A tela é a do celular, não a do PC. */
  celular?: boolean;
  /** Como já deu certo neste app antes, ou "". */
  caminho?(lugar: Lugar, pedido: string): string;
  /** Os botões que já resolveram este mesmo pedido aqui, para apertar sem pensar. */
  caminhoPronto?(lugar: Lugar, pedido: string, processo: string): string[] | null;
  /** Em que app ou site a tarefa está, a cada volta. */
  aoLugar?(lugar: Lugar): void;
  /** O fim da tarefa e os botões usados, para lembrar o caminho. */
  aprender?(pedido: string, pegadas: Pegada[], fim: Fim["fim"]): void;
  /** O que a internet diz sobre como fazer isso no app, em poucas frases. */
  pesquisar?(lugar: Lugar, pedido: string): Promise<string | null>;
  /** Mais motivos para perguntar antes, além dos de sempre. */
  perigo?(passo: Passo, nomeNoPonto: string): string;
  /** Só mostrar: marca um passo por vez e espera ele fazer com a própria mão. */
  mostrar?: boolean;
  /** Uma tarefa que ele ensinou: repete os passos; o que não achar, o cérebro resolve ou pergunta. */
  ensinada?: Ensinada | null;
  /** Passos de antes da interrupção: ele disse "continua". */
  feitos?: string[];
  /** O que a pessoa disse no meio da tarefa ("não, o outro"), desde a última vez. */
  recados?(): string[];
}
