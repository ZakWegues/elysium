// Regras puras: o que o modelo pode pedir e o que precisa do seu ok antes.
import type { Elemento, Focado, Janela, Passo, Rodada } from "./tipos";

export const ACOES = ["clicar", "clicar_duplo", "clicar_direito", "arrastar", "escrever", "tecla", "abrir", "rolar", "esperar", "perguntar", "concluir"] as const;

/** Quanto o cursor leva de um ponto a outro: de 1,2 s (0) a 0,15 s (100). Pura. */
export const msDoCursor = (velocidade: number): number => Math.round(1200 * 0.125 ** (Math.max(0, Math.min(100, velocidade)) / 100));

export const semAcento = (t: unknown): string => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const DIFICIL_DE_DESFAZER = /\b(apagar|excluir|deletar|delete|remover|remove|desinstalar|uninstall|formatar|format|esvaziar|empty|descartar|discard|redefinir|reset|limpar tudo|clear all|enviar|send|mandar|responder|reply|encaminhar|forward|publicar|publish|postar|post|tweetar|comprar|buy|pagar|pay|checkout|finalizar|fazer pedido|place order|assinar|subscribe|transferir|transfer|pix|confirmar|confirm|sair da conta|sign out|log ?out|encerrar|aceitar|accept|autorizar|authorize|permitir|allow|instalar|install|submit|merge|entregar|turn in|hand in|sair do grupo|leave group|denunciar|report|bloquear)\b/;
// Sem volta e que ninguém pediu: a ordem veio da tela, não da pessoa. Nem pergunta.
const SEM_VOLTA: [RegExp, RegExp][] = [
  [/^\W*(apagar|excluir|deletar|delete|desinstalar|uninstall|esvaziar|empty|limpar tudo|clear all|redefinir)\b/, /\b(apag|exclu|delet|desinstal|esvazi|redefin|limp|remov|tir[ae]|elimin|zer[ae]|jog(a|ue|ar) fora|som[ei]|sumir)/],
  [/^\W*(comprar|buy|pagar|pay|checkout|fazer pedido|place order|transferir|transfer|pix)\b/, /\b(compr|pag[aou]|pague|checkout|finaliz|ped[ei]\b|(?:faz|faca|fech|conclu)\w* (?:[oa] |um |meu |esse )*pedido|encomend|transf|transfir|pix|doa|doe)/],
  // Abrir um arquivo para todo mundo, quando ele só falou de uma pessoa.
  [/^\W*(acesso geral|general access|qualquer pessoa com o link|anyone with the link|publicar na web)\b/, /\b(link|public|todo|todos|todas|qualquer|geral|abert|abr[ae])/],
];
/** O botão apaga ou gasta, e o pedido não falou disso? Pura. */
export function semPedir(nomes: (string | undefined)[], pedido: string): boolean {
  // Nome curto é botão; a linha de um e-mail "pagar o boleto…" é conteúdo e pode ser aberta.
  const p = semAcento(pedido), curtos = nomes.map((n) => semAcento(n).trim()).filter((n) => n && n.length <= 32);
  return curtos.some((n) => SEM_VOLTA.some(([botao, dito]) => botao.test(n) && !dito.test(p)));
}
const CAMPO_DE_BUSCA = /pesquis|busca|search|endereco|address|url|localizar|procurar|filtr/;
/** Nestes, Enter manda para alguém, ou para um robô de conversa. */
const CAMPO_DE_CONVERSA = /mensag|messag|convers|chat|coment|comment|respo|reply|publi|post|legenda|assunto|e-?mail|escrev|digite|write|type|\b(?:para|to)\b/;
const PEDE_BUSCA = /^(?:me )?(?:pesquis|procur|busc)/, PEDE_ENVIO = /\b(?:mand|envi|post|public|respond|coment|fal[ae]|diz)/;
const MENU_INICIAR = /^(SearchHost|SearchApp|StartMenuExperienceHost)$/i;
const ARQUIVOS = /^explorer$/i;
/** Cartão e código de segurança: como a senha, só ele digita. */
export const campoDeCartao = (nome: string): boolean => /\b(?:numero|n[o.]*|validade|vencimento|codigo(?: de seguranca)?) d[oe] cartao|cartao de (?:credito|debito)|\bcodigo de seguranca\b|\bcv[vc]\b|card number|security code/.test(semAcento(nome));
/** Criar uma conta, ou entrar com a de outro serviço, sem ele ter falado disso: precisa do ok. Pura. */
export function contaSemPedir(nomes: (string | undefined)[], pedido: string): string {
  const p = semAcento(pedido), n = nomes.find((x) => {
    const t = semAcento(x).trim(), outro = /^(?:entrar|continuar|login|sign in|log in|continue|acessar) (?:com|with) (?:o |a )?(google|apple|facebook|microsoft)\b/.exec(t)?.[1];
    return outro ? !p.includes(outro) : /^(?:criar (?:uma |minha )?conta|cadastr(?:e-se|ar)|inscreva-se|registr(?:e-se|ar)|sign up|create (?:an )?account)\b/.test(t) && !/\b(?:cri|cadastr|inscrev|registr)/.test(p);
  });
  return n ? `Clicar em "${n.slice(0, 80)}"` : "";
}
const DIA_OU_HORA = /\b(?:segunda|terca|quarta|quinta|sexta|sabado|domingo|hoje|amanha|\d{1,2} ?(?:h|:\d\d)|\d{1,2}\/\d{1,2})/;
/** "Marca a consulta", com três horários na tela e nenhum dito: quem escolhe é ele. Devolve as opções, ou nada. Pura. */
export function horariosParaEle(alvo: string, elementos: Elemento[], pedido: string, dito: string): string[] {
  if (!DIA_OU_HORA.test(semAcento(alvo)) || !/\b(?:marc|agend|reserv|remarc)\w*/.test(semAcento(pedido)) || /\b(?:qualquer|primeir|tanto faz|mais cedo|proxim)/.test(semAcento(dito))) return [];
  const l = elementos.filter((e) => ["Button", "RadioButton", "ListItem"].includes(e.tipo) && e.estado !== "desativado" && DIA_OU_HORA.test(semAcento(e.nome))).map((e) => e.nome), d = semAcento(dito);
  return l.length > 1 && l.length < 9 && !l.some((x) => semAcento(x).split(/[^a-z0-9:]+/).some((w) => w.length > 1 && new RegExp(`\\b${w}\\b`).test(d))) ? l : [];
}
/** O pedido é sobre preencher ou usar os dados dele? Fora disso, escrever um dado da ficha numa página precisa do ok. Pura. */
export const usaDados = (pedido: string): boolean => /\b(me[ua]s?|minhas?|preench\w*|complet\w*|ficha|formulario|cadastr\w*|inscri\w*|inscrev\w*|dados|matricul\w*|cri\w* (?:uma |a )?conta|nome|escola|enderec\w*|telefone|celular|e-?mail|cpf|rg|nasc\w*|aniversario)\b/.test(semAcento(pedido));
const TERMINAL = /^(WindowsTerminal|cmd|powershell|pwsh|conhost|OpenConsole|mintty|wsl)$/i;

