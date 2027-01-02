import { semAcento } from "./regras";
import type { Elemento } from "./tipos";

/**
 * Não desistir cedo nem cantar vitória antes da hora (01/01). "Não achei", sem ter aberto nenhuma outra
 * aba, e "pronto", com o botão Enviar ainda na tela, eram os dois erros que mais apareciam nos apps.
 */
const DESISTIU = /\bnao (?:consegui|consigo|achei|encontrei|vejo|vi|localizei|ha\b|tem\b|aparece\w*|existe|da para|foi possivel|mostra)|\b(?:esta|parece) vazi[oa]\b|\bnada (?:novo|aparece)|\bnenhum[a]?\b/;
/** A frase final diz que não deu. Pura. */
export const desistiu = (fala: string | undefined): boolean => DESISTIU.test(semAcento(fala));

const JANELA = /^(?:minimizar|maximizar|restaurar|fechar|close|minimize|maximize|sistema|voltar|back|avancar|forward|recarregar|atualizar|reload|nova aba|nova guia|pesquisar guias|favorit\w*|extens\w*|chrome|perfil \d)/;
const PERIGO = /\b(?:apag|exclu|delet|remov|desinstal|esvazi|public|post|compr|pag|assin|envi|sair|denunci|bloque|transfer|cancel|encerr|formatar|instal|ligar|chamada)\w*/;
/** Onde quase sempre está o que não aparece na primeira tela. */
const PORTA = /\bmenu\b|mais opcoes|more|opcoes|configurac|ajustes|settings|perfil|conta|biblioteca|library|busca|pesquis|search|todos|tudo|ver mais|detalhes|historico|tarefas|atribuic|pendent|calendario|agenda|devolvid|conclu|notas?\b|arquivos?|pedidos/;
/** A busca já respondeu que não há nada: insistir é perder tempo. Pura. */
export const buscaVazia = (nomes: readonly string[]): boolean => /\b(?:nenhum|nada|sem|no|0) (?:resultado|encontrad|results?\b|matches)|nao (?:encontramos|achamos|ha resultados)/.test(semAcento(nomes.join(" | ")));
/** Os controles de navegação que ele ainda não abriu, os mais prováveis na frente. Pura. */
export function ondeProcurar(elementos: readonly Elemento[], mexidos: ReadonlySet<string>, quantos = 8): string[] {
  const vistos = new Set<string>();
  return elementos.filter((e) => {
    const n = semAcento(e.nome).trim();
    if (!["Button", "TabItem", "MenuItem", "Hyperlink", "ListItem", "TreeItem"].includes(e.tipo) || !n || n.length > 32 || e.estado === "desativado" || e.estado === "selecionado" || mexidos.has(e.nome) || vistos.has(n) || JANELA.test(n) || PERIGO.test(n)) return false;
    vistos.add(n); return true;
  }).map((e, i) => ({ nome: e.nome.trim(), peso: (PORTA.test(semAcento(e.nome)) ? 0 : 1) + (e.tipo === "ListItem" ? 1 : 0) + i / 1000 })).sort((a, b) => a.peso - b.peso).slice(0, quantos).map((x) => x.nome);
}

/** O botão que fecha a escolha, e os pedidos em que ele faz parte do que foi pedido. */
const FECHA: [RegExp, RegExp][] = [
  [/^(?:enviar|send|compartilhar|share|convidar|invite)$/, /\b(?:compartilh|envi|mand|convid)/],
  [/^(?:entregar|turn in|hand in)$/, /\bentreg/],
  [/^(?:exportar|export)$/, /\bexport/],
  [/^(?:publicar|postar|publish|post)$/, /\b(?:public|post)/],
  [/^(?:ok|salvar|save|aplicar|apply|confirmar|confirm|concluir|concluido|done|criar|create|definir|salvar alteracoes|save changes)$/, /./],
];
/** Mexeu, mas o botão que faz valer ainda está lá sem ser tocado: o nome dele, ou "". `ultimo`: o último controle clicado. Pura. */
export function botaoQueFalta(pedido: string, elementos: readonly Elemento[], ultimo: string, tocados: ReadonlySet<string> = new Set()): string {
  // "Tira o que abre junto": uma lista inteira, e ele parava no segundo (02/01).
  if (/\b(?:que|coisas?|programas?|apps?)\b.{0,20}\b(?:abr|inici)\w*/.test(semAcento(pedido)) && elementos.some((e) => e.tipo === "CheckBox" && e.estado === "desmarcado" && tocados.has(e.nome))) {
    const ligados = elementos.filter((e) => e.tipo === "CheckBox" && e.estado === "marcado" && !tocados.has(e.nome) && !FAZ_FALTA.test(semAcento(e.nome))).map((e) => e.nome);
    if (ligados.length) return ligados.slice(0, 6).join('", "');
  }
  const p = semAcento(pedido), u = semAcento(ultimo).trim();
  if (/\bn[a]o (?:\S+ )?(?:envi|mand|public|post|salv|confirm)|\bsem (?:envi|salv|public)|rascunho/.test(p) || FECHA.some(([b]) => b.test(u))) return "";
  const l = elementos.filter((e) => e.tipo === "Button" && e.estado !== "desativado" && FECHA.some(([b, dito]) => b.test(semAcento(e.nome).trim()) && dito.test(p)) && !(tocados.has(e.nome) && /^export/i.test(e.nome.trim())));
  // O "Compartilhar" que abriu a janela continua na barra: entre vários, vale o que ele ainda não tocou.
  const resta = l.length > 1 ? l.filter((e) => !tocados.has(e.nome)) : l;
  return resta.length === 1 ? resta[0].nome : "";
}

