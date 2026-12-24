// Pedidos simples ("abre a pasta X", "clica em Y") viram passos na hora, sem esperar o cérebro.
import { acharNome } from "../acharApp";
import type { Atalho, Elemento, Janela, Passo } from "./tipos";

export type LerArea = (alvo: string, unico: (els: Elemento[], alvo: string) => Elemento | null) => Promise<{ elementos: Elemento[]; coberto: boolean }>;
const limpo = (t: unknown): string => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}+#. ]/gu, " ").replace(/\s+/g, " ").trim().replace(/\.$/, "");
const semExtensao = (n: string): string => n.replace(/\.(lnk|url|exe|txt|pdf|docx?|xlsx?|pptx?|png|jpe?g|zip|mp4|mp3|bat)$/i, "");
const NA_AREA = / (?:que (?:ta|esta|fica|tem) )?(?:ai |aqui )?(?:na|no|da|do) (?:minha |meu )?(?:area de trabalho|aba de trabalho|desktop)$/;

/** Entende o pedido, ou devolve null quando ele tem mais de uma parte ou não é abrir/clicar. */
export function entender(pedido: string): { alvo: string; area: boolean; abrir: boolean } | null {
  let t = limpo(pedido).replace(/^(?:(?:mano|cara|ei|o|lume|por favor|pode|consegue|quero que voce|voce) )+/, "").replace(/ (?:por favor|pra mim|para mim|ai)$/, "");
  const area = NA_AREA.test(t);
  t = t.replace(NA_AREA, "");
  const m = t.match(/^(abre|abrir|abra|entra|entrar|entre|clica|clicar|clique|acessa|acessar|vai|ir) (.+)$/);
  if (!m) return null;
  let alvo = m[2].replace(/^(?:em|no|na|nos|nas|pra|para|pro|a|o|as|os) /, "").replace(/^(?:em|a|o) /, "")
    .replace(/^(?:pasta|botao|aba|parte|icone|programa|aplicativo|app|arquivo|link|pagina|tela|menu|opcao) (?:(?:do|da|de|dos|das|chamad[oa]) )?/, "").trim();
  // Mais de uma ordem, ou uma descrição em vez de um nome: fica para o cérebro.
  if (!alvo || alvo.split(" ").length > 5 || /\b(depois|entao|que|quando|escreve|escrever|manda|mandar|procura|pesquisa|e (?:clica|abre|entra|escreve|manda|vai|fecha|procura|pesquisa))\b/.test(alvo)) return null;
  return { alvo, area, abrir: /^(abr|acess)/.test(m[1]) };
}

const unico = (els: Elemento[], alvo: string): Elemento | null => {
  const iguais = els.filter((e) => limpo(e.nome) === alvo || limpo(semExtensao(e.nome)) === alvo);
  return iguais.length === 1 ? iguais[0] : null; // dois com o mesmo nome: quem decide é o cérebro
};
const clique = (e: Elemento, acao: Passo["acao"], fala: string): Passo => ({ acao, fala, arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } });

/** Os passos prontos e a frase do fim, ou null. `lerArea` lê os ícones da Área de Trabalho. */
export async function atalho(pedido: string, janela: Janela, lerArea: LerArea, programas: string[]): Promise<Atalho | null> {
  const q = entender(pedido);
  if (!q) return null;
  if (!q.area) {
    const e = unico(janela.elementos.filter((e) => !["Edit", "Document"].includes(e.tipo)), q.alvo);
    const duplo = e && q.abrir && janela.processo === "explorer" && ["ListItem", "DataItem"].includes(e.tipo);
    if (e) return { passos: [clique(e, duplo ? "clicar_duplo" : "clicar", `Vou clicar em ${e.nome}`)], fim: `Cliquei em "${e.nome}".` };
  }
  if (!q.area && !q.abrir) return null;
  return abrir(q.alvo, lerArea, q.area ? [] : programas);
}

/** Abre pelo nome um ícone da Área de Trabalho ou, se não houver, um programa do menu Iniciar. */
export async function abrir(nome: string, lerArea: LerArea, programas: string[]): Promise<Atalho | null> {
  const alvo = limpo(semExtensao(nome));
  const { elementos, coberto } = await lerArea(alvo, unico);
  const icone = unico(elementos, alvo);
  if (icone) return { passos: [
    ...(coberto ? [{ acao: "tecla", tecla: "win+m", fala: "Mostrando a Área de Trabalho", arriscado: false } as Passo] : []),
    clique(icone, "clicar_duplo", `Abrindo ${icone.nome}`)], fim: `Dei dois cliques em "${icone.nome}" na Área de Trabalho.` };
  const p = programas.find((n) => limpo(n) === alvo) ?? acharNome(nome, programas);
  if (p) return { passos: [
    { acao: "tecla", tecla: "win", fala: "Abrindo o menu Iniciar", arriscado: false },
    { acao: "escrever", texto: p, fala: `Procurando ${p}`, arriscado: false },
    { acao: "tecla", tecla: "enter", fala: `Abrindo ${p}`, arriscado: false }], fim: `Mandei abrir "${p}" pelo menu Iniciar.` };
  return null;
}

/** O ícone debaixo do ponto é mesmo o que foi pedido? Evita clicar no vizinho quando o modelo erra a mira. */
export function iconeCerto(nome: string, pedido: string, fala: string): boolean {
  const n = limpo(semExtensao(nome)), t = ` ${limpo(pedido)} ${limpo(fala)} `;
  return !!n && t.includes(` ${n} `);
}