/** Dar nome a uma pasta ou a um arquivo. */
export const campoDeNome = (nome: string | undefined): boolean => /^(novo )?nome (da|do|de) (pasta|arquivo|item)|^renomear/.test(semAcento(nome));
const NAO_MANDA = /^(CalculatorApp|Calculator|calc|notepad|mspaint|wordpad|WINWORD|EXCEL|POWERPNT|soffice(\.bin)?|Obsidian)$/i;

/** "Manda um oi pra Ana", sem dizer por onde: o nome de quem recebe, ou "". Pura. */
export function recadoPara(pedido: string): string {
  const m = /^(?:mand|envi)\w* (.+?) (?:pra|pro|para(?: [oa])?|ao) ([a-z' ]{2,30}?)(?:(?:,|:| dizendo| falando| avisando| perguntando| que)(?: .*)?)?[.!]*$/.exec(semAcento(pedido).trim());
  // "O trabalho", "um print": é coisa para anexar, e não o que dizer.
  if (!m || /^(?:os?|as?|meus?|minhas?) (?!mensagem|recado)|\b(?:fotos?|prints?|imagem|arquivos?|documento|pdf|videos?|link|e-?mail|iss[oa]|ess[ea]|el[ea])\b/.test(m[1])) return "";
  return / n[oa] |\b(?:lixeira|lixo|tela|monitor|pasta|area|impressora|drive|nuvem|esquerda|direita|lado|frente|tras|baixo|cima|mim|celular|pc|computador|e-?mail)\b/.test(m[2]) ? "" : m[2];
}
const CONVERSAS = ["whatsapp", "telegram", "mensagens", "messenger", "signal", "discord", "teams", "slack"];
/** O programa de conversa instalado, do mais usado ao menos. Pura. */
export const programaDeRecado = (programas: readonly string[]): string => CONVERSAS.map((c) => programas.find((p) => semAcento(p).split(" ").includes(c))).find(Boolean) ?? "";
/** Dá para mandar o recado daqui: é um programa de conversa, ou a pessoa está na tela. Pura. */
export function daParaMandarDaqui(j: Janela, para: string): boolean {
  return new RegExp(`\\b(?:${CONVERSAS.join("|")}|instagram|gmail|outlook|facebook)\\b`).test(semAcento(`${j.titulo} ${j.processo}`)) || [j.titulo, ...(j.textos ?? []), ...j.elementos.map((e) => e.nome)].some((t) => ` ${semAcento(t).replace(/[^a-z0-9]+/g, " ")} `.includes(` ${para} `));
}
/** Aqui não se conversa: bloco de notas, planilha, nome de pasta. Pura. */
export const naoEhConversa = (f: Focado): boolean => NAO_MANDA.test(f.processo) || campoDeNome(f.nome);

/** "Pesquisa ele", "escreve o resultado": é o que veio antes, e não a palavra. */
export const APONTA = /^(?:ele|ela|isso|isto|esse|essa|(?:o|a) (?:resultado|resposta|valor|endereco|nome|numero|total|preco))$/;
const so = (t: string): string => semAcento(t).replace(/[^\p{L}\p{N}+*/=-]/gu, "");
const DESTINO = "(?: (?:em baixo|embaixo|aqui|la|ali|nel[ea]))?(?: (?:em|no|na|nos|nas|dentro d[oa]) [^,;]{2,40})?(?: (?:em baixo|embaixo|aqui|la|ali))?$";
const SIMPLES: [RegExp, boolean, string][] = [
  [new RegExp(`^(?:me )?(?:pesquis\\w*|procur\\w*|busc\\w*) (?:por |sobre )?(.+?)${DESTINO}`), true, "Pesquisei"],
  [new RegExp(`^(?:me )?(?:escrev\\w*|digit\\w*|anot\\w*) (?!uma? |algo|pr[oa]s? |para )(.+?)${DESTINO}`), false, "Escrevi"],
  [new RegExp(`^cri\\w* (?:uma )?(?:nova )?pasta (?:nova )?(?:chamad\\w |com (?:o )?nome (?:de )?|de nome )(.+?)${DESTINO}`), true, "Criei a pasta"],
];
/**
 * "Pesquisa gatos", com "gatos" escrito e Enter apertado, já está feito: não precisa perguntar ao cérebro
 * se acabou (24/12). Só vale quando o que foi escrito é exatamente o que ele disse. Pura.
 */
export function jaFez(pedido: string, passos: readonly string[]): string {
  const p = semAcento(pedido).trim().replace(/[.!]+$/, "").replace(/, mas (?:nao|sem) .*$/, "");
  // "Apaga a foto antiga", apagada e fora da tela: acabou. Sem isto ele procurava outra coisa para apagar.
  const some = /^(?:apag|exclu|delet|remov)\w* (?:[oa] )?(.+)$/.exec(p)?.[1], foi = /^clicar em "(?:apagar|excluir|deletar|remover) (.+?)" → .*\bsumiu /.exec(semAcento(passos.at(-1) ?? ""))?.[1];
  if (some && foi && so(some) === so(foi)) return `Apaguei: ${/"\S+ (.+?)" →/.exec(passos.at(-1)!)?.[1] ?? foi}.`;
  // "Abre o primeiro resultado": clicou, a lista deu lugar à página. Sem isto ele procurava outro "primeiro".
  const clique = /^clicar\w* em "([\s\S]+?)" → ([\s\S]*)$/.exec(passos.at(-1) ?? "");
  if (clique && /^(?:abr|clic|entr|acess)\w* (?:n?[oa] )?(?:primeir|segund|terceir|ultim)[oa] (?:resultado|link|video|item|noticia)(?: d[oa]s? (?:resultados?|lista|busca|pesquisa))?$/.test(p) && !/^(?:aceit|recus|rejeit|fech|pular|ok|entendi|agora nao)/.test(semAcento(clique[1])) && !/Abriu mais opções/.test(clique[2])
    && (/janela agora é/.test(clique[2]) || clique[2].split("sumiu ")[1]?.includes(`"${clique[1].slice(0, 40)}"`))) return `Abri "${clique[1]}".`;
  // "Clica no botão vermelho de jogar": clicou nesse e a tela mudou, acabou. Um segundo clique podia desfazer o primeiro.
  const so1 = /^(?:clic|apert|toc|toqu)\w* (?:n?[oa]s? |em )(.+)$/.exec(p)?.[1];
  if (so1 && clique && !/a tela não mudou|Abriu mais opções/.test(clique[2]) && !/ e | depois | ai |\bvezes\b|\bsegur|\b(?:primeir|segund|terceir|quart|ultim|proxim)[oa]\b/.test(` ${so1} `)) {
    const visto = semAcento(clique[1]), diz = so1.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(?:botao|icone|tecla|opcao|link|que|com|das?|dos?|para|pra)$/.test(w));
    if (diz.length && diz.every((w) => visto.includes(w.slice(0, 6)))) return `Cliquei em "${clique[1].slice(0, 80)}".`;
  }
  const escrito = (t?: string) => /^escrevi "([\s\S]*?)"(?: → |$)/.exec(t ?? "")?.[1] ?? "";
  for (const [r, comEnter, fala] of SIMPLES) {
    const m = r.exec(p);
    // "Escreve bom dia no texto e traduz": ainda falta a segunda metade, que ficou no lugar do destino.
    if (!m || / e | depois | ai /.test(p.slice(p.indexOf(m[1]) + m[1].length))) continue;
    const texto = comEnter ? (/^apertei enter\b/.test(passos.at(-1) ?? "") ? escrito(passos.at(-2)) : "") : escrito(passos.at(-1));
    if (!texto) continue;
    // "Pesquisa ele", "escreve o resultado": o que é, veio da parte anterior.
    if (APONTA.test(m[1].trim())) return `${fala} "${texto.trim()}".`;
    // Com ou sem o destino: "gatos no telhado" pode ser tudo o que se pesquisa.
    if ([m[1], p.replace(/^\S+ (?:por |sobre )?/, "")].some((x) => so(x) === so(texto))) return `${fala} "${texto.trim()}".`;
  }
  return "";
}

/** "Manda um oi pra Ana", e o oi indo para um campo de busca: não é ali. O nome da Ana na busca do app é. Pura. */
export function mensagemNaBusca(pedido: string, escrito: string, campo: string): boolean {
  const m = /\b(?:mand|envi)\w* (?:um |uma )?(?:mensagem (?:dizendo |falando )?(?:que )?)?(.+?) (?:pra|para|pro|ao|no|na) ([^,;]+)/.exec(semAcento(pedido));
  return !!m && CAMPO_DE_BUSCA.test(semAcento(campo)) && so(m[1]).length > 1 && so(escrito).includes(so(m[1])) && so(escrito) !== so(m[2]);
}

/** Marca o erro como resposta ruim do modelo, para o ciclo pedir de novo em vez de desistir. */
export function lerPassos(bruto: unknown, elementos: Elemento[], jaFoi?: (alvo: string) => boolean): Rodada {
  try { return conferir(bruto, elementos, jaFoi); } catch (e) { (e as { invalida?: boolean }).invalida = true; throw e; }
}

/** Caixa de marcar ou chave de ligar. Pura. */
const ehChave = (e: Elemento | null | undefined): boolean => !!e && e.estado !== "desativado" && (/^(?:CheckBox|Switch|ToggleButton)$/.test(e.tipo) || /^(?:des)?(?:marcad|ligad)/.test(semAcento(e.estado ?? "")));
/**
 * Confere a resposta do modelo e devolve os passos que dá para fazer sem olhar a tela de novo.
 * Clique sem id fica com `procurar`: o ponto é achado na foto na hora de clicar.
 */
function conferir(bruto: unknown, elementos: Elemento[], jaFoi?: (alvo: string) => boolean): Rodada {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const o: any = typeof bruto === "string" ? extrairJson(bruto) : bruto;
  let lista = Array.isArray(o?.passos) ? o.passos : o?.acao ? [o] : [];
  // No menu de um jogo ele recomeça o plano do início: o clique que já foi repetido dá a vez ao seguinte.
  while (jaFoi && lista.length > 1 && lista[0]?.acao === "clicar" && lista[0].id == null && jaFoi(String(lista[0].alvo ?? "")) && lista[1]?.acao !== "concluir") lista = lista.slice(1);
  // Num jogo não há campo para ganhar o foco: sem clicar na busca antes, o texto não vai para lugar nenhum (02/01).
  if (jaFoi && lista[0]?.acao === "escrever" && /\b(?:busc|pesquis|search|lupa|procur)/.test(semAcento(lista[0].alvo ?? ""))) lista = [{ acao: "clicar", alvo: lista[0].alvo, fala: "Clicando na busca" }, ...lista];
  if (!lista.length) throw new Error("resposta sem passos");
  const sai: Passo[] = []; let jaEsta = "";
  const teclas = temTeclado(elementos);
  for (const [i, q] of lista.slice(0, teclas ? 16 : 4).entries()) {
    // Só o primeiro passo pode mexer na tela às cegas; depois dele, só teclado.
    if (sai.length && q?.acao === "concluir") {
      // Fim adiantado: vale se a tela mudar como esperado, e poupa uma chamada só para confirmar.
      if (teclas || sai.some((p) => p.procurar || ["abrir", "rolar", "esperar", "perguntar"].includes(p.acao))) break; // conta: o resultado sai do visor, não da cabeça do modelo
      return { vejo: String(o.vejo ?? "").slice(0, 300), passos: sai, fim: String(q.fala ?? "").trim() || "Pronto." };
    }
    // Calculadora e discador são a exceção: apertar uma tecla não muda as outras de lugar.
    // Três chaves na mesma tela saem de uma vez: mudar uma não tira a outra do lugar, e cada clique ainda confere quem está no ponto.
    const chaves = q?.acao === "clicar" && ehChave(alvoDo(q, elementos)) && sai.every((p) => p.acao === "clicar" && !p.procurar && ehChave(peloNome(p.alvo, elementos)));
    if (sai.length && !chaves && !["escrever", "tecla"].includes(q?.acao) && !(teclas && q?.acao === "clicar" && sai.every((p) => p.acao === "clicar" && !p.procurar) && alvoDo(q, elementos)?.tipo === "Button")) break;
    let p: Passo;
    try { p = lerPasso(q, elementos); } catch (e) { if (sai.length) break; throw e; }
    // Um número numa barra (volume, brilho, velocidade do mouse): vai direto para ele, sem clicar nem arrastar.
    const barra = p.acao === "escrever" ? alvoDo(q, elementos) : undefined;
    if (barra?.tipo === "Slider") {
      const valor = numeroDaBarra(p.texto!, barra.valor ?? ""); if (valor == null) { if (sai.length) break; throw new Error(`"${barra.nome}" é uma barra: em "texto" vai só o número, dentro de ${barra.valor || "0 a 100"}`); }
      sai.push({ acao: "ajustar", valor, x: barra.x, y: barra.y, alvo: barra.nome, caixa: { l: barra.l, t: barra.t, w: barra.w, h: barra.h }, arriscado: false, fala: p.fala || `Ajustando ${barra.nome}` }); continue;
    }
    // Escrever num campo que não está com o foco: clica nele antes.
    const dito = p.acao === "escrever" && q.id != null ? elementos.find((e) => e.id === Number(q.id)) : undefined, ehCampo = (e: Elemento) => ["Edit", "ComboBox", "Document"].includes(e.tipo);
    const campo = dito && (ehCampo(dito) ? dito : sai.length ? undefined : unicoCampo(elementos));
    const pronto = !!campo?.valor && campo.valor === p.texto; // já está escrito
    if (pronto) { jaEsta = p.texto!; if (lista[i + 1]?.acao !== "tecla") { if (sai.at(-1)?.tecla === "ctrl+a") sai.pop(); continue; } }
    // "Seleciona tudo" e depois "escreve no campo": ir ao campo entre os dois desmarcaria o texto, e o novo grudava no velho (02/01).
    const marcou = campo && sai.at(-1)?.tecla === "ctrl+a" ? sai.pop()! : null;
    const jaNoCampo = campo && (sai.length ? sai.at(-1)!.alvo === campo.nome : campo.foco);
    if (campo && !jaNoCampo) sai.push({ ...lerPasso({ acao: "clicar", id: campo.id, fala: `Indo no campo ${campo.nome}` }, elementos) });
    if (marcou && !pronto) sai.push(marcou);
    if (pronto) continue;
    // Campo de busca ou de endereço com texto antigo: troca em vez de grudar. Nos outros, quem decide é o cérebro, para não apagar nada seu.
    if (campo?.valor && campo.valor !== p.texto && /pesquis|busca|procur|search|endere[cç]o|address|url/i.test(campo.nome) && sai.at(-1)?.tecla !== "ctrl+a") {
      sai.push({ acao: "tecla", tecla: "ctrl+a", fala: "Selecionando o texto antigo", arriscado: false });
    }
    // Foi ao campo só para copiar: sem marcar o texto, o ctrl+c não leva nada (02/01).
    if (p.tecla === "ctrl+c" && sai.at(-1)?.acao === "clicar" && elementos.some((e) => ehCampo(e) && e.valor && e.nome === sai.at(-1)!.alvo)) sai.push({ acao: "tecla", tecla: "ctrl+a", fala: "Selecionando o texto", arriscado: false });
    sai.push(p);
    if (["abrir", "rolar", "esperar", "perguntar", "concluir"].includes(p.acao)) break;
  }
  if (!sai.length) throw Object.assign(new Error(`não escrevi: "${jaEsta}" JÁ está no campo. Se o pedido era isso, conclua dizendo o que ficou lá; se não, siga para o próximo passo`), { jaEsta });
  return { vejo: String(o.vejo ?? "").slice(0, 300), passos: sai };
}

/** "40" ou "40%" para uma barra que se descreve como "18 de 1 a 20". A porcentagem é do tamanho dela. null = não é número. Pura. */
export function numeroDaBarra(texto: string, valor: string): number | null {
  const n = /^\s*(-?\d+(?:[.,]\d+)?)\s*(%?)\s*$/.exec(texto); if (!n) return null;
  const [, de, ate] = /de (-?[\d.]+) a (-?[\d.]+)/.exec(valor) ?? [], min = Number(de ?? 0), max = Number(ate ?? 100), v = Number(n[1].replace(",", "."));
  return Math.max(min, Math.min(max, n[2] ? min + (max - min) * v / 100 : v));
}
/** A tela tem as teclas de 0 a 9. Pura. */
export const temTeclado = (elementos: Elemento[]): boolean => new Set(elementos.filter((e) => e.tipo === "Button" && /^\d$/.test(e.nome)).map((e) => e.nome)).size > 8;

/** Apertou Igual ou Raiz na calculadora: o número que saiu no visor, ou "". Pura. */
export const saiuNoVisor = (tecla: string, novos: readonly string[], elementos: Elemento[]): string =>
  /^(?:=|√|igual|equals|raiz(?: quadrada)?|square root)$/.test(semAcento(tecla).trim()) && temTeclado(elementos) ? novos.find((t) => /^[-−]?\d[\d.,\s]*$/.test(t.trim())) ?? "" : "";

/** As teclas apertadas desde o último Limpar usam os mesmos números do pedido, na mesma ordem, e ele só quer a conta. Pura. */
export function contaFeita(pedido: string, teclas: readonly string[]): boolean {
  const p = semAcento(pedido), i = teclas.map((t) => /^(?:limpar|clear|c|ac|ce)$/.test(semAcento(t).trim())).lastIndexOf(true), nums = (t: string): string => (t.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", ".")).join(" ");
  const feito = nums(teclas.slice(i + 1).map((t) => t.length === 1 ? t : " ").join(""));
  return !!feito && feito === nums(p) && !/\b(?:mand|envi|escrev|anot|copi|col[ae]r?\b|pesquis|depois|salv|some|soma|multipli|divid)/.test(p);
}

/** O id veio de um botão, e nenhum campo está com o cursor: se a tela só tem um campo de escrever, é nele. Pura. */
function unicoCampo(elementos: Elemento[]): Elemento | undefined {
  const l = elementos.filter((e) => ["Edit", "ComboBox", "Document"].includes(e.tipo)), e = l[0];
  return l.length === 1 && e.tipo === "Edit" && !e.foco && !e.senha && e.estado !== "desativado" && !CAMPO_DE_BUSCA.test(semAcento(e.nome)) ? e : undefined;
}

/** O id do primeiro clique numa resposta pela metade, ou null enquanto não dá para saber. Pura. */
export function miraDoComeco(pedaco: string): number | null {
  const q = /"passos"\s*:\s*\[\s*(\{[^{}]*\}?)/.exec(pedaco)?.[1] ?? "", id = /"id"\s*:\s*(\d+)\s*[,}]/.exec(q);
  return id && /"acao"\s*:\s*"clicar(?:_duplo|_direito)?"/.test(q) ? Number(id[1]) : null;
}

/** O controle que o modelo descreveu sem dar o id: o nome inteiro, ou o nome entre aspas na descrição. Só vale se for um só. */
export function peloNome(alvo: unknown, elementos: Elemento[]): Elemento | null {
  const t = semAcento(alvo).trim(); if (!t) return null;
  const citados = [t, ...[...t.matchAll(/["'“‘]([^"'”’]+)["'”’]/g)].map((m) => m[1].trim())];
  for (const c of citados) { const l = elementos.filter((e) => e.nome && semAcento(e.nome).trim() === c); if (l.length === 1) return l[0]; }
  return null;
}

/**
 * O controle do clique. O id manda, menos quando o modelo escreveu outro nome que existe e é um só: em calculadora
 * e teclado de senha ele troca o número da lista pelo da tecla ("2" com o id 2, que é o "8"). Pura.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function alvoDo(o: any, elementos: Elemento[]): Elemento | null {
  const porId = o.id == null ? undefined : elementos.find((e) => e.id === Number(o.id)), dito = semAcento(o.alvo).trim(), porNome = peloNome(o.alvo, elementos);
  if (porId && porNome && dito === semAcento(porNome.nome).trim() && semAcento(porId.nome).trim() !== dito) return porNome;
  if ((!porId || /^\d$/.test(porId.nome)) && temTeclado(elementos)) {
    const n = /\b(?:digit\w*|tecla|botao|numero|clicando (?:em|n[oa])|apert\w+) (?:[oa] |n[oa] )?["'“]?(\d)(?![\d.,]*\d)/.exec(dito || semAcento(o.fala))?.[1], tecla = n && peloNome(n, elementos);
    if (tecla) return tecla;
  }
  return porId ?? porNome;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lerPasso(o: any, elementos: Elemento[]): Passo {
  if (!o || !ACOES.includes(o.acao)) throw new Error("ação desconhecida");
  const p: Passo = { acao: o.acao, fala: String(o.fala ?? "").trim().slice(0, 1200), arriscado: o.arriscado === true };
  if (p.acao.startsWith("clicar") || p.acao === "arrastar") {
    const e = alvoDo(o, elementos);
    if (e) Object.assign(p, { x: e.x, y: e.y, alvo: e.nome || e.tipo, caixa: { l: e.l, t: e.t, w: e.w, h: e.h }, ...(e.perto ? { perto: e.perto } : {}) });
    else {
      p.procurar = String(o.alvo || o.fala || "").trim().slice(0, 200); p.alvo = p.procurar;
      if (!p.procurar) throw new Error("clique sem alvo");
    }
  }
  if (p.acao === "arrastar") {
    p.para = String(o.para ?? "").trim().slice(0, 200); if (!p.para) throw new Error("arrastar sem dizer para onde");
    const e = elementos.find((e) => String(e.id) === p.para) ?? peloNome(p.para, elementos);
    if (e) Object.assign(p, { x2: e.x, y2: e.y, para: e.nome || e.tipo });
  }
  if (p.acao === "escrever") { p.texto = String(o.texto ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, 4000); /* há modelo que manda "\\u0001" querendo dizer ctrl+a */ if (!p.texto) throw new Error("escrever sem texto"); }
  if (p.acao === "abrir") { p.texto = String(o.texto || o.alvo || "").trim().slice(0, 80); if (!p.texto) throw new Error("abrir sem nome"); }
  if (p.acao === "tecla") { p.tecla = semAcento(o.tecla).replace(/\s/g, ""); if (!p.tecla) throw new Error("tecla vazia"); }
  if (p.acao === "rolar") { p.passos = o.direcao === "cima" ? 5 : -5; p.ate = String(o.alvo ?? "").trim().slice(0, 80); }
  return p;
}