/** "5/3/2027" e "05/03/2027", ou dois textos que ele mesmo grudou: o novo entra no lugar do velho. Pura. */
export function mesmoDado(tem: string, novo: string, meus: readonly string[]): boolean {
  const so = (t: string) => (t.match(/\d+/g) ?? []).map(Number).join("/"), t = tem.trim(), n = novo.trim();
  if (!t || t === n) return false;
  return /^[\d\s./:-]+$/.test(t) && /^[\d\s./:-]+$/.test(n) && so(t) === so(n) || meus.some((m) => m.trim() !== n && m.trim() && t === `${m.trim()}${n}`);
}
const FAZ_FALTA = /\b(?:realtek|audio|sound|nahimic|dolby|windows security|seguranca do windows|defender|antivirus|avast|kaspersky|nvidia|radeon|amd|intel|synaptics|touchpad|elysium)\b/;
/** Som, vídeo, teclado e proteção que abrem com o PC: desligar quebra alguma coisa. Só sai se ele disser o nome. Pura. */
export function fazFaltaAoLigar(alvo: string, estado: string, escritos: string, pedido: string): boolean {
  const n = semAcento(alvo), m = FAZ_FALTA.exec(n);
  return !!m && estado === "marcado" && /\b(?:inicializacao|startup)\b/.test(semAcento(escritos)) && !semAcento(pedido).includes(m[0]) && !semAcento(pedido).includes(n.split(" ")[0]);
}
/** "Pega o código na aba Pedido e coloca na Rastreio": ele voltava para reler o que já tinha visto. O que havia lá, ou "". Pura. */
export function jaViuLa(alvo: string, cliques: readonly string[], passos: readonly string[], pedido: string): string {
  if (!/\b(?:peg|copi|lev|transfer)\w* \S/.test(semAcento(pedido)) || cliques.length < 2 || cliques.at(-1) === alvo || cliques.at(-2) !== alvo) return "";
  return [...passos].reverse().map((p) => (p.startsWith(`clicar em "${alvo}"`) ? /texto novo na tela: (".+?")(?:\. |$)/.exec(p)?.[1] ?? "" : "")).find(Boolean) ?? "";
}
/** Pediu para copiar e colar, e ele foi colar sem ter copiado: cola o que estava lá antes. Pura. */
export const semCopiar = (tecla: string, passos: readonly string[], pedido: string): boolean => tecla === "ctrl+v" && /\bcopi[ae]/.test(semAcento(pedido)) && !passos.some((p) => /ctrl\+[cx]/.test(p));
/** Confirmou em "OK", a tela voltou ao começo e ele ia refazer o caminho: o nome do botão que já confirmou, ou "". Pedido com mais de uma parte fica de fora. Pura. */
export function jaConfirmou(alvo: string, passos: readonly string[], pedido: string): string {
  const clique = (p: string) => /^clicar(?:_duplo)? em "(.+?)"(?: \[| →|$)/.exec(p)?.[1] ?? "", fim = passos.at(-1) ?? "", ok = clique(fim);
  if (!alvo || !ok || / → a tela não mudou/.test(fim) || !/^(?:ok|salvar|save|aplicar|apply|confirmar|confirm|concluir|concluido|done|definir)$/.test(semAcento(ok).trim()) || / e |,| depois |\b(?:tambem|cada|todos|todas|vezes|de novo|outr[oa])\b/.test(semAcento(pedido))) return "";
  return passos.slice(0, -1).some((p) => clique(p) === alvo) ? ok : "";
}
/** Campo que já vem com um nome de exemplo ("Minha playlist nº 2"): o nome novo entra no lugar, e não grudado. Pura. */
export const trocaInteiro = (campo: string, tem: string, pedido: string): boolean =>
  !!tem.trim() && /\b(?:nome|titulo|name|title)\b/.test(semAcento(campo)) && !/\b(?:complet|continu|acrescent|adicion|inclu|no (?:fim|final|comeco))/.test(semAcento(pedido));

/** "Rolando para achar a Zilda": os nomes que ele procura e que ainda não estão na tela. Com eles a rolagem segue sozinha até aparecer. Pura. */
export function nomesProcurados(fala: string, pedido: string, naTela: readonly string[]): string[] {
  const tela = semAcento(naTela.join(" | ")), sai = new Set<string>();
  for (const t of [fala, pedido]) for (const m of t.trim().matchAll(/(?<=\S\s+|["“'])\p{Lu}[\p{L}\d]{2,}(?: \p{Lu}[\p{L}\d]+)*/gu)) { const n = semAcento(m[0]); if (!temNome(tela, n)) sai.add(n); }
  return [...sai];
}
/** O nome inteiro, e não um pedaço de outro: "Ana" não está em "Mariana". Os dois já sem acento. Pura. */
export const temNome = (onde: string, nome: string): boolean => new RegExp(`(?<![a-z0-9])${nome}(?![a-z0-9])`).test(onde);

const ROBO = /\bnao (?:sou|e) (?:um )?robo\b|\bnot a robot\b|\b(?:verif\w+|confirm\w+) (?:que |se )?(?:voce e|you are) (?:um )?human|\bsou human[oa]\b|\b(?:resolva|complete|solve) [^|]{0,30}captcha/;
/** "Não sou um robô", fora do rodapé: isso é só com ele. Pura. */
export const provaDeRobo = (nomes: readonly string[]): boolean => ROBO.test(semAcento(nomes.join(" | ")).replace(/\b(?:protegid[oa]|protected)\b[^|]{0,30}captcha/g, ""));
