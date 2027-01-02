import { semAcento } from "./regras";
import type { Lugar } from "./lugar";

/**
 * O que o Lume aprende usando (01/01): o caminho que deu certo em cada app, só com nomes de botões. Nada do que
 * foi escrito, nem nome de contato, arquivo, tarefa ou música, fica guardado: item de lista vira "(o item certo)",
 * texto vira "(escrever)", e em conversa e e-mail só ficam botões comuns. Uma memória só, no PC, para o PC e o celular.
 */
export interface Caminho { app: string; pedido: string; passos: string[]; em: number; vezes: number }
/** Um clique da tarefa: o nome do controle e o tipo dele. */
export interface Pegada { app: Lugar; acao: string; nome: string; tipo: string }

/** O que se pede a um app. Só estas palavras (e as dos botões usados) ficam do pedido. */
const VERBOS = /^(?:abr|acess|ativ|adicion|agend|ajust|anex|aument|abaix|arquiv|assist|atualiz|baix|busc|cri|coloc|compartilh|configur|copi|cort|cur[st]|desativ|deslig|desinstal|diminu|edit|entr|entreg|envi|export|fech|filtr|fix|grav|import|inici|inscrev|instal|lig|limp|list|mand|marc|mostr|mov|mud|orden|organiz|paus|pesquis|procur|public|renome|resgat|respond|salv|segu|silenci|sincroniz|tir|toc|traduz|troc|ver|v[eê]$)/;
const COISAS = new Set("nota notas tarefa tarefas entrega entregas prova provas trabalho turma grupo canal conversa chat mensagem mensagens status audio reuniao camera microfone video videos qualidade velocidade legenda legendas volume playlist playlists musica fila perfil conta privada privacidade senha idioma tema escuro claro notificacao notificacoes som bateria tela brilho rede wifi bluetooth armazenamento espaco jogo jogos gratis biblioteca loja promocao desejos grafico graficos carrinho pedido pedidos sacola frete filtro preco documento planilha slide slides pasta arquivo pdf permissao link foto fotos album evento agenda rota cor fundo fonte imagem app apps atualizacao conquistas amigos servidor semana hora horas dia sempre".split(" "));
const palavras = (t: string): string[] => semAcento(t).split(/[^a-z0-9+]+/).filter((w) => w.length > 2);
const COMUM = /^(?:menu(?: principal)?|mais(?: opcoes)?|opcoes|configuracoes|ajustes|silenciar(?: notificacoes)?|arquivar|fixar|pesquisar|buscar|busca|nova? (?:conversa|grupo|mensagem)|anexar|ok|salvar|cancelar|concluir|\d{1,2} (?:horas?|semanas?)|sempre|enviar|conversas|status|chamadas|marcar como (?:nao )?lida|escrever|responder|encaminhar|filtros?)$/;

/** O pedido sem nada pessoal: só verbos, coisas comuns e palavras dos próprios botões usados. Pura. */
export function resumir(pedido: string, botoes: readonly string[] = []): string {
  const dos = new Set(botoes.flatMap(palavras));
  return [...new Set(palavras(pedido).filter((w) => w.length < 16 && !/\d/.test(w) && (VERBOS.test(w) || COISAS.has(w) || dos.has(w))))].slice(0, 8).join(" ");
}

/** O que guardar de uma tarefa que deu certo, ou null se não ensina nada. Pura. */
export function caminhoDe(pedido: string, pegadas: readonly Pegada[], em: number): Caminho | null {
  const app = pegadas.at(-1)?.app; if (!app || ["outro", "pesquisa", "banco", "navegador"].includes(app.tipo) && !app.guia) return null;
  const aqui = pegadas.filter((p) => p.app.app === app.app), conversa = app.tipo === "conversa" || app.tipo === "email", botoes: string[] = [];
  const passos = aqui.map((p) => {
    if (p.acao === "escrever") return "(escrever)";
    const n = p.nome.trim(), limpo = semAcento(n);
    const serve = ["Button", "TabItem", "MenuItem", "CheckBox", "RadioButton", "Hyperlink"].includes(p.tipo) && n.length > 0 && n.length <= 32 && !/@|\d{3}|https?:/.test(n) && (!conversa || COMUM.test(limpo));
    if (serve) botoes.push(n);
    return serve ? n : "(o item certo)";
  }).filter((p, i, l) => p !== l[i - 1]);
  const resumo = resumir(pedido, conversa ? [] : botoes);
  return botoes.length >= 2 && passos.length <= 12 && resumo.split(" ").length >= 2 ? { app: app.app, pedido: resumo, passos, em, vezes: 1 } : null;
}