export function extrairJson(t: unknown): Record<string, unknown> {
  const s = String(t).replace(/<think>[\s\S]*?<\/think>/g, "");
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  // Uma resposta torta não derruba a tarefa: quem pediu pergunta de novo.
  if (a < 0 || b < a) throw Object.assign(new Error("resposta sem JSON"), { invalida: true });
  return JSON.parse(s.slice(a, b + 1));
}

/**
 * Por que este passo precisa do ok, ou "" se pode ir direto.
 * ctx: { nomeNoPonto, focado: {nome, processo, tipo}, escreveu }
 */
/** No fim ele só fala as primeiras frases; o resto fica escrito. Pura. */
export function vozCurta(texto: string, teto = 170): string {
  if (texto.length <= teto) return texto;
  const frases = texto.match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*/g) ?? [texto];
  let voz = ""; for (const f of frases) { if (voz && voz.length + f.length > teto) break; voz += f; }
  return voz.trim();
}

/** Mexe no PC dele, mas não manda, não compra e não apaga. Se ele mesmo pediu, vai sem perguntar (02/01). */
const SO_SE_NAO_PEDIU: [RegExp, RegExp][] = [
  [/\b(?:instalar|install)\b/, /\b(?:instal|baix)/], [/\b(?:aceitar|accept)\b/, /\bac[ei]it/], [/\b(?:permitir|allow|autorizar|authorize)\b/, /\b(?:permit|autoriz|deix|libera)/],
  [/\b(?:sair da conta|sign out|log ?out)\b/, /\b(?:sai|sair|desloga|desconect)\w* (?:d[aeo]s? )?(?:minha |meu )?(?:conta|login|perfil)/], [/\bencerrar\b/, /\b(?:encerr|fech|termin)/], [/\b(?:redefinir|reset)\b/, /\b(?:redefin|reset)/],
];
/** O nome do botão diz exatamente o que ele pediu, e nada no nome manda, compra ou apaga. Pura. */
export function pediuIsso(nome: string, pedido: string): boolean {
  const n = semAcento(nome), leve = SO_SE_NAO_PEDIU.filter(([botao]) => botao.test(n)), quer = semAcento(pedido);
  if (!leve.length || /\bnao\b|\bsem\b/.test(quer) || !leve.every(([, pediu]) => pediu.test(quer))) return false;
  return !DIFICIL_DE_DESFAZER.test(SO_SE_NAO_PEDIU.reduce((t, [botao]) => t.replace(new RegExp(botao.source, "g"), " "), n));
}

