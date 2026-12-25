import { nomeDeSite, parecido, siteConhecido } from "../../actions/sites";
import { ehBanco } from "./cofre";
import { semAcento } from "./regras";
import type { Elemento, Janela } from "./tipos";

/** "Me ajuda a fazer login no Chess.com" (25/12): a página de entrar já aberta, e quem digita é ele. */
export interface Login { nome: string; url: string; /** Já é a página de usuário e senha. */ direta: boolean }

const PAGINAS: Record<string, string> = {
  chess: "https://www.chess.com/login", lichess: "https://lichess.org/login", github: "https://github.com/login", instagram: "https://www.instagram.com/accounts/login/", insta: "https://www.instagram.com/accounts/login/", discord: "https://discord.com/login",
  twitch: "https://www.twitch.tv/login", reddit: "https://www.reddit.com/login", facebook: "https://www.facebook.com/login", face: "https://www.facebook.com/login", roblox: "https://www.roblox.com/login", netflix: "https://www.netflix.com/login",
  steam: "https://store.steampowered.com/login/", spotify: "https://accounts.spotify.com/login", google: "https://accounts.google.com/", gmail: "https://accounts.google.com/",
};
const ANTES = "^(?:(?:lume|ei|mano|cara|ai|por favor|pfv|pode|poderia|consegue|voce|vc|eu|quero|queria|preciso|agora)[, ]+)*", AJUDA = "(?:(?:me )?ajud\\w* (?:eu |aqui )?(?:a |com o |com )?)?";
/** "Faz login", "loga", "entra na minha conta": o que é entrar, sem dizer onde. */
const ENTRA = "(?:me )?(?:(?:(?:(?:faz\\w*|faca|realiz\\w*) )?(?:o |meu )?(?:log-? ?in|loguin|sign ?in)|log(?:a|ar|ue|uei))(?: pra mim| para mim)?(?: (?:n?a |em |com a )?minha conta)?|(?:entr\\w*|acess\\w*|conect\\w*) (?:n?a |em |com a )?minha conta)";
const ONDE = "(?:em |n[oa]s? |d[oae]s? |pel[oa] |com a minha conta n[oa] )?(?:meu |minha )?(?:(?:site|pagina) (?:d[oae] )?)?";
const JEITOS = [
  new RegExp(`${ANTES}${AJUDA}${ENTRA} ${ONDE}(.+)$`), // "faz login no X"
  new RegExp(`${ANTES}${AJUDA}(?:entr\\w*|acess\\w*) (?:o |a )?${ONDE}(.+?) com (?:a )?minha conta$`), // "acessa o X com a minha conta"
  new RegExp(`${ANTES}(?:me )?ajud\\w* (?:eu )?(?:a )?(?:entrar|acessar) (?:em |n[oa] |o |a )(?!site |pagina )(.+)$`), // "me ajuda a entrar no X"; "no site X" é só abrir
  new RegExp(`${ANTES}(?:(?:abr\\w*|entr\\w*|acess\\w*|vai|va) (?:o |a )?|(?=n[oa] ))${ONDE}(.+?),? (?:(?:e|ai|depois) )*${AJUDA}${ENTRA}$`), // "abre o X e faz login"
];
const SOBRA = /(?:,? (?:(?:n|pel)o (?:site|navegador|chrome)|pra mim|para mim|por favor|pfv|ai|agora|la))+$/;
const BANCOS = ["nubank", "bradesco", "santander", "picpay", "mercadopago", "paypal", "binance", "sicoob", "sicredi"];