const parecido = (a: string, b: string): number => { const x = new Set(a.split(" ")), y = b.split(" ").filter((w) => x.has(w)).length; return y / Math.max(1, Math.min(x.size, b.split(" ").length)); };
const MAX = 200;
/** Guarda, ou reforça o que já havia para o mesmo pedido no mesmo app. O mais novo vale: o app pode ter mudado. Pura. */
export function juntarCaminho(l: readonly Caminho[], c: Caminho): Caminho[] {
  const igual = l.find((x) => x.app === c.app && x.pedido === c.pedido);
  return [{ ...c, vezes: (igual?.vezes ?? 0) + 1 }, ...l.filter((x) => x !== igual)].slice(0, MAX);
}
/** O caminho já conhecido para este pedido neste app, ou null. Pura. */
export function acharCaminho(l: readonly Caminho[], app: string, pedido: string): Caminho | null {
  const daqui = l.filter((x) => x.app === app).map((c) => ({ c, n: parecido(resumir(pedido, c.passos), c.pedido) })).sort((a, b) => b.n - a.n || b.c.vezes - a.c.vezes);
  return daqui[0]?.n >= 0.75 ? daqui[0].c : null;
}
const ENCHIMENTO = new Set("lume ely por favor pra para pro meu minha meus minhas que uma uns com isso esse essa aqui agora dele dela quero queria pode voce mano cara nos nas dos das app aplicativo tela".split(" "));
/**
 * Os botões para apertar sem pensar, ou null (02/01): só quando o pedido não tem nenhuma palavra que o caminho não
 * conheça (um nome, uma cor) e nenhum passo depende do que está na tela. Pura.
 */
export function caminhoDireto(c: Caminho, pedido: string): string[] | null {
  const sabe = new Set([...c.pedido.split(" "), ...c.passos.flatMap(palavras)]);
  if (/\?\s*$|\b(?:nao|sem|menos|exceto)\b/.test(semAcento(pedido)) || /\d/.test(pedido) || c.passos.length > 6 || new Set(c.passos).size !== c.passos.length || c.passos.some((p) => p.startsWith("("))) return null;
  return palavras(pedido).every((w) => sabe.has(w) || ENCHIMENTO.has(w)) ? c.passos : null;
}
export const limparCaminhos = (x: unknown): Caminho[] => (Array.isArray(x) ? x : []).filter((c): c is Caminho => !!c && typeof c.app === "string" && typeof c.pedido === "string" && Array.isArray(c.passos) && c.passos.every((p: unknown) => typeof p === "string")).map((c) => ({ app: c.app.slice(0, 60), pedido: c.pedido.slice(0, 120), passos: c.passos.slice(0, 12).map((p) => p.slice(0, 32)), em: Number(c.em) || 0, vezes: Math.max(1, Number(c.vezes) || 1) })).slice(0, MAX);
export const dicaDoCaminho = (c: Caminho): string => `Você já fez isso neste app antes, e funcionou assim: ${c.passos.join(" > ")}. Siga por aí se a tela bater; se não bater, ignore.`;

/** O que dá para procurar na internet sobre como fazer: o app e a ação, sem nome, número, e-mail nem o que ele ditou. Pura. */
export function perguntaParaPesquisar(app: Lugar, pedido: string): string {
  const limpo = pedido.replace(/["“][^"”]*["”]|\S+@\S+|https?:\S+|:.*$|\b(?:dizendo|falando|escrito|escrevendo) .*$/gi, " ").replace(/(\S)\s+\p{Lu}[\p{L}]+/gu, "$1");
  const p = app.tipo === "conversa" || app.tipo === "email" ? resumir(pedido) : palavras(limpo).filter((w) => !/\d/.test(w)).slice(0, 9).join(" ");
  return p.split(" ").length > 1 && app.app ? `como ${p} no ${app.app}` : "";
}