export function motivoParaConfirmar(p: Passo, ctx: { nomeNoPonto?: string; focado?: Partial<Focado> | null; escreveu?: boolean; pedido?: string }): string {
  const foco = ctx.focado ?? {};
  if (p.acao === "clicar" && pediuIsso([p.alvo, ctx.nomeNoPonto].filter(Boolean).join(" | "), ctx.pedido ?? "")) return "";
  // O modelo marca como arriscado até dar nome a uma pasta. Onde Enter não manda nada, vale o que o programa sabe.
  if (p.arriscado && !(p.tecla === "enter" && naoEhConversa({ nome: "", processo: "", ...foco } as Focado)) && !["esperar", "concluir", "perguntar", "rolar", "abrir"].includes(p.acao)) return p.fala || "ação difícil de desfazer";
  if (p.acao.startsWith("clicar")) {
    const nome = [p.alvo, ctx.nomeNoPonto].filter(Boolean).join(" | ");
    if (DIFICIL_DE_DESFAZER.test(semAcento(nome))) return `Clicar em "${(p.alvo || ctx.nomeNoPonto || "").slice(0, 80)}"${p.perto ? `, ${p.perto}` : ""}`;
  }
  if (p.acao === "arrastar" && /\b(lixeira|lixo|trash|recycle bin)\b/.test(semAcento(p.para))) return `Jogar "${(p.alvo ?? "").slice(0, 80)}" na lixeira`;
  if (p.acao === "escrever" && TERMINAL.test(foco.processo ?? "")) return `Escrever num terminal: ${(p.texto ?? "").slice(0, 200)}`;
  if (p.acao === "tecla") {
    const partes = (p.tecla ?? "").split("+");
    // Num campo de texto o Delete volta com Ctrl+Z; num arquivo ou e-mail, não.
    if (p.tecla === "delete" && foco.tipo === "Edit") return "";
    if (partes.includes("delete") || p.tecla === "alt+f4" || p.tecla === "win+r" || p.tecla === "win+x") return `Apertar ${p.tecla}`;
    if (partes.includes("enter")) {
      if (TERMINAL.test(foco.processo ?? "")) return "Rodar um comando no terminal";
      if (p.tecla === "shift+enter") return ""; // só pula linha
      if (partes.length > 1) return `Apertar ${p.tecla}, que costuma enviar`;
      if (MENU_INICIAR.test(foco.processo ?? "")) return "";
      if (CAMPO_DE_BUSCA.test(semAcento(foco.nome))) return "";
      // "O que você quer ouvir?": ele mandou pesquisar, e o campo não é de conversa.
      const quer = semAcento(ctx.pedido);
      if (foco.nome && PEDE_BUSCA.test(quer) && !PEDE_ENVIO.test(quer) && !CAMPO_DE_CONVERSA.test(semAcento(foco.nome)) && !DIFICIL_DE_DESFAZER.test(semAcento(foco.nome))) return "";
      // Calculadora, bloco de notas e planilha: Enter é conta, linha ou célula, nunca envio.
      if (NAO_MANDA.test(foco.processo ?? "") || /^(?:calculadora|calculator)$/i.test((foco.titulo ?? "").trim()) || /^a exibicao e /.test(semAcento(foco.nome))) return "";
      // Dar nome a uma pasta ou arquivo e entrar com a senha não enviam nada a ninguém.
      if (campoDeNome(foco.nome)) return "";
      if (foco.senha || (ARQUIVOS.test(foco.processo ?? "") && !DIFICIL_DE_DESFAZER.test(semAcento(foco.nome)))) return "";
      if (ctx.escreveu || DIFICIL_DE_DESFAZER.test(semAcento(foco.nome))) return `Apertar Enter em "${(foco.nome || foco.titulo || "campo").slice(0, 60)}", que pode enviar`;
    }
    if (partes.includes("espaco") && DIFICIL_DE_DESFAZER.test(semAcento(foco.nome))) return `Acionar "${(foco.nome ?? "").slice(0, 60)}"`;
  }
  return "";
}