/** O nome que manda num endereço: "https://www.chess.com/login" → "chess". Pura. */
export function casaDe(url: string): string {
  const p = (/^(?:https?:\/\/)?([^/?#:]+)/i.exec(url)?.[1] ?? "").toLowerCase().replace(/^www\./, "").split(".");
  return p.length < 2 ? "" : p.slice(0, -1).filter((x) => !["com", "org", "gov", "net", "edu"].includes(x)).at(-1) ?? "";
}
/** Muito site deixa entrar pela conta de um destes: a página sai do site, e é assim mesmo. */
const PORTEIRO = /^(?:google|apple|facebook|microsoftonline|live)$/;
/** A página está em outro site, que não é o dele nem um dos que servem para entrar? Pura. */
export const foraDeCasa = (url: string, site: string): boolean => { const c = casaDe(url); return !!c && c !== casaDe(site) && !PORTEIRO.test(c); };

/**
 * O pedido é entrar numa conta de um site que ele conhece? Em app é outra coisa (`null`); banco ele recusa.
 * Site desconhecido também é `null`: um achado na busca pode ser falso, e ali se digita senha. Nome quase
 * igual ao de um conhecido ("chesss.com") é o conhecido, e não o endereço ao pé da letra. Pura.
 */
export function loginDe(pedido: string): Login | { falta: string } | null {
  const n = semAcento(pedido).replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(SOBRA, "");
  for (const r of JEITOS) {
    const nome = r.exec(n)?.[1].replace(SOBRA, "").trim() ?? "";
    if (!nome || nome.split(" ").length > 4 || /\b(?:app|aplicativo|programa)\b| e | depois |[:,]/.test(` ${nome} `)) continue;
    const ponto = /\.[a-z]{2,}(?:\/\S*)?$/.test(nome), curto = ponto ? casaDe(nome.split(" ").at(-1)!) : nomeDeSite(nome).replace(/com(?:br)?$/, "");
    if (ehBanco(nome) || /banco|bank/.test(curto) || BANCOS.some((b) => parecido(curto, b))) return { falta: "Em banco e pagamento eu não mexo. Entre você mesmo, que é mais seguro." };
    if (PAGINAS[curto]) return { nome, url: PAGINAS[curto], direta: true };
    const quase = Object.keys(PAGINAS).find((k) => parecido(curto, k));
    if (quase) return { nome: quase === "chess" ? "chess.com" : quase, url: PAGINAS[quase], direta: true };
    const url = siteConhecido(curto) ?? siteConhecido(nome); if (url) return { nome, url, direta: false };
  }
  return null;
}

const USUARIO = /\b(?:e-?mail|usuario|user ?name|user|telefone|phone|login|nome de usuario|cpf|matricula)\b/;
const ENTRAR = /^(?:entrar(?: (?:n?a )?(?:minha |sua )?conta| agora| com (?:e-?mail|senha))?|fazer login|logar|log ?in|sign ?in|(?:log|sign) in to .{2,30}|iniciar sessao|acessar(?: (?:a )?(?:minha |sua )?conta)?|continuar|continue|proxim[ao]|avancar|next)$/;
const NUMERO = "(?:\\d|seis|quatro|cinco|oito|six|four)";
const DESAFIO = new RegExp(["\\bnao (?:sou|e) (?:um |e )?robo\\b", "not a robot", "\\b(?:sou|i am) human", "\\bverif\\w+ (?:que |se )?(?:voce e|you are) (?:um )?(?:human|pessoa)", "(?:resolva|complete|solve|digite|preencha)[^|]{0,30}captcha",
  "codigo de (?:seguranca|verificacao|acesso|confirmacao)", "(?:verification|security|confirmation) code", `codigo (?:de )?${NUMERO}[ -]digitos`, `${NUMERO}[ -]digit code`, "codigo que (?:te )?enviamos", "duas etapas", "dois fatores", "two-(?:factor|step)", "autenticador", "authenticator"].join("|"));
/** Pode ser só um lembrete no alto da página de quem já entrou: conta quando a tela é quase só isso. */
const CONFIRA = /(?:confirm|verifi)\w* (?:o |a )?(?:seu|sua|your) (?:e-?mail|telefone|celular|phone|identidade|identity)|check your (?:e-?mail|phone)/;
/** "Este site é protegido pelo reCAPTCHA" fica no rodapé: não é para ele fazer nada. */
const RODAPE = /\b(?:protegid[oa]|protected|secured)\b[^|]{0,30}captcha/g;
const SEM_PAGINA = /\bsem (?:conexao|internet)\b|no internet|\berr_[a-z_]+|nao e possivel acessar|this site can.?t be reached|pagina nao (?:esta )?disponivel/;
export interface TelaDeLogin { senha: boolean; usuario: boolean; desafio: boolean; /** A página nem abriu. */ semPagina: boolean; entrar: Elemento | null }
/** O que esta tela tem de uma página de entrar. `entrar`: o botão logo abaixo dos campos. Pura. */
export function lerLogin(j: Janela): TelaDeLogin {
  const campos = j.elementos.filter((e) => ["Edit", "ComboBox"].includes(e.tipo)), senhas = j.elementos.filter((e) => e.senha), usuarios = campos.filter((e) => !e.senha && USUARIO.test(semAcento(e.nome)) && !/pesquis|busca|search/.test(semAcento(e.nome)));
  const botoes = j.elementos.filter((e) => ["Button", "Hyperlink"].includes(e.tipo) && ENTRAR.test(semAcento(e.nome).trim())), fundo = Math.max(...[...senhas, ...usuarios].map((e) => e.y));
  const abaixo = botoes.filter((e) => e.y >= fundo).sort((a, b) => Number(a.tipo !== "Button") - Number(b.tipo !== "Button") || a.y - b.y);
  const tudo = semAcento([...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].join(" | ")).replace(RODAPE, "");
  return { senha: senhas.length > 0, usuario: usuarios.length > 0, desafio: DESAFIO.test(tudo) || CONFIRA.test(tudo) && j.elementos.length < 12, semPagina: SEM_PAGINA.test(tudo), entrar: abaixo[0] ?? (botoes.length === 1 ? botoes[0] : null) };
}
const caminho = (url: string) => url.replace(/[?#].*$/, "");
/** Endereço de quem ainda não entrou. Pura. */
export const enderecoDeLogin = (url: string): boolean => /\/(?:[\w-]+\/)*(?:log-?in|sign-?in|entrar|acesso|auth\w*|session\w*)\b|^https?:\/\/(?:accounts?|login|auth|sso)\./i.test(caminho(url));
/** Endereço de código em duas etapas ou de conferência. Pura. */
export const enderecoDeDesafio = (url: string): boolean => /\/(?:challenge|checkpoint|two[-_]?(?:factor|step)\w*|2fa|mfa|otp|verify|verification|verificacao)\b/i.test(caminho(url).replace(/_/g, "-").replace(/two-(factor|step)-/i, "two-$1/"));

const EMAIL = /[^\s@"]+@[^\s@"]+\.[a-z]{2,}/i;
export const PREENCHIDO = "(preenchido)";
/**
 * Depois que ele digitou com a própria mão: o que está nos campos (e um e-mail à vista) não vai para o
 * cérebro, nem escrito nem na foto. O que o Lume mesmo escreveu (`meus`) pode. Devolve os lugares a cobrir.
 */
export function esconderDigitado(elementos: Elemento[], meus: readonly string[] = []): number[][] {
  const cobrir: number[][] = [];
  for (const e of elementos) {
    const campo = ["Edit", "ComboBox"].includes(e.tipo), mail = EMAIL.test(e.nome) || EMAIL.test(e.valor ?? "");
    if (!campo && !mail || e.valor && !e.senha && meus.includes(e.valor.trim())) continue;
    if (mail) e.nome = e.nome.replace(EMAIL, "(e-mail dele)");
    if (e.valor) e.valor = PREENCHIDO;
    cobrir.push([e.l, e.t, e.w, e.h]);
  }
  return cobrir;
}
