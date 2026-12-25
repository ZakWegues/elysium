import { nomeDeSite, siteConhecido } from "../../actions/sites";
import { ehBanco } from "./cofre";
import { semAcento } from "./regras";
import type { Elemento, Janela } from "./tipos";

/** "Me ajuda a fazer login no Chess.com" (25/12): a página de entrar já aberta, e quem digita é ele. */
export interface Login { nome: string; url: string; /** Já é a página de usuário e senha. */ direta: boolean }

const PAGINAS: Record<string, string> = {
  chess: "https://www.chess.com/login", lichess: "https://lichess.org/login", github: "https://github.com/login", instagram: "https://www.instagram.com/accounts/login/", discord: "https://discord.com/login",
  twitch: "https://www.twitch.tv/login", reddit: "https://www.reddit.com/login", facebook: "https://www.facebook.com/login", roblox: "https://www.roblox.com/login", netflix: "https://www.netflix.com/login",
  steam: "https://store.steampowered.com/login/", spotify: "https://accounts.spotify.com/login", google: "https://accounts.google.com/", gmail: "https://accounts.google.com/",
};
const PEDE = /^(?:(?:lume|ei|por favor|pode|voce|vc|quero|queria|preciso)[, ]+)*(?:me ajud\w* (?:a |com o )?)?(?:me )?(?:(?:faz\w*|faca|realiz\w*)?\s*(?:o |meu )?log-?in|log(?:a|ar|ue|uei)|(?:entr\w*|acess\w*|conect\w*) (?:n?a |em |com a )?minha conta) (?:em |n[oa]s? |d[oae]s? |pel[oa] |com a minha conta n[oa] )(?:site d[oae] |pagina d[oae] )?(.+)$/;

/**
 * O pedido é entrar numa conta de um site que ele conhece? Em app é outra coisa (`null`); banco ele recusa.
 * Site desconhecido também é `null`: um achado na busca pode ser falso, e ali se digita senha. Pura.
 */
export function loginDe(pedido: string): Login | { falta: string } | null {
  const m = PEDE.exec(semAcento(pedido).replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "")); if (!m || /\b(?:app|aplicativo|programa)\b/.test(m[1]) || / e | depois |:/.test(m[1])) return null;
  const nome = m[1].replace(/(?:,? (?:(?:n|pel)o (?:site|navegador|chrome)|pra mim|para mim|por favor|ai|agora|la))+$/, "").replace(/^(?:o|a) /, "").trim();
  if (!nome || nome.split(" ").length > 4) return null;
  if (ehBanco(nome)) return { falta: "Em banco e pagamento eu não mexo. Entre você mesmo, que é mais seguro." };
  const pagina = PAGINAS[nomeDeSite(nome).replace(/com(?:br)?$/, "")];
  const url = pagina ?? siteConhecido(nome); return url ? { nome, url, direta: !!pagina } : null;
}

const USUARIO = /\b(?:e-?mail|usuario|user ?name|user|telefone|phone|login|nome de usuario|cpf|matricula)\b/;
const ENTRAR = /^(?:entrar|fazer login|log ?in|sign ?in|iniciar sessao|acessar|continuar|continue|proxim[ao]|avancar|next)$/;
const DESAFIO = /\bnao (?:sou|e) (?:um |e )?robo\b|captcha|\bverif\w+ (?:que |se )?(?:voce e|you are) (?:um )?(?:human|pessoa)|not a robot|codigo de (?:seguranca|verificacao|acesso)|(?:verification|security) code|duas etapas|two-factor|autenticador/;
export interface TelaDeLogin { senha: boolean; usuario: boolean; desafio: boolean; /** O botão de entrar, se há um só. */ entrar: Elemento | null }
/** O que esta tela tem de uma página de entrar. Pura. */
export function lerLogin(j: Janela): TelaDeLogin {
  const botoes = j.elementos.filter((e) => ["Button", "Hyperlink"].includes(e.tipo) && ENTRAR.test(semAcento(e.nome).trim())), b = botoes.filter((e) => e.tipo === "Button");
  return { senha: j.elementos.some((e) => e.senha), usuario: j.elementos.some((e) => ["Edit", "ComboBox"].includes(e.tipo) && !e.senha && USUARIO.test(semAcento(e.nome)) && !/pesquis|busca|search/.test(semAcento(e.nome))),
    desafio: DESAFIO.test(semAcento([...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].join(" | "))), entrar: b.length === 1 ? b[0] : botoes.length === 1 ? botoes[0] : null };
}
/** Endereço de quem ainda não entrou. Pura. */
export const enderecoDeLogin = (url: string): boolean => /\/(?:[\w-]+\/)*(?:log-?in|sign-?in|entrar|acesso|auth\w*|session\w*)\b|^https?:\/\/(?:accounts?|login|auth|sso)\./i.test(url);

const EMAIL = /[^\s@"]+@[^\s@"]+\.[a-z]{2,}/i;
/**
 * Depois que ele digitou com a própria mão: o que está nos campos (e um e-mail à vista) não vai para o
 * cérebro, nem escrito nem na foto. Devolve os lugares a cobrir.
 */
export function esconderDigitado(elementos: Elemento[]): number[][] {
  const cobrir: number[][] = [];
  for (const e of elementos) {
    const campo = ["Edit", "ComboBox"].includes(e.tipo), mail = EMAIL.test(e.nome) || EMAIL.test(e.valor ?? "");
    if (!campo && !mail) continue;
    if (mail) e.nome = e.nome.replace(EMAIL, "(e-mail dele)");
    if (e.valor) e.valor = "(ele preencheu)";
    cobrir.push([e.l, e.t, e.w, e.h]);
  }
  return cobrir;
}