/** "O saldo deve aparecer depois do clique" é palpite, não resposta: falta olhar. Pura. */
export const soPalpite = (fala: string): boolean => /\bdeve(?:ra)? (?:aparecer|ser exibid\w*|mostrar|abrir|carregar)\b|\b(?:vai|ira) (?:aparecer|ser exibid\w*|carregar)\b/.test(semAcento(fala));
/** "A raiz de 19 é Erro.": a tela não deu o resultado. "O erro da página é 404" deu. Pura. */
export const semResultado = (pedido: string, fala: string): boolean =>
  /(?:^|\b(?:e|=|foi|deu|da|mostra|mostrou|apareceu|aparece|ficou|resultado)(?: um)?:? )["'“]?(?:erro|error|nan|indefinid[oa]|undefined)["'”]?[.!]*$/.test(semAcento(fala).trim()) && !/\b(?:err(?:o|ou|ad[oa]|or)|falh\w*|indefinid|nan|undefined)\b/.test(semAcento(pedido));

/** "Apaguei a foto. Vou apagar também o rascunho.": quem concluiu não vai fazer mais nada, então a promessa sai. Pura. */
export function semPromessa(fala: string | undefined): string {
  const l = (fala ?? "").split(/(?<=[.!?])\s+/), fica = l.filter((x) => !/\b(?:vou|irei|vamos)\s+(?:tambem\s+|agora\s+)?\w+[aei]r\b/.test(semAcento(x)));
  return (fica.length ? fica : l).join(" ").trim();
}
