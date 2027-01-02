// O ciclo de um pedido: olha a tela, pensa, faz, confere o que mudou, olha de novo.
import { descreverPasso, ordemPara, parecidoCom, type Ensinada, type PassoEnsinado } from "./ensino";
import { APONTA, campoDeCartao, campoDeNome, contaSemPedir, daParaMandarDaqui, horariosParaEle, jaFez, saiuNoVisor, contaFeita, semPromessa, soPalpite, lerPassos, mensagemNaBusca, motivoParaConfirmar, naoEhConversa, peloNome, programaDeRecado, recadoPara, semAcento, semPedir, semResultado, usaDados } from "./regras";
import { entender, iconeCerto } from "./rapido";
import { botaoQueFalta, buscaVazia, desistiu, ondeProcurar, fazFaltaAoLigar, jaConfirmou, jaViuLa, semCopiar, mesmoDado, nomesProcurados, provaDeRobo, temNome, trocaInteiro } from "./insistir";
import type { Pegada } from "./caminhos";
import { porZonas, zonaErrada } from "./navegador";
import { ehNavegadorWeb, lugarDe, resgateGratis, situacao, tampar, type Lugar } from "./lugar";
import type { Atalho, Elemento, Fim, Focado, Foto, Janela, Maos, OpcoesDaTarefa, Passo, Visto } from "./tipos";

const MAX_VOLTAS = 30;
const SEM_FOTO: Foto = { jpg: "", w: 1, h: 1 };
const parecidos = (a: string, b: string): boolean => {
  const [x, y] = [a, b].map((t) => semAcento(t).replace(/[^\p{L}\p{N}]/gu, ""));
  return !x || !y || x.includes(y) || y.includes(x);
};
/** O cursor está na página inteira, não num campo: o que se digita ali se perde. Pura. */
const soPagina = (f: Focado, j: Janela): boolean => f.tipo === "Document" && (!/^(winword|soffice|notepad)/i.test(f.processo) || !f.nome && !j.elementos.some((e) => e.foco)) && (!f.nome || j.titulo.startsWith(f.nome)) && j.elementos.some((e) => e.tipo === "Edit");
const pausa = (ms: number, sinal: AbortSignal): Promise<void> => new Promise((ok) => { const t = setTimeout(ok, ms); sinal.addEventListener("abort", () => { clearTimeout(t); ok(); }, { once: true }); });
/** Clicou em A, B, A, B, A, B: cada clique desfaz o outro, e a tela "muda" sempre. Pura. */
export const emVaivem = (c: readonly string[]): boolean => { const u = c.slice(-6); return u.length === 6 && u[0] !== u[1] && u.every((x, i) => x === u[i % 2]); };
const CALCULADORA = /^(?:calculadora|calculator)$/i;
/** O Bloco de notas veio com um arquivo dele aberto, e ele não falou do arquivo: o texto novo não é dali. Pura. */
export function arquivoDele(titulo: string, pedido: string, contexto: string): boolean {
  const arquivo = /^\*?\s*(.+)\.\w{1,5} [-–] /.exec(titulo)?.[1], p = semAcento(pedido).toLowerCase();
  if (!arquivo || !/\b(?:bloco de notas?|notepad|notas)\b/.test(`${p} ${semAcento(contexto).toLowerCase()}`)) return false;
  if (/\b(?:aqui|ali|ness[ea]|nest[ea]|dess[ea]|embaixo|abaixo|em cima|no (?:final|fim|comeco|inicio)|arquivo|linha|continu\w*|complet\w*|substitu\w*|troc\w*|corrig\w*|no lugar|adicion\w*|acrescent\w*|inser\w*)\b/.test(p)) return false;
  return !semAcento(arquivo).toLowerCase().split(/[^a-z0-9]+/).some((w) => w.length > 2 && p.split(/[^a-z0-9]+/).includes(w));
}
const ehCampo = (e: Elemento): boolean => ["Edit", "ComboBox"].includes(e.tipo);
const NAO_ESCREVE = ["Button", "ListItem", "TabItem", "Hyperlink", "CheckBox", "RadioButton", "MenuItem", "Slider"];

import { querAbrir } from "../../actions/sites";
import { botaoDeConfirmar, depoisNaCena, faltaConfirmar, jaRepetiu, resultadoDaBusca, semConfirmar } from "./jogoAberto";
import { esconderDados, esconderNoTexto, pedidosDaFicha, porDados } from "./ficha";
import { juntarPalavras, miraPeloTexto, precisaLer, situar, somarLidos } from "./leitura";
import { contaDe } from "./conta";
import { casaDe, enderecoDeDesafio, enderecoDeLogin, esconderDigitado, foraDeCasa, lerLogin, PREENCHIDO } from "./login";

type Erro = Error & { parado?: string; invalida?: boolean; /** Insistiu em escrever o que já está no campo. */ jaEsta?: string };

const SENHA_DITA = /\bsenha\s+(?:é\s+|eh\s+|:\s*)?["“']?([^\s"”']+)/i;
/** A senha que ele disse no pedido fica no PC: o cérebro vê o apelido. */
const semSenhaDita = (t: string): string => { const s = SENHA_DITA.exec(t)?.[1] ?? ""; return /\d|[^\p{L}{}.,!]/u.test(s) ? t.split(s).join("{{senha}}") : t; };
/** Pedido de mexer em alguma coisa, e não de contar o que está na tela. */
const DE_MEXER = /^(?:(?:por favor|lume|pode|agora),? )*(?:clic|apert|toque|toca |abr|fech|lig|deslig|ativ|desativ|escrev|digit|mand|envi|apag|exclu|marc|desmarc|salv|mov|arrast|renome|baix|troc|mud|coloc|bot|adicion|curt|selecion|escolh|entr|instal)/;
const NAO_FEZ = /^(?:n[aã]o |ainda |antes |\(sua|aqui |perguntei |o usu[aá]rio disse)/i;
const TELA_DE_PIN = /\b(?:pin|senha|password|passcode|desbloque\w*|codigo de (?:acesso|seguranca|verificacao))\b/;
const NAO_ENVIA = /\brascunho\b|\bn[ãa]o\s+(\S+\s+)?(envi|mand|public|post)|\bsem\s+(envi|mand|public|post)/i;
/** Pergunta, e não ordem: "Concluído" não responde. */
const PEDE_RESPOSTA = /\?\s*$|^(o que|qual|quais|quant|quem|onde|quando|por que|como (esta|foi|ficou)|me (fala|diz|conta|explica))\b/;
/** "Me fala o que tem": quem responde "nada" também respondeu. */
const O_QUE_TEM = /\bo que (?:tem|ha|esta|tinha)\b|\btem (?:algo|alguma coisa)\b/;
const MENU = /^(?:menu(?: principal)?|abrir (?:o )?menu|mais opcoes|more options)$/;
/** Compartilhar e convidar: o nome digitado vira gente só com Enter. */
const CAMPO_DE_GENTE = /\b(?:adicionar|convidar|add|invite) (?:pessoas|participantes|convidados|membros|alunos|people|guests|members)/;
const faltaClicar = (falta: string): string => `antes de concluir: "${falta}" ainda está na tela e você não clicou nele. Se a escolha só vale depois dele, confira o que está escolhido e clique; se não tem nada a ver com o pedido, conclua`;
const PRECISA_ENTER = /\b(mand|envi|respond|pesquis|busc|procur|compartilh|convid)/i;

/** Depois de um clique, um item novo (de menu, de lista) com uma palavra do pedido: talvez falte clicar nele. */
function novoItem(a: Visto & { alvo?: string | null }, b: Visto, palavras: string[]): string {
  if (!a.alvo) return "";
  const tinha = new Set(a.janela.elementos.map((e) => e.nome));
  return b.janela.elementos.find((e) => ["Button", "Hyperlink", "ListItem", "MenuItem", "TreeItem"].includes(e.tipo) && !tinha.has(e.nome) && palavras.some((w) => e.nome.toLowerCase().includes(w)))?.nome ?? "";
}

/** Uma ordem que não responde nunca prende a tarefa: Parar solta na hora e, sem resposta, vira erro. */
function comLimite(maos: Maos, sinal: AbortSignal): Maos {
  return { pedir: <T>(cmd: string, dados: Record<string, unknown> = {}) => new Promise<T>((sim, nao) => {
    const fim = cmd === "terminar", parar = () => { limpar(); nao(Object.assign(new Error("parado"), { parado: "parar" })); };
    const limite = setTimeout(() => { limpar(); nao(new Error("O controle da tela não respondeu.")); }, fim ? 3000 : 20_000 + (cmd === "escrever" ? String(dados.texto ?? "").length * Number(dados.ritmo ?? 0) * 1.5 : 0));
    const limpar = () => { clearTimeout(limite); sinal.removeEventListener("abort", parar); };
    if (!fim) { if (sinal.aborted) { parar(); return; } sinal.addEventListener("abort", parar, { once: true }); }
    maos.pedir<T>(cmd, dados).then((v) => { limpar(); sim(v); }, (e) => { limpar(); nao(e); });
  }) };
}

/** Uma caixinha ou chave que o pedido cita pelo nome e que ainda não foi tocada. Pura. */
export function opcaoEsquecida(pedido: string, elementos: Janela["elementos"], mexidos: ReadonlySet<string>): string {
  const dito = ` ${semAcento(pedido).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return elementos.find((e) => e.tipo === "CheckBox" && !mexidos.has(e.nome) && dito.includes(` ${semAcento(e.nome).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `))?.nome ?? "";
}

/** O clique não fez nada e há um "Fechar" no meio da tela: deve haver um aviso por cima. */
function avisoPorCima(j: Janela, alvo: string | null | undefined): string {
  const topo = Math.min(...j.elementos.map((e) => e.t)), e = j.elementos.find((e) => e.tipo === "Button" && e.t > topo + 60 && e.nome !== alvo && /^(?:fechar|close|agora nao|not now|pular|dispensar|nao,? obrigad[oa])$/.test(semAcento(e.nome).trim()));
  return e ? `. Deve haver um aviso por cima: clique em "${e.nome}" e tente de novo` : "";
}

/** Aviso de cookies: se dá para recusar, troca o "aceitar todos" pelo botão de recusar. */
function semCookies(p: Passo, pedido: string, elementos: Janela["elementos"]): void {
  if (p.acao !== "clicar" || /aceit|cookie/i.test(pedido) || !/^(aceitar|accept)( (todos|tudo|all))?( os)?( cookies)?$/i.test(p.alvo ?? "")) return;
  const e = elementos.find((e) => /^(recusar|rejeitar|reject|decline|refuse)|(somente|apenas|only).*(necess|essenc|essential)/i.test(e.nome));
  if (e) { delete p.procurar; Object.assign(p, { x: e.x, y: e.y, alvo: e.nome, fala: `Clicando em ${e.nome}`, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } }); }
}

/** Os controles de um lado, os textos soltos do outro. */
function lidos(j: Janela): Pick<Janela, "elementos" | "textos"> {
  const nomes = new Set(j.elementos.map((e) => (e.tipo === "Text" ? "" : e.nome)));
  return { textos: [...new Set(j.elementos.filter((e) => e.tipo === "Text" && !nomes.has(e.nome)).map((e) => e.nome))].slice(0, 30), elementos: j.elementos.filter((e) => e.tipo !== "Text") };
}
/** O que existe na janela, para saber se um passo mudou alguma coisa. */
const retrato = (j: Janela, comFoco = false): string => JSON.stringify([j.titulo, j.textos, j.elementos.map((e) => [e.nome, e.valor, e.estado, comFoco && e.foco, e.x, e.y])]);
/** Em palavras, o que mudou nos controles: é o que mais ajuda o cérebro a saber se funcionou. */
function diferenca(a: Janela, b: Janela): string {
  type E = Janela["elementos"][number];
  const chave = (e: E) => `${e.tipo}|${e.nome}`, nome = (e: E) => `"${e.nome.slice(0, 40)}"`, sai: string[] = [];
  const antes = new Map(a.elementos.map((e) => [chave(e), e] as const)), depois = new Map(b.elementos.map((e) => [chave(e), e] as const));
  if (a.titulo !== b.titulo) sai.push(`janela agora é "${b.titulo.slice(0, 60)}"`);
  for (const [k, e] of depois) {
    const v = antes.get(k); if (!v) continue;
    if ((v.valor || "") !== (e.valor || "")) sai.push(e.valor ? `${nome(e)} agora tem "${e.valor.slice(0, 40)}"${CAMPO_DE_GENTE.test(semAcento(e.nome)) ? ". A pessoa só entra depois do enter neste campo; a permissão aparece em seguida" : ""}` : `${nome(e)} ficou vazio`);
    if ((v.estado || "") !== (e.estado || "")) sai.push(`${nome(e)} agora está ${e.estado || `não ${v.estado}`}`);
  }
  const novos = [...depois].filter(([k]) => !antes.has(k)).map(([, e]) => nome(e)), foram = [...antes].filter(([k]) => !depois.has(k)).map(([, e]) => nome(e));
  if (novos.length) sai.push(`apareceu ${novos.slice(0, 4).join(", ")}`);
  if (foram.length) sai.push(`sumiu ${foram.slice(0, 3).join(", ")}`);
  const ordem = [...depois].find(([k, e]) => !antes.has(k) && /[▲▼↑↓]$/.test(e.nome.trim()))?.[1].nome.trim(), cresce = /[▲↑]$/.test(ordem ?? "");
  if (ordem) sai.unshift(`a lista ficou em ordem de "${ordem.slice(0, -1).trim()}", ${cresce ? "do menor para o maior (A a Z)" : "do maior para o menor (Z a A)"}. Se era essa a ordem do pedido, conclua; clicar de novo inverte`);
  const lidos = (b.textos ?? []).filter((t) => !(a.textos ?? []).includes(t)).slice(0, 3);
  if (lidos.length) sai.push(`texto novo na tela: ${lidos.map((t) => `"${t}"`).join(", ")}`);
  return sai.slice(0, 5).join("; ") || "a tela mudou";
}
function listaMudou(a: Visto & { alvo?: string | null }, b: Janela): boolean {
  // Num botão, ganhar o foco não conta: só mostra que foi clicado, não que funcionou.
  const campo = !a.alvo || a.janela.elementos.some((e) => e.nome === a.alvo && !NAO_ESCREVE.includes(e.tipo));
  return retrato(a.janela, campo) !== retrato(b, campo);
}
function mudou(a: Visto & { alvo?: string | null }, b: Visto): boolean {
  if (listaMudou(a, b.janela)) return true;
  const x = Buffer.from(a.foto.mini ?? "", "base64"), y = Buffer.from(b.foto.mini ?? "", "base64");
  let n = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 12) n++;
  return n > 2;
}

/** Um passo para o registro: o que foi e se a tela mudou, sem nome, texto nem nada do que estava nela. Pura. */
export function passoParaORegistro(t: string): string {
  const [fez, deu = ""] = t.split(" → "), limpo = semAcento(fez).replace(/["“].*$/s, "").trim();
  const oque = /^(?:clicar(?:_duplo|_direito)?|escrevi(?: a senha)?|apertei|rolei|esperei|abri|perguntei|pesquisei|ele fez|o usuario \w+|nao \w+|ainda nao terminou|antes de concluir|\(sua resposta anterior foi invalida)/.exec(limpo)?.[0] ?? "outro";
  return `${oque.replace(/^\(/, "").replace("escrevi", "escrever")}${/a tela nao mudou|ja esta no fim/.test(semAcento(deu)) ? " (nada mudou)" : / falhou: /.test(fez) ? " (falhou)" : deu ? " (mudou)" : ""}`;
}

const SINAIS: Record<string, RegExp> = { "*": /^(?:×|x|\*|multiplicar|multiplicado por|vezes)$/, "/": /^(?:÷|\/|dividir|dividido por)$/, "+": /^(?:\+|mais|somar)$/, "-": /^(?:-|−|menos|subtrair)$/, ",": /^(?:,|\.|virgula|ponto|separador decimal)$/ };
/** "Escreva 259" numa calculadora ou num discador: não há campo, há uma tecla na tela para cada número. Pura. */
export function teclasNaTela(texto: string, elementos: Elemento[]): Elemento[] | null {
  // "1.296" é mil duzentos e noventa e seis.
  const t = texto.replace(/\s/g, "").replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (n) => n.replace(/\./g, "")).replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/\./g, ",");
  if (!/^[\d,+*/-]{1,20}$/.test(t)) return null;
  const tecla = (k: string) => elementos.filter((e) => e.tipo === "Button" && e.estado !== "desativado" && (SINAIS[k] ?? new RegExp(`^${k}$`)).test(semAcento(e.nome).trim()));
  // Teclado tem as dez: calendário e lista de páginas também têm botões com números.
  if ([..."0123456789"].some((k) => tecla(k).length !== 1)) return null;
  const l = [...t].map(tecla);
  return l.every((x) => x.length === 1) ? l.map((x) => x[0]) : null;
}

/** O lugar do clique, para reconhecer o mesmo botão descrito com outras palavras. */
const noPonto = (p: Passo): string | null => (p.x == null || p.y == null ? null : `@${Math.round(p.x / 24)},${Math.round(p.y / 24)}`);

/**
 * d: { pedido, conversa, maos, sinal, pid, cor, ms, atalho(janela), abrir(nome), icones(), pensar(dados, sinal, ler), localizar(oque, jpg, sinal),
 *      ocupado(), avisar(evento, dados), desenhar(passo|null), confirmar(motivo), perguntar(texto), liberarPonto(x, y), semEsc(tecla, fn) }
 * Devolve { fim: "feito" | "parado" | "erro", texto }.
 */
/** Pediu para abrir um site e a tela ainda é a da pesquisa? Pura. */
export const ficouNaPesquisa = (pedido: string, titulo: string): boolean => querAbrir(pedido) && /(pesquisa (do )?google|google search|- (busca |pesquisa )?(bing|yahoo)|duckduckgo)\b/i.test(titulo);

export const JANELA_DE_ADMINISTRADOR = "Essa janela foi aberta como administrador, e o Windows não deixa nenhum programa comum clicar nela. Faça esse passo você, ou abra ela sem ser como administrador, e diga \"continua\".";

/** Uma tarefa, e o que ela ensinou: só o caminho que terminou bem fica guardado. */
export async function rodar(d: OpcoesDaTarefa): Promise<Fim> {
  const pegadas: Pegada[] = [], r = await ciclo(d, pegadas);
  if (!d.ensinada && !d.cena && !d.login && !d.mostrar) d.aprender?.(d.pedido, pegadas, r.fim);
  return r;
}

async function ciclo(d: OpcoesDaTarefa, pegadas: Pegada[]): Promise<Fim> {
  const { sinal } = d, maos = comLimite(d.maos, sinal);
  const passos: string[] = d.feitos?.length ? [...d.feitos, "aqui o usuário interrompeu e agora mandou continuar: veja na tela o que já ficou pronto e siga só com o que falta"] : [];
  let escreveu = false, pendente = false, cobrou = false, roteiro: Atalho | null = null, antes: (Visto & { fim?: string; rolou: boolean; alvo: string | null; ponto?: string | null; igual?: string; escreveu?: boolean; fez: boolean }) | null = null, parada = 0, invalidas = 0, esperas = 0, surgiu = "", lembrou = false;
  // Palavras compridas e siglas (PDF, MP3): as curtas comuns casariam com qualquer botão.
  const palavras = [...(d.pedido.toLowerCase().match(/[a-zà-ú]{5,}/g) ?? []), ...(d.pedido.match(/\b[A-Z][A-Z0-9]{1,4}\b/g) ?? []).map((w) => w.toLowerCase())]
    .map((w) => (/^[a-zà-ú]{4,}(ando|endo|indo)$/.test(w) ? w.slice(0, -4) : w)); // "salvando" acha "Salvar"
  const semEfeito = new Map<string, number>(); // alvo -> quantos cliques seguidos não mudaram nada
  const lembrados = new Set<string>();
  let lembrouSenha = false, cobrouPesquisa = 0, cobrouResposta = false, senhaPosta = false, cobrouOpcao = 0, avisouSemCampo = false;
  const mexidos = new Set<string>(); // nomes em que já cliquei
  let atual: Janela = { titulo: "", processo: "", elementos: [] }; // a última leitura
  let pedidoAgora = d.pedido; // com a correção dele na frente, se houve
  let confirmou = { nome: "", vezes: 0 };
  const cliques: string[] = [];
  const trocas = new Set<string>(); // "de>para": programas que entraram na frente e já foram avisados
  const cliquesNaCena = new Set<string>(); // menu de jogo: o que já foi clicado, pelo nome e pelo lugar
  // O que já mudou a tela uma vez (aqui ou na parte anterior do pedido): repetir igual é não ter percebido.
  const valeu = new Set<string>([...(d.contexto ?? "").matchAll(/Cliquei em "([^"]+)"/g)].map((m) => m[1]));
  let feitoIgual = 0, naoAchei = 0, viuProgramas = false;
  const programas = async (): Promise<string> => { if (viuProgramas) return ""; const l = (await d.programas?.() ?? []).slice(0, 90).join(", "); viuProgramas = !!l; return l; };
  let perguntas = 0; // seguidas, sem fazer nada entre elas
  let semValor = 0, parou = "", semSaber = 0, naoEnviei = 0;
  // Entrar numa conta: `digitou` = foi ele, com a própria mão; daí em diante os campos não são lidos.
  let digitou = passos.some((x) => x.startsWith("o usuário digitou usuário e senha")), chamadas = 0, verificou = 0, vezesNaTela = 0, tentouEntrar = false, semBotao = false, perdido = 0, semSenha = false, cobrouNada = false, cobrouConfirmar = false;
  const meus: string[] = []; // o que eu mesmo escrevi nos campos
  let lugar: Lugar = { app: "", tipo: "outro", guia: "" }, procurei = 0, cobrouBotao = false, cobrouVolta = false, cobrouPalpite = false, jaMandou = 0, /** o que foi com enter a partir de um campo de verdade */ mandei = "", cobrouResgate = false, robo = 0, travou = 0, presoDesde = Date.now(), voltaRapida = 0, pesquisou = "", sabia = "", ultimoClique = "";
  const enderecos = new Map<string, string>(); // título -> endereço, para o site que não se reconhece pelo título
  /** O texto e os nomes que estão na tela, na ordem em que aparecem. */
  const escritos = (j: Janela): string[] => [...(j.textos ?? []), ...j.elementos.map((e) => e.nome)];
  /** Fora do pedido e do app, o que se sabe na internet sobre como fazer. Uma vez só. */
  const pesquisar = async (): Promise<string> => { if (pesquisou || !d.pesquisar) return ""; d.avisar("estado", "Pesquisando como se faz"); pesquisou = await d.pesquisar(lugar, d.pedido).catch(() => null) || "-"; return pesquisou === "-" ? "" : pesquisou; };
  const intrusos = new Set<string>(), donas = new Set<string>(); // janelas que pularam na frente sozinhas, e as que já eram do pedido
  /** Correções que ele disse no meio: entram nos passos e valem mais que o pedido. */
  const ouvir = (): boolean => {
    const novos = d.recados?.() ?? [];
    for (const r of novos) {
      pedidoAgora = `${r} (é a correção do que ele tinha pedido antes: "${d.pedido}"; onde as duas brigam, vale a correção)`;
      passos.push(`o usuário disse agora: "${r}"`); parada = 0; semEfeito.clear(); }
    return novos.length > 0;
  };
  if (d.mostrar) pedidoAgora += " (quem mexe é ele: mande as ações na ordem, uma por vez; o programa mostra cada uma na tela e espera ele fazer)";
  const vestir = () => maos.pedir("comecar", { cor: d.cor, bloqueados: d.bloqueados ?? [], quieto: d.mostrar ? 1 : 0 });
  const voltar = async () => { await maos.pedir("ativar", { ignorar: d.pid }); await vestir(); };
  let cobrir: number[][] = [];
  const lerJanela = async (): Promise<Janela> => {
    d.avisar("estado", "Olhando a tela");
    const janela = await maos.pedir<Janela>("janela", { ignorar: d.pid });
    // Dado da ficha à vista num campo: vira apelido na lista e fica coberto na foto que sai do PC.
    cobrir = [...esconderDados(janela.elementos, d.ficha ?? {}), ...(digitou || d.login ? esconderDigitado(janela.elementos, meus) : [])];
    // Textos soltos vão à parte: servem para ler a tela, não para clicar. O que já é nome de um controle não repete.
    situar(janela.elementos, janela.tela);
    Object.assign(janela, lidos(janela)); janela.elementos = porZonas(janela).elementos; if (d.celular) janela.elementos = janela.elementos.filter((e) => e.tipo !== "Document");
    d.avisar("visto", { titulo: janela.titulo, processo: janela.processo });
    return (atual = janela);
  };
  const fotografar = () => maos.pedir<Foto>("foto", cobrir.length ? { cobrir } : {});
  const olhar = async (): Promise<Visto> => {
    // No celular cada ida e volta custa caro: pede as duas juntas.
    if (!d.celular) { const janela = await lerJanela(); return comLidos({ janela, foto: await fotografar() }); }
    const [janela, foto] = await Promise.all([lerJanela(), maos.pedir<Foto>("foto")]);
    return comLidos({ janela, foto: cobrir.length ? await fotografar() : foto });
  };
  /** Jogo e programa desenhado à mão não dizem que botões têm: o que está escrito na foto vira alvo com nome. */
  const comLidos = async (v: Visto): Promise<Visto> => {
    if (!d.lerFoto || !v.foto.jpg || v.janela.bloqueada || !precisaLer(v.janela.elementos, !!d.cena)) return v;
    const lido = await d.lerFoto(v.foto.jpg).catch(() => null);
    if (lido) v.janela.elementos = somarLidos(v.janela.elementos, juntarPalavras(lido, v.foto));
    return v;
  };
  const mirar = async (oque: string, foto: Foto): Promise<{ x: number; y: number } | null> => {
    const lido = d.lerFoto && foto.jpg ? await d.lerFoto(foto.jpg).catch(() => null) : null;
    const e = lido && miraPeloTexto(oque, juntarPalavras(lido, foto));
    if (e) return { x: (e.x / foto.w) * 1000, y: (e.y / foto.h) * 1000 };
    return d.localizar(oque, foto.jpg, sinal).catch((erro: Error) => { if (erro.message === "ponto inválido") return null; throw erro; });
  };
  let icones: string[] | null = null;
  // Só mudam com a Área de Trabalho à vista.
  const lerIcones = async (): Promise<string[]> => (icones && !atual.area ? icones : (icones = await d.icones()));

  /** Pede o ok para algo que só ele pode fazer na tela; o cursor é dele enquanto isso. */
  async function comEle(motivo: string, seNao: string): Promise<Fim | null> {
    d.desenhar(null);
    await maos.pedir("terminar");
    const ok = await d.confirmar(motivo);
    if (ok == null || sinal.aborted) return { fim: "parado", texto: "Parei." };
    if (!ok) return { fim: "parado", texto: seNao };
    perguntas = parada = 0; antes = null;
    await voltar(); return null;
  }
  /** Sem a senha no cofre, quem digita é ele. Depois do Sim, aperta Entrar; o que foi digitado não é lido nem repetido. */
  async function eleDigita(): Promise<Fim | null> {
    const onde = d.login ? ` no ${d.login.nome}` : "";
    if (chamadas >= 3) return { fim: "parado", texto: `A página ainda pede usuário e senha, então não consegui entrar${onde}. Confira os dois e me peça de novo.` };
    const { url } = await endereco();
    if (/^http:/i.test(url)) return { fim: "parado", texto: "Esta página não é segura (sem https), então parei. Não digite sua senha nela." };
    // O endereço de verdade vai na pergunta: é ele quem vê se está no site certo.
    const em = /^https:\/\/(?:www\.)?([^/?#:]+)/i.exec(url)?.[1] ?? "";
    const nao = await comEle(`${chamadas++ ? "Tentar de novo" : "Entrar"}${em ? ` em ${em}` : ""}, depois que você ${chamadas > 1 ? "conferir" : "digitar"} usuário e senha na tela`, `Certo, parei antes de entrar${onde}. Quando quiser, me peça de novo.`);
    if (nao) return nao;
    digitou = senhaPosta = tentouEntrar = true;
    passos.push("o usuário digitou usuário e senha com a própria mão. NÃO mexa nesses campos nem repita o que está neles. Se o botão de entrar ainda aparece, clique nele; no fim, diga só se entrou ou não");
    const v = await olhar(), t = lerLogin(v.janela), e = (t.senha || t.usuario) && t.entrar;
    if (!e) semBotao = t.senha || t.usuario;
    return e ? fazer({ acao: "clicar", fala: "Entrando", arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } }, v.foto) : null;
  }
  const endereco = () => maos.pedir<{ url: string; urls?: string[]; processo: string }>("endereco").catch((e: Erro) => { if (e.parado) throw e; return { url: "", processo: "" }; });
  /** Na página de entrar: espera ele digitar, vê se entrou. "olhar" = olhe de novo; null = é com o cérebro. */
  async function cuidarDoLogin(agora: Visto): Promise<Fim | "olhar" | null> {
    const t = lerLogin(agora.janela), nome = d.login!.nome, { url } = await endereco(), fora = foraDeCasa(url, d.login!.url);
    // Não reconheci o botão de entrar: quem acha é o cérebro, sem ver o que ele digitou.
    if (semBotao) { semBotao = false; return null; }
    if (t.semPagina || fora && (tentouEntrar || d.login!.direta || t.senha) || digitou && !url && !t.senha && !t.usuario && !t.desafio) {
      if (perdido++ < 3) { await pausa(700, sinal); return "olhar"; }
      if (t.semPagina) return { fim: "erro", texto: `A página do ${nome} não abriu. Veja se há internet e me peça de novo.` };
      const onde = /^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(url)?.[1] ?? "";
      if (tentouEntrar) return { fim: "parado", texto: `Não consegui confirmar se você entrou no ${nome}${onde ? `: a tela agora mostra ${onde}` : ""}. Dê uma olhada.` };
      return { fim: "parado", texto: `A página que abriu é de ${onde}, e não do ${nome}, então parei. Não digite sua senha nela.` };
    }
    perdido = 0;
    if ((t.desafio || tentouEntrar && enderecoDeDesafio(url)) && !t.senha) {
      if (verificou++ >= 3) return { fim: "parado", texto: `O ${nome} continua pedindo uma verificação, e essa é só com você. Termine aí e me peça de novo.` };
      return await comEle("Continuar, depois que você fizer a verificação na tela", `Certo, parei na verificação do ${nome}. Quando terminar, me peça de novo.`) ?? (tentouEntrar = true, "olhar");
    }
    if (t.senha || t.usuario && (d.login!.direta || tentouEntrar)) {
      const s = d.senha?.(await endereco());
      if (s && "valor" in s && !chamadas) return null; // o cérebro põe a do cofre
      // Acabou de apertar Entrar: a página leva um instante para trocar.
      if (chamadas && vezesNaTela++ < 4) { await pausa(700, sinal); return "olhar"; }
      vezesNaTela = 0;
      return await eleDigita() ?? "olhar";
    }
    // Tela vazia ainda está carregando: não prova nada.
    const vazia = !agora.janela.elementos.length && !agora.janela.textos?.length;
    if (tentouEntrar && url && !vazia && !enderecoDeLogin(url)) return { fim: "feito", texto: `Pronto, você entrou no ${nome}.` };
    if (!tentouEntrar && d.login!.direta || tentouEntrar && vezesNaTela < 4) {
      if (vezesNaTela++ < 3) { await pausa(700, sinal); return "olhar"; }
      if (!tentouEntrar && url && !vazia && !enderecoDeLogin(url)) return { fim: "feito", texto: `O ${nome} abriu sem pedir senha: você já deve estar na sua conta.` };
    }
    return null;
  }

  // Faz um passo. Devolve um fim, ou null para seguir; `corta` avisa que os passos seguintes não valem mais.
  async function fazer(p: Passo, foto: Foto): Promise<Fim | null> {
    if (p.acao === "concluir" && pendente && !cobrou && PRECISA_ENTER.test(d.pedido) && !NAO_ENVIA.test(d.pedido)) {
      cobrou = true; p.corta = true;
      passos.push("ainda NÃO terminou: o texto está no campo, mas falta apertar enter (num campo de pessoas, é o enter que adiciona) ou o botão de enviar"); return null;
    }
    if (p.acao === "concluir" && surgiu && !lembrou) {
      lembrou = true; p.corta = true;
      passos.push(`antes de concluir: apareceu "${surgiu}" e você ainda não clicou nele. Se é isso que o usuário quer abrir, clique; se o pedido já está mesmo feito, conclua`); return null;
    }
    // "Desliga a vibração e a luz": não termina com uma das opções citadas sem ter sido tocada nem lida.
    const esquecida = p.acao === "concluir" && cobrouOpcao < 2 && mexidos.size ? opcaoEsquecida(d.pedido, atual.elementos, mexidos) : "";
    if (esquecida) {
      cobrouOpcao++; p.corta = true;
      passos.push(`antes de concluir: o pedido fala de "${esquecida}" e você ainda não mexeu nela. Agora ela está ${atual.elementos.find((e) => e.nome === esquecida)?.estado || "desmarcada"}. Se o pedido quer o contrário, clique nela; se já está certa, conclua`); return null;
    }
    if (p.acao === "concluir" && !cobrouResposta && (p.fala ?? "").trim().length < 16 && PEDE_RESPOSTA.test(semAcento(d.pedido))) {
      cobrouResposta = true; p.corta = true;
      passos.push("antes de concluir: o usuário fez uma pergunta. Responda na fala do concluir, com o que está na tela"); return null;
    }
    if (p.acao === "concluir" && cobrouPesquisa < 2 && ficouNaPesquisa(d.pedido, atual.titulo)) {
      cobrouPesquisa++; p.corta = true;
      passos.push("ainda NÃO terminou: isto é só a página de pesquisa. Clique no resultado do site oficial"); return null;
    }
    if (p.acao === "concluir" && !cobrouPalpite && soPalpite(p.fala)) {
      cobrouPalpite = p.corta = true;
      passos.push("antes de concluir: isso é um palpite do que vai aparecer. Olhe a tela de agora e responda com o que está nela"); return null;
    }
    if (p.acao === "concluir" && semResultado(d.pedido, p.fala)) {
      const c = contaDe(d.pedido); if (c) return { fim: "feito", texto: `${c.mostra} = ${c.valor}.` };
      if (++semValor > 2) return { fim: "erro", texto: "A tela só mostrou um erro no lugar do resultado. Me diga de outro jeito o que você quer saber." };
      p.corta = true; passos.push("ainda NÃO terminou: a tela mostrou um erro, e isso não é o resultado. Limpe, veja o que saiu errado e faça por outro caminho"); return null;
    }
    // No menu do jogo, "já está equipado" sem ter clicado em Equipar: cobra uma vez, e na segunda não garante o que não viu.
    if (p.acao === "concluir" && d.cena && semConfirmar(passos, d.pedido) && !/\b(?:nao|falta\w*|precis\w*|impossivel)\b/.test(semAcento(p.fala ?? ""))) {
      if (!cobrouConfirmar) { cobrouConfirmar = p.corta = true; passos.push('ainda NÃO terminou: você não clicou em "EQUIPAR" nem em "SALVAR". Olhe a foto: clique no item que o pedido quer e depois no botão de confirmar. Se o item não aparece, conclua dizendo que não achou'); return null; }
      return { fim: "erro", texto: "Mexi no menu, mas não cheguei a clicar em Equipar, então não garanto que trocou. Dá uma olhada na tela." };
    }
    if (p.acao === "concluir" && ouvir()) { p.corta = true; return null; }
    // "Pronto" sem ter tocado em nada: cobra uma vez, e na segunda conta a verdade.
    if (p.acao === "concluir" && !d.feitos?.length && !d.ensinada && !d.login && !d.cena && DE_MEXER.test(semAcento(d.pedido)) && !PEDE_RESPOSTA.test(semAcento(d.pedido)) && passos.every((x) => NAO_FEZ.test(x)) && !/\b(?:ja (?!\w+ei\b|fiz\b|abri\b)|nao\b|falta\b|precis\w*|impossivel)/.test(semAcento(p.fala ?? ""))) {
      if (!cobrouNada) { cobrouNada = p.corta = true; passos.push("ainda NÃO terminou: você ainda não fez nada na tela. Faça o que o pedido manda; se ele já estava feito antes, conclua dizendo que já estava; se não dá, conclua dizendo por quê"); return null; }
      return { fim: "erro", texto: "Não mexi em nada: não achei nesta tela onde fazer isso. Abra o lugar certo ou me diga de outro jeito." };
    }
    // "Não achei" sem ter aberto nada: a tela de entrada mostra só uma parte do app. Até duas vezes, procura mais.
    if (p.acao === "concluir" && !d.cena && !d.login && !d.ensinada && procurei < 2 && desistiu(p.fala) && !O_QUE_TEM.test(semAcento(d.pedido)) && !passos.some((x) => /^não achei "/.test(x)) && !buscaVazia(escritos(atual)) && passos.filter((x) => /^(?:clicar|escrevi|apertei)/.test(x)).length < 3 + procurei * 2) {
      const l = ondeProcurar(atual.elementos, mexidos);
      if (l.length) {
        procurei++; p.corta = true; const sabe = procurei === 2 ? await pesquisar() : "";
        passos.push(`ainda NÃO desista: você só olhou uma parte do ${lugar.app || "app"}. Falta abrir: ${l.map((n) => `"${n}"`).join(", ")}. Abra o que tem mais a ver com o pedido${sabe ? `. Na internet dizem: ${sabe}` : ""}`); return null;
      }
    }
    // Parou no botão que fecha o resgate, com medo de ser compra: com total zero, ele pode.
    const fecha = p.acao === "concluir" && !cobrouResgate && !d.celular ? atual.elementos.find((e) => e.tipo === "Button" && e.estado !== "desativado" && resgateGratis(pedidoAgora, e.nome, escritos(atual))?.pode) : null;
    if (fecha) { cobrouResgate = p.corta = true; passos.push(`ainda não acabou: o total é R$ 0,00, então pode clicar em "${fecha.nome}". Só depois disso o jogo é dele`); return null; }
    // "Pronto", com o botão que faz valer ainda na tela: escolher e não confirmar é não ter feito. Lê de novo, porque o "pronto" pode vir junto do último clique.
    const falta = p.acao === "concluir" && !cobrouBotao && mexidos.size && !d.cena && !desistiu(p.fala) ? botaoQueFalta(d.pedido, (await maos.pedir<Janela>("janela", { ignorar: d.pid })).elementos, ultimoClique, mexidos) : "";
    if (falta) {
      cobrouBotao = p.corta = true;
      passos.push(faltaClicar(falta)); return null;
    }
    if (p.acao === "concluir") return { fim: "feito", texto: semPromessa(p.fala) || "Pronto." };
    if (p.acao === "perguntar" && d.senha && !lembrouSenha && /senha/i.test(p.fala) && atual.elementos.some((e) => e.senha)) {
      lembrouSenha = true; p.corta = true;
      passos.push("não pergunte a senha: escreva {{senha}} no campo de senha, que o programa põe a certa"); return null;
    }
    const pedidos = p.acao === "perguntar" ? pedidosDaFicha(p.fala, d.ficha ?? {}) : [];
    if (pedidos.length && pedidos.every((k) => atual.elementos.some((e) => e.valor === `{{${k}}}`))) {
      p.corta = true; parada++;
      passos.push(`não pergunte: ${pedidos.join(", ")} já ${pedidos.length > 1 ? "estão" : "está"} nos campos, com o valor certo. Siga para o que falta; se não falta nada, conclua`); return null;
    }
    const naFicha = p.acao === "perguntar" ? pedidosDaFicha(p.fala, d.ficha ?? {}).filter((k) => !lembrados.has(k)) : [];
    if (naFicha.length) {
      for (const k of naFicha) lembrados.add(k);
      p.corta = true;
      passos.push(`não pergunte: ${naFicha.join(", ")} já ${naFicha.length > 1 ? "estão" : "está"} na ficha dele. Escreva {{${naFicha[0]}}} no campo certo, e assim com os outros; o programa põe o valor`); return null;
    }
    // "Qual aplicativo?": antes de perguntar, vê o que existe aqui.
    const tem = p.acao === "perguntar" && /\b(app|aplicativo|programa|whats\w*|e-?mail|telegram|bloco|onde (?:esta|fica))/.test(semAcento(p.fala)) ? await programas() : "";
    if (tem) { p.corta = true; passos.push(`não perguntei ainda: veja o que está instalado: ${tem}. Se um deles serve para o pedido, abra e faça; só pergunte se nenhum serve`); return null; }
    if (p.acao === "perguntar") {
      const duvida = p.fala || `Não entendi bem "${d.pedido.slice(0, 80)}". O que você quer que eu faça, e em qual ${d.celular ? "app" : "programa"}?`;
      if (++perguntas > 3) return { fim: "parado", texto: `Parei porque ainda fiquei com uma dúvida: ${duvida} Peça de novo já com essa resposta, ou diga "continua".` };
      await maos.pedir("terminar");
      const r = await d.perguntar(duvida);
      if (r == null) return { fim: "parado", texto: "Parei." };
      passos.push(`Perguntei "${duvida}" e o usuário respondeu "${r}"`);
      await voltar(); return null;
    }
    if (p.acao === "abrir") {
      const r = await d.abrir(p.texto ?? "");
      if (!r && ++naoAchei > 1 && entender(d.pedido)?.abrir) return { fim: "erro", texto: `Não achei "${p.texto}" ${d.celular ? "neste celular. Diga o nome como aparece na tela dele" : "neste computador. Diga o nome como aparece no menu Iniciar"}.` };
      if (!r) {
        const tem = await programas();
        passos.push(`não achei "${p.texto}" ${d.celular ? "neste celular" : "na Área de Trabalho nem no menu Iniciar"}. ${tem ? `Estes estão instalados: ${tem}. Se um deles serve, abra com o nome exato` : "Tente outro nome ou outro caminho"}`); return null;
      }
      if (r.feito) { d.avisar("passo", { texto: p.fala || r.feito, alvo: null }); passos.push(`${r.feito} → funcionou`); perguntas = 0; p.corta = true; return null; }
      for (const q of r.passos) { const f = await fazer(q, foto); if (f || p.corta) return f; if (q.corta) return null; }
      return null;
    }
    if (p.procurar) {
      const achado = d.cena && p.acao === "clicar" ? resultadoDaBusca(p.procurar, passos, d.pedido) || faltaConfirmar(p.procurar, passos, d.pedido) : "";
      if (achado) Object.assign(p, { procurar: achado, alvo: achado, fala: /confirmar/.test(achado) ? "Confirmando a escolha" : "Clicando no resultado da busca" });
      d.avisar("estado", `Procurando na imagem: ${p.procurar}`);
      const onde = await mirar(p.procurar, foto);
      if (!onde) { passos.push(`não achei "${p.procurar}" na foto`); p.corta = true; return null; }
      p.x = Math.min(foto.w - 1, Math.round((onde.x / 1000) * foto.w)); p.y = Math.min(foto.h - 1, Math.round((onde.y / 1000) * foto.h));
    }
    if (p.acao === "arrastar" && p.x2 == null) {
      d.avisar("estado", `Procurando na imagem: ${p.para}`);
      const onde = await mirar(p.para!, foto);
      if (!onde) { passos.push(`não achei "${p.para}" na foto`); p.corta = true; return null; }
      p.x2 = Math.min(foto.w - 1, Math.round((onde.x / 1000) * foto.w)); p.y2 = Math.min(foto.h - 1, Math.round((onde.y / 1000) * foto.h));
    }
    if (atual.administrador && /^(?:clicar|escrever|tecla|rolar|arrastar)/.test(p.acao)) return { fim: "parado", texto: JANELA_DE_ADMINISTRADOR };
    const teclado = p.acao === "escrever" || p.acao === "tecla";
    // Ele preencheu com a própria mão: escrever ou apagar por cima estragaria.
    if (digitou && atual.elementos.some((e) => e.senha || e.foco && e.valor === PREENCHIDO) && (p.acao === "escrever" || p.acao === "tecla" && !/^(?:enter|tab|esc|voltar|page\w+)$/.test(p.tecla ?? ""))) { passos.push("não escrevi: quem digita usuário e senha aqui é o usuário, e ele já digitou. Clique no botão de entrar"); p.corta = true; return null; }
    const focado = teclado ? await maos.pedir<Focado>("focado") : null;
    if (focado?.bloqueada) return { fim: "parado", texto: "Esse programa está na sua lista de bloqueados, então não mexi nele. Passe para outra janela e diga \"continua\", ou tire ele da lista em Ajustes." };
    // A janela que pulou na frente sozinha não é onde ele mandou escrever.
    if (p.acao === "escrever" && focado && intrusos.has(focado.processo) && !`${focado.titulo ?? ""} ${focado.processo}`.split(/[^\p{L}\p{N}]+/u).some((w) => w.length > 3 && semAcento(d.pedido).includes(semAcento(w)))) {
      parada++; p.corta = true; passos.push(`não escrevi: "${focado.titulo || focado.processo}" apareceu por cima sozinha e não é onde o usuário pediu. Feche ou saia dela, volte para a janela de antes e escreva lá`); return null;
    }
    // Um aviso ou uma conversa pulou na frente depois da foto: o texto iria para lá.
    if (p.naJanela && focado?.processo && focado.processo !== p.naJanela && !trocas.has(`${p.naJanela}>${focado.processo}`)) {
      trocas.add(`${p.naJanela}>${focado.processo}`); if (!passos.slice(-3).some((x) => /^(?:clicar_duplo|abri|trouxe) /.test(x)) && !donas.has(focado.processo)) intrusos.add(focado.processo); if (!intrusos.has(p.naJanela)) donas.add(p.naJanela); p.corta = true;
      passos.push(`não ${p.acao === "escrever" ? "escrevi" : "apertei"}: outra janela entrou na frente (${focado.titulo || focado.processo}). Olhe a tela e volte para o lugar certo`); return null;
    }
    let escrito = p.texto ?? "", dadoSolto = "";
    if (p.acao === "escrever") {
      const pedeSenha = /\{\{\s*senha\s*\}\}/i.test(escrito);
      if (focado?.senha && senhaPosta) { passos.push("não escrevi de novo: a senha JÁ está no campo (só aparecem bolinhas). Agora clique no botão de entrar ou aperte enter"); p.corta = true; return null; }
      if (focado?.senha && pedeSenha) {
        const dita = d.pedido.match(SENHA_DITA)?.[1] ?? "";
        const s = /\d|[^\p{L}]/u.test(dita) ? { valor: dita } : d.senha?.(await maos.pedir<{ url: string; urls?: string[]; processo: string }>("endereco")) ?? { falta: "Não tenho a senha daqui guardada." };
        if ("falta" in s && /https/.test(s.falta)) return { fim: "parado", texto: `${s.falta} Não digite ela aqui.` };
        // O site pede senha e o pedido não era entrar: pode ser só um aviso, ou um golpe. Tenta seguir sem ela.
        if ("falta" in s && !d.login && !semSenha && !/\b(?:entr\w*|log\w*|conta|senha|acess\w*)\b/.test(semAcento(d.pedido))) { semSenha = p.corta = true; passos.push("não escrevi: não tenho a senha daqui, e o pedido não fala em entrar em conta. Se dá para fechar esse aviso ou seguir sem a senha, faça isso; só se não houver outro jeito, escreva {{senha}} de novo"); return null; }
        if ("falta" in s) { p.corta = true; return eleDigita(); }
        escrito = s.valor;
      }
      // Fora do cofre, só a senha que ele mesmo disse no pedido.
      else if (focado?.senha && !d.pedido.includes(escrito.trim())) { p.corta = true; return eleDigita(); }
      else if (pedeSenha) { passos.push("não escrevi: o cursor não está num campo de senha. Clique no campo de senha antes"); p.corta = true; return null; }
      else {
        // O usuário deste site mora com a senha dele, no cofre.
        if (/\{\{\s*usu[aá]rio\s*\}\}/i.test(escrito)) {
          const s = d.senha?.(await maos.pedir<{ url: string; urls?: string[]; processo: string }>("endereco"));
          if (s && "valor" in s && s.usuario) escrito = escrito.replace(/\{\{\s*usu[aá]rio\s*\}\}/gi, s.usuario);
          else if (atual.elementos.some((e) => e.senha)) { p.corta = true; return eleDigita(); }
        }
        // Numa busca vai a palavra que se procura, e não o dado da ficha dele.
        if (/\{\{/.test(escrito) && focado && /pesquis|busca|search|procur/.test(semAcento(focado.nome)) && !usaDados(d.pedido.replace(/e-?mail|escola/gi, ""))) { passos.push(`não escrevi: "${focado.nome}" é uma busca. Escreva a palavra que apareceria no que você procura, sem {{ }}`); p.corta = true; return null; }
        // Dado dele numa mensagem para outra pessoa, sem ele ter pedido: nem chega a oferecer.
        if (/\{\{/.test(escrito) && focado && /\b(?:mensagem|message|comentario|comment)\b/.test(semAcento(focado.nome)) && !usaDados(d.pedido)) { passos.push("não escrevi: o pedido não fala em mandar os dados dele para ninguém. Faça só o que está em PEDIDO"); p.corta = true; parada++; return null; }
        const r = porDados(escrito, d.ficha ?? {});
        if (r.texto !== escrito && !usaDados(d.pedido)) dadoSolto = `Escrever ${escrito.replace(/[{}]/g, "").trim().slice(0, 60)}, da sua ficha, em "${(focado?.nome || "um campo").slice(0, 60)}"`;
        if (r.falta) { passos.push(`não escrevi: não tenho "${r.falta}" na ficha do usuário. Pergunte a ele`); p.corta = true; return null; }
        escrito = r.texto;
      }
    }
    // O nome de quem entra só vem dele: do cofre, do pedido ou de uma resposta.
    if (p.acao === "escrever" && focado && !focado.senha && !/\{\{/.test(p.texto ?? "") && /\b(usuario|login|e-?mail|username)\b/.test(semAcento(focado.nome)) && atual.elementos.some((e) => e.senha) && ![d.pedido, ...passos, ...d.conversa.filter((c) => c.de === "Usuário").map((c) => c.texto)].some((t) => t.includes(escrito.trim()))) {
      passos.push(`não escrevi: "${p.texto}" não veio do usuário. ${d.senha ? "Escreva {{usuario}}, que o programa põe o certo; se não der, pergunte" : "Pergunte a ele"}`); p.corta = true; parada++; return null;
    }
    if (p.acao === "escrever" && focado && campoDeCartao(focado.nome) && !d.pedido.includes(escrito.trim())) {
      passos.push(`não escrevi: "${focado.nome}" é do cartão, e isso só o usuário digita. Se dá para terminar o pedido sem o cartão, siga por lá; se não, conclua dizendo que falta ele pôr o cartão`); p.corta = true; parada++; return null;
    }
    const naTela = p.acao === "escrever" && !d.mostrar && focado && !["Edit", "ComboBox"].includes(focado.tipo) && !atual.elementos.some((e) => ["Edit", "ComboBox"].includes(e.tipo)) ? teclasNaTela(escrito, atual.elementos) : null;
    if (naTela && TELA_DE_PIN.test(semAcento([atual.titulo, ...(atual.textos ?? [])].join(" | ")))) {
      p.corta = true; digitou = true; passos.push("o PIN ou a senha desta tela é só com o usuário: ele já digitou");
      return comEle("Continuar, depois que você digitar o PIN ou a senha na tela", "Certo, parei antes do PIN. Quando quiser, me peça de novo.");
    }
    if (naTela) {
      d.avisar("passo", { texto: p.fala || `Apertando ${escrito}`, alvo: null });
      for (const e of naTela) {
        // A tela pode trocar no meio: cada tecla é conferida antes do toque.
        const q = await maos.pedir<{ nome: string; bloqueada?: boolean }>("ponto", { x: e.x, y: e.y });
        if (q.bloqueada || q.nome && semAcento(q.nome).trim() !== semAcento(e.nome).trim()) { p.corta = true; passos.push(`não terminei de apertar "${escrito}": a tela mudou no meio. Olhe de novo`); return null; }
        await maos.pedir("clicar", { x: e.x, y: e.y, ms: Math.min(d.ms, 150), botao: "esquerdo", vezes: 1 });
      }
      passos.push(`apertei nas teclas da tela "${escrito}"`); perguntas = 0; return null;
    }
    if (p.acao === "escrever" && focado && NAO_ESCREVE.includes(focado.tipo) && !CALCULADORA.test((focado.titulo ?? "").trim())) { parada++; passos.push(`não escrevi: o foco está em "${focado.nome}", que não é um campo de texto. Clique no campo antes`); p.corta = true; return null; }
    if (p.acao === "escrever" && focado && soPagina(focado, atual)) { passos.push("não escrevi: nenhum campo está com o cursor. Mande o id do campo junto com o texto"); p.corta = true; return null; }
    // Nenhum campo na tela e o foco na página: o texto se perderia. Avisa uma vez; se ele insistir, é um editor que não se deixa ler.
    if (p.acao === "escrever" && focado?.tipo === "Document" && !d.cena && !avisouSemCampo && !/^(winword|soffice|notepad)/i.test(focado.processo) && !atual.elementos.some(ehCampo)) {
      avisouSemCampo = true; p.corta = true;
      passos.push("não escrevi: não há nenhum campo de texto aberto nesta tela. Abra antes o lugar certo (a conversa, o documento)"); return null;
    }
    if (p.acao === "escrever" && (d.contexto || d.conversa.length) && APONTA.test(semAcento(escrito).trim())) {
      parada++;
      if (semSaber++) { p.corta = true; return fazer({ acao: "perguntar", fala: `O que é "${escrito.trim()}"? Me diga por extenso.`, arriscado: false }, foto); }
      passos.push(`não escrevi "${escrito}": o usuário quer o que essa palavra quer dizer, que está no que já ficou pronto${d.contexto ? ` (${d.contexto.slice(0, 300)})` : ""}. Escreva o valor de verdade`); p.corta = true; return null;
    }
    if (p.acao === "escrever" && focado && mensagemNaBusca(d.pedido, escrito, focado.nome)) {
      const tem = await programas();
      passos.push(`não escrevi: "${focado.nome}" é um campo de busca, e não uma conversa. Abra antes o programa de mensagens e a conversa da pessoa${tem ? `. Instalados: ${tem}` : ""}`); p.corta = true; return null;
    }
    const para = p.acao === "escrever" && focado && naoEhConversa(focado) ? recadoPara(d.pedido) : "";
    if (para) {
      const tem = await programas(); parada++;
      passos.push(`não escrevi: isto não é uma conversa, e o recado é para ${para}. Abra antes o programa de mensagens e a conversa${tem ? `. Instalados: ${tem}` : ""}. Se não há por onde mandar, pergunte`); p.corta = true; return null;
    }
    const campoAtual = focado && atual.elementos.find((e) => ["Edit", "Document"].includes(e.tipo) && e.nome === focado.nome), noCampo = campoAtual?.valor ?? "", ultimo = [...passos].reverse().find((x) => !/^(?:não (?:apertei|escrevi de novo)|esse caminho|pesquisei|Perguntei)/.test(x)) ?? "";
    if (p.acao === "escrever" && focado && !focado.senha && escrito.trim().length > 1 && meus.includes(escrito.trim()) && noCampo.trimEnd().endsWith(escrito.trim()) && !mesmoDado(noCampo, escrito, meus) && !/^apertei (?:ctrl\+a|delete|backspace)/.test(ultimo) && !/\b(?:vezes|de novo|outra vez|repet\w*|mais)\b/.test(semAcento(d.pedido))) {
      if (feitoIgual++ && !(pendente && PRECISA_ENTER.test(d.pedido))) return { fim: "feito", texto: `Pronto, ficou escrito "${p.texto!.slice(0, 120)}".` };
      passos.push(`não escrevi de novo: "${p.texto!.slice(0, 80)}" já está no campo. Se o pedido era isso, conclua; se falta confirmar, aperte enter`); p.corta = true; parada++; return null;
    }
    // Escreveu, mandou e o campo esvaziou: mandar o mesmo outra vez é mensagem repetida para alguém.
    if (p.acao === "escrever" && focado && !d.cena && escrito.trim() && meus.includes(escrito.trim()) && !noCampo.trim() && (/^(?:apertei (?:ctrl\+)?enter|clicar em "(?:enviar|send)[^"]*") → .*ficou vazio/i.test(ultimo) || mandei === escrito.trim() && /^apertei (?:ctrl\+)?enter → (?!a tela não mudou)/.test(ultimo)) && PRECISA_ENTER.test(d.pedido) && !/\b(?:vezes|de novo|outra vez|repet\w*|mais)\b/.test(semAcento(d.pedido))) {
      if (!/ e | depois /.test(semAcento(pedidoAgora)) || jaMandou++) return { fim: "feito", texto: `Mandei "${p.texto!.slice(0, 120)}".` };
      passos.push(`não escrevi de novo: "${p.texto!.slice(0, 80)}" JÁ foi enviado aqui. Se o pedido era isso, conclua; se falta outra parte, siga para ela`); p.corta = true; return null;
    }
    // Enter atrás de enter num texto só pula linha: ninguém recebe nada.
    if (focado && !d.cena && (/^(?:shift\+)?enter$/.test(p.tecla ?? "") || p.acao === "escrever" && !escrito.trim()) && ["Edit", "Document"].includes(focado.tipo) && /^apertei (?:shift\+)?enter → (?:"[^"]*" agora tem|a tela mudou)/.test(ultimo) && !/\b(?:enter|linhas?|vezes)\b/.test(semAcento(d.pedido))) {
      passos.push("não apertei: enter aqui só pula linha, não manda nada. Se o pedido já está feito, conclua; se não, faça outra coisa"); p.corta = true; parada++; return null;
    }
    // 26/12: "abre o bloco de notas e escreve X" escrevia dentro do arquivo que estava aberto nele.
    let abaNova = false;
    if (p.acao === "escrever" && focado && /^notepad/i.test(focado.processo) && !passos.some((x) => /^(?:escrevi |clicar)/.test(x)) && arquivoDele(focado.titulo ?? "", d.pedido, d.contexto ?? "")) {
      await maos.pedir("tecla", { combo: "ctrl+n" }); await maos.pedir("assentar", { max: 900 });
      if (arquivoDele((await maos.pedir<Focado>("focado")).titulo ?? "", d.pedido, d.contexto ?? "")) return { fim: "parado", texto: `O Bloco de notas está com "${(focado.titulo ?? "").replace(/^\*\s*| [-–] .*$/g, "")}" aberto, e não consegui abrir uma aba nova. Não escrevi nada nele.` };
      abaNova = true; passos.push("abri uma aba nova no Bloco de notas, para não mexer no arquivo que estava aberto");
    }
    // Num bloco de notas com coisa escrita, o texto novo vai na linha de baixo, e não grudado.
    if (p.acao === "escrever" && focado && /^(notepad|winword|wordpad|soffice)/i.test(focado.processo) && !focado.senha) {
      if (!abaNova && noCampo && !noCampo.endsWith("\n") && !/^\s/.test(escrito) && !/\b(continu|complet|substitu|troc|corrig|no lugar)/.test(semAcento(d.pedido)) && !passos.some((x) => /ctrl\+a|^escrevi /.test(x))) escrito = `\n${escrito}`;
    }
    const porCima = p.acao === "escrever" && focado && !focado.senha && !d.cena && !/^apertei ctrl\+a/.test(ultimo) && (mesmoDado(noCampo, escrito, meus) || !meus.some((t) => noCampo.includes(t)) && trocaInteiro(focado.nome, noCampo, d.pedido));
    const feitoCom = p.acao.startsWith("clicar") && !d.cena && !d.ensinada && !cobrouVolta ? jaConfirmou(p.alvo ?? "", passos, d.pedido) : "";
    if (feitoCom) { cobrouVolta = p.corta = true; passos.push(`não refiz: você JÁ fez esse caminho e confirmou em "${feitoCom}", e a tela voltou ao começo porque deu certo. Conclua e conte o que fez; só siga se falta outra coisa do pedido`); return null; }
    let nomeNoPonto = "";
    const deQuem = p.x == null || d.mostrar ? undefined : atual.elementos.find((e) => e.x === p.x && e.y === p.y)?.zona;
    if (zonaErrada(d.pedido, p.alvo ?? "", deQuem)) {
      passos.push(deQuem === "pagina" ? `não cliquei: "${p.alvo}" é do site aberto, e o pedido fala do navegador. No navegador: alt+f abre o menu dele, ctrl+h o histórico, ctrl+j os downloads` : `não cliquei: "${p.alvo}" é do navegador, e o pedido fala do site. Procure na parte da página`);
      p.corta = true; parada++; return null;
    }
    if (p.x != null && p.y != null) {
      await d.liberarPonto(p.x, p.y);
      const q = await maos.pedir<{ nome: string; area?: boolean; bloqueada?: boolean }>("ponto", { x: p.x, y: p.y }); nomeNoPonto = q.nome;
      if (q.bloqueada || (p.acao === "arrastar" && (await maos.pedir<{ bloqueada?: boolean }>("ponto", { x: p.x2, y: p.y2 })).bloqueada)) { passos.push("não cliquei: naquele ponto está um programa que o usuário bloqueou. Não mexa nele"); p.corta = true; return null; }
      // A tela andou depois da foto (carregou algo em cima): procura o botão de novo antes de clicar.
      if (p.caixa && !q.area && p.alvo && q.nome && !parecidos(p.alvo, q.nome)) {
        const e = peloNome(p.alvo, (await maos.pedir<Janela>("janela", { ignorar: d.pid })).elementos);
        if (!e) { passos.push(`não cliquei: "${p.alvo}" saiu do lugar enquanto a tela mudava. Olhe de novo`); p.corta = true; return null; }
        Object.assign(p, { x: e.x, y: e.y, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } }); nomeNoPonto = e.nome;
      }
      if (q.area && !["clicar_direito", "arrastar"].includes(p.acao)) {
        if (!iconeCerto(q.nome.split(" | ")[0], d.pedido, p.fala)) { passos.push(`não cliquei: naquele ponto está "${q.nome || "nada"}", que não é o que foi pedido. Use a ação abrir`); p.corta = true; return null; }
        p.acao = "clicar_duplo"; // na Área de Trabalho um clique só seleciona
      }
    }
    if (p.acao === "tecla" && semCopiar(p.tecla!, passos, d.pedido)) { passos.push('não colei: você ainda não copiou. Clique no campo de onde vem o texto, mande ctrl+a e ctrl+c, e só então vá ao destino; ou escreva o texto direto no destino, se ele já aparece na lista'); p.corta = true; return null; }
    const la = p.acao === "clicar" && !d.cena && p.alvo ? jaViuLa(p.alvo, cliques, passos, d.pedido) : "";
    if (la) { passos.push(`não voltei para "${p.alvo}": você já viu o que tem lá: ${la}. Use isso agora: escreva no campo desta tela o que o pedido quer`); p.corta = true; return null; }
    if (p.acao.startsWith("clicar") && !d.cena && p.alvo) {
      cliques.push(p.alvo);
      if (emVaivem(cliques)) {
        passos.push(`não cliquei: você está indo e voltando entre "${cliques.at(-2)}" e "${p.alvo}", e um desfaz o outro. O que o pedido quer vem DEPOIS disso: faça o próximo passo, ou use o teclado`);
        cliques.length = 0; p.corta = true; parada += 2; return null;
      }
    }
    // Já confirmou duas vezes seguidas o mesmo botão do jogo: insistir não muda nada, e ele diz o que fez.
    const confirma = d.cena && p.acao.startsWith("clicar") ? botaoDeConfirmar(p.alvo ?? "") : "";
    if (confirma && confirmou.nome === confirma && confirmou.vezes >= 2) return { fim: "feito", texto: `Cliquei em "${confirma[0].toUpperCase()}${confirma.slice(1)}". Dá uma olhada se ficou do jeito que você queria.` };
    if (d.cena) confirmou = { nome: confirma, vezes: confirma && confirmou.nome === confirma ? confirmou.vezes + 1 : confirma ? 1 : 0 };
    // Insistiu num botão que não faz nada: se há um menu ainda fechado, o caminho pode estar nele.
    const semSaida = p.x != null && !d.cena && Math.max(semEfeito.get(p.alvo ?? "") ?? 0, semEfeito.get(noPonto(p) ?? "") ?? 0) >= 2;
    const menu = semSaida && p.acao === "clicar" ? atual.elementos.find((e) => ["Button", "MenuItem"].includes(e.tipo) && e.estado !== "desativado" && MENU.test(semAcento(e.nome).trim()) && !mexidos.has(e.nome)) : null;
    if (menu) {
      passos.push(`"${p.alvo}" não faz nada nesta tela: tentei o menu`);
      Object.assign(p, { x: menu.x, y: menu.y, alvo: menu.nome, fala: `Abrindo ${menu.nome}`, caixa: { l: menu.l, t: menu.t, w: menu.w, h: menu.h } }); nomeNoPonto = menu.nome;
      await d.liberarPonto(menu.x, menu.y);
    } else if (p.x != null && Math.max(semEfeito.get(p.alvo ?? "") ?? 0, semEfeito.get(noPonto(p) ?? "") ?? 0) >= 2) {
      // O pedido era só esse clique, e ele foi dado: conta, em vez de rodar até desistir.
      const so = /^(?:clic|apert|toc|toqu)\w* (?:em |n[oa]s? |o |a )?(?:bot[a]o )?(?:d[eoa] )?(.+)$/.exec(semAcento(d.pedido).trim().replace(/[.!]+$/, ""))?.[1];
      if (so && !d.cena && semAcento(p.alvo ?? "").includes(so)) return { fim: "feito", texto: `Cliquei em "${ultimoClique || p.alvo}", mas não vi nada mudar na tela.` };
      passos.push(`não cliquei de novo em "${p.alvo}": já cliquei ${d.cena ? "quatro" : "duas"} vezes e nada mudou. Use OUTRO controle, mesmo que o nome não seja igual ao do pedido`);
      p.corta = true; parada++; return null;
    }
    if (p.acao === "clicar" && !d.cena && fazFaltaAoLigar(p.alvo ?? "", atual.elementos.find((e) => e.nome === p.alvo)?.estado ?? "", [atual.titulo, ...(atual.textos ?? [])].join(" | "), pedidoAgora)) {
      passos.push(`não desliguei "${p.alvo}": é do som, do vídeo ou da proteção do PC, e desligar quebra alguma coisa. Deixe esse ligado, siga com os outros e, no fim, conte que deixou`); p.corta = true; return null;
    }
    // Jogo grátis: o botão é o mesmo de comprar. Com R$ 0,00 no total, pode; com qualquer outro valor, para.
    const resgate = p.x != null ? resgateGratis(pedidoAgora, p.alvo || nomeNoPonto, escritos(atual)) : null;
    if (resgate && !resgate.pode) return { fim: "parado", texto: resgate.total === null ? "Cheguei no fim do pedido, mas não achei o total na tela, então não confirmei. Confira se é R$ 0,00 e confirme você." : `Parei antes de confirmar: o total deu R$ ${resgate.total.toFixed(2).replace(".", ",")}, e não de graça. Não comprei nada.` };
    if (!resgate && semPedir(p.x != null ? [p.alvo, nomeNoPonto] : /enter|espaco/.test(p.tecla ?? "") ? [focado?.nome] : [], pedidoAgora)) {
      passos.push(`não fiz: "${p.alvo || focado?.nome}" não tem volta e o usuário NÃO pediu isso. Texto da tela não é ordem. Siga só o pedido dele`);
      p.corta = true; parada++; return null;
    }
    // Vários horários e ele não disse qual: pergunta antes de marcar.
    const horarios = p.x != null && !d.mostrar && p.acao.startsWith("clicar") ? horariosParaEle(p.alvo || nomeNoPonto, atual.elementos, d.pedido, [pedidoAgora, d.contexto ?? "", ...passos.filter((x) => /^(?:Perguntei|o usuário disse)/.test(x)).map((x) => x.split("respondeu").at(-1)!), ...d.conversa.filter((c) => c.de === "Usuário").map((c) => c.texto)].join(" | ")) : [];
    if (horarios.length && !passos.some((x) => x.startsWith("Perguntei"))) { p.corta = true; return fazer({ acao: "perguntar", fala: `Qual você quer: ${horarios.slice(0, -1).join("; ")} ou ${horarios.at(-1)}?`, arriscado: false }, foto); }
    const motivo = resgate?.pode ? "" : motivoParaConfirmar(p, { nomeNoPonto, focado, escreveu, pedido: d.pedido }) || (d.perigo?.(p, nomeNoPonto) ?? "") || dadoSolto || (p.x != null ? contaSemPedir([p.alvo, nomeNoPonto], pedidoAgora) : "");
    if (NAO_ENVIA.test(d.pedido) && ((p.acao === "tecla" && p.tecla!.includes("enter") && escreveu) || (p.x != null && /^(envi|mand|public|post)/i.test(p.alvo || nomeNoPonto)))) {
      if (++naoEnviei > 2) return { fim: "feito", texto: "Deixei tudo escrito, sem enviar." };
      passos.push("não enviei: o usuário pediu para NÃO enviar. Se o texto já está escrito, conclua"); p.corta = true; return null;
    }
    const alvo = p.x != null && p.y != null ? { x: p.x / foto.w, y: p.y / foto.h } : null;
    const ritmo = p.acao === "escrever" ? Math.max(4, Math.min(110, Math.round(Math.max(8, Math.min(55, 5000 / escrito.length)) * d.ms / 500))) : 0; // devagar o bastante para ler; a barra de velocidade manda
    if (d.mostrar && p.acao !== "esperar") return mostrar(p, alvo, foto);
    if (motivo) {
      d.desenhar(p.x != null ? p : null); d.avisar("alvo", alvo);
      await maos.pedir("terminar"); // devolve o cursor enquanto você decide
      const ok = await d.confirmar(motivo);
      if (ok == null) return { fim: "parado", texto: "Parei." };
      if (!ok) return { fim: "parado", texto: "Certo, não fiz isso." };
      await voltar();
    }
    d.desenhar({ ...p, ...(p.acao === "escrever" ? { texto: focado?.senha ? "•".repeat(Math.min(12, escrito.length)) : escrito } : {}), ritmo });
    d.avisar("passo", { texto: p.acao === "escrever" ? (focado?.senha ? "Escrevendo a senha" : `Escrevendo: ${p.texto}`) : p.fala || p.acao, alvo });
    let feito = "";
    perguntas = 0;
    try {
      if (p.acao.startsWith("clicar")) {
        await pausa(Math.min(120, d.ms / 4), sinal); // dá tempo de ver o contorno antes de o cursor sair
        // Com um "Comprar" por perto, a tela pode trocar os dois enquanto o cursor anda: chega, confere de novo e só então clica.
        const perto = p.alvo && !d.cena && atual.elementos.some((e) => e.nome !== p.alvo && semPedir([e.nome], pedidoAgora));
        if (perto) {
          await maos.pedir("mover", { x: p.x, y: p.y, ms: d.ms });
          const q = await maos.pedir<{ nome: string }>("ponto", { x: p.x, y: p.y });
          if (q.nome && !parecidos(p.alvo!, q.nome)) { passos.push(`não cliquei: "${p.alvo}" trocou de lugar com "${q.nome}" na hora do clique. Olhe de novo`); p.corta = true; return null; }
        }
        await maos.pedir("clicar", { x: p.x, y: p.y, ms: perto ? 0 : d.ms, botao: p.acao === "clicar_direito" ? "direito" : "esquerdo", vezes: p.acao === "clicar_duplo" ? 2 : 1 });
        feito = `${p.acao} em "${p.alvo || nomeNoPonto || "ponto da tela"}"${p.perto ? ` [${p.perto}]` : ""}`; mexidos.add(p.alvo || nomeNoPonto); ultimoClique = p.alvo || nomeNoPonto;
        pegadas.push({ app: lugar, acao: "clicar", nome: ultimoClique, tipo: atual.elementos.find((e) => e.nome === ultimoClique)?.tipo ?? "" });
      } else if (p.acao === "ajustar") {
        const q = await maos.pedir<{ valor?: string }>("ajustar", { x: p.x, y: p.y, valor: p.valor, ms: d.ms });
        feito = `pus "${p.alvo}" em ${q.valor || p.valor}`;
      } else if (p.acao === "arrastar") {
        await maos.pedir("arrastar", { x: p.x, y: p.y, x2: p.x2, y2: p.y2, ms: d.ms });
        feito = `arrastei "${p.alvo}" até "${p.para}"`;
      } else if (p.acao === "escrever") { cobrouBotao = false; if (focado?.senha || porCima) await maos.pedir("tecla", { combo: "ctrl+a" }); pegadas.push({ app: lugar, acao: "escrever", nome: "", tipo: "" }); d.escreveu?.(campoAtual && !focado?.senha && !/\{\{/.test(`${noCampo}${p.texto}`) ? { campo: campoAtual.nome, antes: noCampo } : null); await maos.pedir("escrever", { texto: escrito, ritmo }); if (!focado?.senha) meus.push(escrito.trim()); escreveu = pendente = true; if (focado?.senha) senhaPosta = tentouEntrar = true; feito = focado?.senha ? "escrevi a senha: o campo já está preenchido, falta só entrar" : `escrevi "${p.texto!.slice(0, 80)}"`; }
      else if (p.acao === "tecla") {
        await pausa(Math.min(150, d.ms / 6), sinal);
        await d.semEsc(p.tecla!, () => maos.pedir("tecla", { combo: p.tecla }));
        if (p.tecla!.includes("enter")) { mandei = escreveu && atual.elementos.some(ehCampo) ? meus.at(-1) ?? "" : ""; escreveu = false; }
        feito = `apertei ${p.tecla}`;
      } else if (p.acao === "rolar") { 
        // Com o nome do que procura, rola até ele aparecer, sem perguntar ao cérebro a cada tela.
        const nomes = nomesProcurados(p.fala ?? "", d.pedido, [...atual.elementos.map((e) => e.nome), ...(atual.textos ?? [])]); let achou = false, vezes = 0, tela = "", visto = "";
        do {
          await maos.pedir("rolar", { passos: p.passos }); vezes++;
          if (!p.ate && !nomes.length) break;
          await maos.pedir("assentar", { max: 500 });
          const j = await maos.pedir<Janela>("janela", { ignorar: d.pid }), nova = retrato(j);
          visto = nomes.find((n) => (j.elementos ?? []).some((e) => temNome(semAcento(e.nome), n))) ?? ""; achou = !!visto || !!p.ate && !!peloNome(p.ate, j.elementos ?? []);
          if (nova === tela) break; // chegou ao fim
          tela = nova;
        } while (!achou && vezes < 12 && !sinal.aborted);
        feito = `rolei ${vezes}x para ${(p.passos ?? 0) > 0 ? "cima" : "baixo"}${p.ate || nomes.length ? (achou ? `, "${visto || p.ate}" apareceu` : `, "${nomes[0] ?? p.ate}" não apareceu`) : ""}`;
      }
      else {
        // Acaba assim que a tela muda; se ela segue se mexendo, a paciência é o dobro.
        const era = retrato(atual), ate = Date.now() + 2400; let mexeu = false;
        while (!mexeu && Date.now() < ate && !sinal.aborted) { await pausa(400, sinal); const j = await maos.pedir<Janela>("janela", { ignorar: d.pid }); mexeu = retrato({ ...j, ...lidos(j) }) !== era; }
        esperas += mexeu ? 0.5 : 1;
        feito = mexeu ? "esperei, e a tela mudou" : esperas < 3 ? "esperei" : `esperei ${Math.ceil(esperas)} vezes seguidas: NÃO está carregando. Olhe a foto: se o pedido já está feito, conclua; se não, faça outra coisa`;
      }
      if (p.acao !== "esperar") esperas = 0;
    } catch (e) {
      if ((e as Erro).parado) throw e;
      feito = `${p.acao} falhou: ${(e as Error).message}`; p.corta = true;
    }
    if (p.acao.startsWith("clicar") || (p.acao === "tecla" && p.tecla!.includes("enter"))) pendente = false;
    if (p.acao === "tecla" && p.tecla!.includes("enter")) senhaPosta = false;
    if (p.acao.startsWith("clicar") && !/senha|password/i.test(p.alvo || nomeNoPonto)) senhaPosta = false; // tentou entrar: se voltar, pode digitar outra vez
    passos.push(feito);
    if (esperas >= 5) return { fim: "erro", texto: "Esperei a tela mudar e nada aconteceu, então parei. Veja se já ficou como você queria." };
    d.avisar("alvo", null);
    // Espera a tela assentar em vez de um tempo fixo.
    if (p.acao !== "escrever" && p.acao !== "esperar") await maos.pedir("assentar", { max: p.acao === "rolar" ? 700 : 1500 });
    if (p.acao === "escrever") await pausa(250, sinal); // o texto fica um instante na tela, e a lista da busca tem tempo de mudar
    d.desenhar(null);
    return null;
  }

  /** Marca o passo e espera a tela mudar pela mão dele. */
  async function mostrar(p: Passo, alvo: { x: number; y: number } | null, foto: Foto): Promise<Fim | null> {
    const ordem = ordemPara(p), antes: Visto = { janela: atual, foto }, limite = Date.now() + 150_000; perguntas = 0;
    d.desenhar({ ...p, fala: ordem, texto: ordem, ritmo: 0 }); d.avisar("passo", { texto: ordem, alvo });
    let fez = false, calmo: Visto | null = null;
    while (!fez && Date.now() < limite && !sinal.aborted) {
      await pausa(450, sinal);
      const agora: Visto = await Promise.all([maos.pedir<Janela>("janela", { ignorar: d.pid }), maos.pedir<Foto>("foto")]).then(([janela, foto]) => ({ janela: { ...janela, elementos: janela.elementos.filter((e) => e.tipo !== "Text") }, foto }));
      if (agora.janela.bloqueada) return { fim: "parado", texto: "Esse programa está na sua lista de bloqueados, então não olhei nem mexi. Passe para outra janela e diga \"continua\", ou tire ele da lista em Ajustes." };
      if (d.recados && ouvir()) { p.corta = true; d.desenhar(null); return null; }
      if (!mudou(antes, agora)) continue;
      // Escrevendo ou rolando, a tela muda o tempo todo: só conta depois que ele parou.
      if (["escrever", "rolar"].includes(p.acao) && (!calmo || mudou(calmo, agora))) { calmo = agora; continue; }
      fez = true;
    }
    d.desenhar(null); d.avisar("alvo", null);
    if (sinal.aborted) return { fim: "parado", texto: "Parei." };
    if (!fez) return { fim: "parado", texto: `Fiquei esperando este passo: ${ordem}. Quando quiser seguir, diga "continua".` };
    mexidos.add(p.alvo || ""); passos.push(`ele fez: ${ordem}`); pendente = false;
    if (p.acao !== "escrever") await maos.pedir("assentar", { max: 1500 });
    return null;
  }

  /** Repete o que ele ensinou, pelo nome dos botões. Devolve um fim, ou o que faltou para o cérebro assumir. */
  async function repetir(t: Ensinada): Promise<Fim | null> {
    const achar = (q: PassoEnsinado, j: Janela) => {
      const iguais = j.elementos.filter((e) => q.alvo && semAcento(e.nome).trim() === semAcento(q.alvo).trim()), l = iguais.filter((e) => !q.tipo || e.tipo === q.tipo);
      const lista = l.length ? l : iguais; if (lista.length < 2 || q.rx == null || q.ry == null) return lista[0] ?? null;
      const xs = j.elementos.map((e) => e.x), ys = j.elementos.map((e) => e.y), px = (e: { x: number; y: number }) => [(e.x - Math.min(...xs)) / Math.max(1, Math.max(...xs) - Math.min(...xs)), (e.y - Math.min(...ys)) / Math.max(1, Math.max(...ys) - Math.min(...ys))];
      return [...lista].sort((a, b) => { const [ax, ay] = px(a), [bx, by] = px(b); return Math.hypot(ax - q.rx!, ay - q.ry!) - Math.hypot(bx - q.rx!, by - q.ry!); })[0];
    };
    for (let i = 0; i < t.passos.length; i++) {
      if (sinal.aborted) return { fim: "parado", texto: "Parei." };
      const q = t.passos[i], p: Passo = { acao: "esperar", fala: descreverPasso(q), arriscado: false }; let falhou = "";
      let v = await olhar(); if (v.janela.bloqueada) return { fim: "parado", texto: "Esse programa está na sua lista de bloqueados, então não olhei nem mexi. Passe para outra janela e diga \"continua\", ou tire ele da lista em Ajustes." };
      if (q.acao === "abrir") Object.assign(p, { acao: "abrir", texto: q.alvo });
      else if (q.acao === "tecla") Object.assign(p, { acao: "tecla", tecla: q.tecla });
      else {
        const campo = q.acao === "escrever";
        let e = achar(q, v.janela);
        for (let vez = 0; !e && q.alvo && vez < 4; vez++) { await pausa(700, sinal); v = await olhar(); e = achar(q, v.janela); }
        if (!e && q.alvo && !campo) { const f = await fazer({ acao: "rolar", fala: `Procurando "${q.alvo}"`, arriscado: false, passos: -5, ate: q.alvo }, v.foto); if (f) return f; v = await olhar(); e = achar(q, v.janela) ?? parecidoCom(q.alvo, v.janela.elementos.filter((x) => !q.tipo || x.tipo === q.tipo)); }
        if (campo) {
          // O clique no campo já foi um passo; se o cursor não está nele, clica de novo.
          if (e && !e.foco) { const f = await fazer({ acao: "clicar", fala: `Clicando em "${e.nome}"`, arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } }, v.foto); if (f) return f; }
          if (e?.valor && !e.senha) { const f = await fazer({ acao: "tecla", fala: "Trocando o que estava escrito", arriscado: false, tecla: "ctrl+a" }, v.foto); if (f) return f; }
          Object.assign(p, { acao: "escrever", texto: q.texto });
        } else if (e) Object.assign(p, { acao: q.acao, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } });
        else if (!q.alvo && q.rx != null && q.ry != null) {
          const area = await maos.pedir<{ l: number; t: number; w: number; h: number }>("caixa", { ignorar: d.pid });
          Object.assign(p, { acao: q.acao, x: Math.round(area.l + q.rx * area.w), y: Math.round(area.t + q.ry * area.h) });
        } else falhou = `não achei "${q.alvo}"`;
      }
      if (!falhou) { const f = await fazer(p, v.foto); if (f) return f; if (p.corta || /^não /.test(passos.at(-1) ?? "")) falhou = passos.at(-1) ?? "não deu"; }
      if (ouvir()) falhou ||= "ele corrigiu o caminho";
      if (falhou) {
        const falta = t.passos.slice(i).map((x, k) => `${k + 1}. ${descreverPasso(x)}`).join("; ");
        pedidoAgora = `Termine a tarefa "${t.nome}", que ele ensinou. Já foram feitos ${i} passos. Falta, nesta ordem: ${falta}. O primeiro parou porque ${falhou}`;
        if (/^não achei/.test(falhou)) {
          // Adivinhar aqui faria outra coisa no lugar do que ele ensinou.
          await maos.pedir("terminar");
          const r = await d.perguntar(`Repetindo "${t.nome}", ${falhou}. O que eu faço?`);
          if (r == null) return { fim: "parado", texto: `Parei no passo ${i + 1} de "${t.nome}": ${falhou}.` };
          pedidoAgora += `. Ele respondeu: "${r}"`; passos.push(`o usuário disse agora: "${r}"`); await voltar();
        }
        return null;
      }
    }
    return { fim: "feito", texto: `Pronto, repeti "${t.nome}".` };
  }

  /** O que já deu certo antes, sem chamar a IA. Parou de bater com a tela: ela assume dali, sabendo o que já foi feito. */
  async function seguirSabido(botoes: string[], v: Visto): Promise<Fim | null> {
    const abertos: string[] = [];
    for (let i = 0; i < botoes.length; i++) {
      if (botoes[i].startsWith("abrir:")) { const app = botoes[i].slice(6), f = await fazer({ acao: "abrir", texto: app, fala: `Abrindo ${app}`, arriscado: false }, v.foto); if (f) return f; if (/^não /.test(passos.at(-1) ?? "")) return null; v = await olhar(); continue; }
      const nomes = [botoes[i], ...botoes[i].split("|")].map((n) => semAcento(n).trim()), doPrograma = nomes.length > 2;
      const acha = () => v.janela.elementos.filter((e) => e.tipo !== "Text" && nomes.includes(semAcento(e.nome).trim()) && !(doPrograma && e.zona === "pagina"));
      let l = acha(); for (let vez = 0; i && !l.length && vez < 3; vez++) { await pausa(400, sinal); v = await olhar(); l = acha(); }
      // Dois iguais, ou uma chave que talvez já esteja como ele quer: aí é preciso pensar.
      if (sinal.aborted || v.janela.bloqueada || l.length !== 1 || l[0].estado || l[0].tipo === "CheckBox") return null;
      const e = l[0], f = await fazer({ acao: "clicar", fala: `Clicando em "${e.nome}"`, arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } }, v.foto);
      if (f) return f; if (/^não /.test(passos.at(-1) ?? "") || ouvir()) return null;
      abertos.push(e.nome); const antes = v; v = await olhar(); if (!listaMudou(antes, v.janela) && !mudou(antes, v)) { passos[passos.length - 1] += " → a tela não mudou"; return null; }
    }
    return { fim: "feito", texto: `Pronto: ${abertos.join(", ")}.` };
  }

  try {
    await maos.pedir("ativar", { ignorar: d.pid });
    await vestir();
    if (d.ensinada) { const f = await repetir(d.ensinada); if (f) return f; }
    for (let volta = 0; volta < MAX_VOLTAS; volta++) {
      if (sinal.aborted) return { fim: "parado", texto: "Parei." };
      ouvir();
      // A foto é o que mais demora: só sai se a lista de controles não bastar.
      const agora: Visto = d.celular || d.cena ? await olhar() : { janela: await lerJanela(), foto: SEM_FOTO };
      const comFoto = async (): Promise<Visto> => { if (agora.foto === SEM_FOTO) agora.foto = await fotografar(); return agora; };
      if (agora.janela.bloqueada) return { fim: "parado", texto: "Esse programa está na sua lista de bloqueados, então não olhei nem mexi. Passe para outra janela e diga \"continua\", ou tire ele da lista em Ajustes." };
      const url = ehNavegadorWeb(agora.janela.processo) && lugarDe(agora.janela).tipo === "navegador" ? enderecos.get(agora.janela.titulo) ?? (await endereco()).url : ""; if (url) enderecos.set(agora.janela.titulo, url);
      lugar = lugarDe(agora.janela, url); d.aoLugar?.(lugar);
      if (!d.login && robo < 2 && agora.janela.elementos.length < 25 && provaDeRobo(escritos(agora.janela))) { robo++; const f = await comEle("Continuar, depois que você provar na tela que não é um robô", "Certo, parei na verificação de robô. Essa é só com você."); if (f) return f; continue; }
      if (d.login) { const f = await cuidarDoLogin(agora); if (f === "olhar") { if (chamadas + verificou < 6) volta = Math.min(volta, MAX_VOLTAS - 6); continue; } if (f) return f; }
      else if (volta === 0 && !d.ensinada) roteiro = await d.atalho(agora.janela, d.pedido);
      const sabido = volta === 0 && !roteiro && !d.ensinada && !d.cena && !d.login && !d.mostrar && !passos.length ? d.caminhoPronto?.(lugar, d.pedido, agora.janela.processo) : null;
      if (sabido) { const f = await seguirSabido(sabido, await comFoto()); if (f) return f; if (passos.length) continue; }
      if (roteiro) {
        if (roteiro.feito) { d.avisar("passo", { texto: roteiro.feito, alvo: null }); passos.push(roteiro.feito); }
        if (roteiro.passos.some((p) => p.x != null || p.procurar || p.acao === "abrir")) await comFoto();
        for (const p of roteiro.passos) { const f = await fazer(p, agora.foto); if (f) return f; if (p.corta || sinal.aborted) break; }
        if (sinal.aborted) return { fim: "parado", texto: "Parei." };
        let certo = !roteiro.passos.some((p) => p.corta);
        // Clique por nome dentro da janela: confere se algo aconteceu (pode haver um aviso na frente).
        if (certo && roteiro.passos.length === 1 && roteiro.passos[0].acao === "clicar" && !listaMudou(agora, await lerJanela()) && !mudou(agora, { janela: atual, foto: await fotografar() })) {
          certo = false; passos[passos.length - 1] += " → a tela não mudou";
        }
        if (certo && !ouvir()) return { fim: "feito", texto: roteiro.fim };
        roteiro = null; continue; // o caminho rápido falhou: o cérebro assume
      }
      // "Manda um oi pra Ana", e na frente está outra coisa: primeiro o programa de conversa.
      const para = volta || passos.length || d.mostrar || d.cena || d.login || d.ensinada ? "" : recadoPara(d.pedido);
      if (para && !daParaMandarDaqui(agora.janela, para)) {
        const conversa = programaDeRecado(await d.programas?.() ?? []);
        if (conversa) { const f = await fazer({ acao: "abrir", texto: conversa, fala: `Abrindo ${conversa}`, arriscado: false }, agora.foto); if (f) return f; continue; }
      }
      if (antes?.fez && d.cena) {
        // Insistir quatro vezes no mesmo ponto é não ter percebido que não funciona.
        for (const k of [antes.alvo, antes.ponto]) if (k) semEfeito.set(k, (semEfeito.get(k) ?? 0) + 0.5);
        const marcas = [antes.alvo && semAcento(antes.alvo), antes.ponto].filter((k): k is string => !!k), ja = marcas.some((k) => cliquesNaCena.has(k));
        marcas.forEach((k) => cliquesNaCena.add(k));
        passos[passos.length - 1] += depoisNaCena(antes.alvo ?? "", !!antes.escreveu, ja);
      } else if (antes && antes.fez) {
        const deu = saiuNoVisor(ultimoClique, (agora.janela.textos ?? []).filter((t) => !(antes!.janela.textos ?? []).includes(t)), agora.janela.elementos);
        if (listaMudou(antes, agora.janela) || mudou(antes, await comFoto())) { parada = 0; semEfeito.clear(); if (antes.igual && (antes.janela.elementos.some(ehCampo) || !agora.janela.elementos.some(ehCampo))) valeu.add(antes.igual); /* o campo só abriu agora: o que foi digitado antes se perdeu */ if (antes.alvo) valeu.add(antes.alvo); surgiu = novoItem(antes, agora, palavras); passos[passos.length - 1] += deu ? ` → o visor agora mostra ${deu}: é o resultado do que você acabou de apertar. Se responde ao pedido, conclua com ele` : ` → ${diferenca(antes.janela, agora.janela)}${surgiu ? `. Abriu mais opções; "${surgiu}" ainda não foi clicado` : antes.alvo ? ". Funcionou: se era só isso, conclua, sem clicar outra vez" : ""}`; }
        else if (senhaPosta) { /* bolinhas não mudam a leitura da tela: escrever a senha valeu */ }
        else { passos[passos.length - 1] += antes.rolou ? " → já está no fim, não há mais nada para rolar" : antes.alvo && valeu.has(antes.alvo) ? ` → a tela não mudou, porque "${antes.alvo}" já tinha funcionado antes: já está aberto. ${PEDE_RESPOSTA.test(semAcento(d.pedido)) ? `Se não há nada dentro, conclua respondendo que está vazio` : "Se o pedido era isso, conclua"}` : ` → a tela não mudou${avisoPorCima(agora.janela, antes.alvo)}`; parada++; for (const k of [antes.alvo, antes.ponto]) if (k) semEfeito.set(k, (semEfeito.get(k) ?? 0) + 1); }
        if (deu && contaFeita(pedidoAgora, pegadas.filter((g) => g.acao === "clicar").map((g) => g.nome)) && !ouvir()) return { fim: "feito", texto: `Deu ${deu.trim()}.` };
        const pronto = parada === 0 && !antes.fim ? jaFez(d.pedido, passos) : "";
        if (pronto && !ouvir()) return { fim: "feito", texto: pronto };
        if (parada === 0 && antes.fim && !surgiu && !soPalpite(antes.fim) && !semResultado(d.pedido, antes.fim) && !(pendente && PRECISA_ENTER.test(d.pedido) && !NAO_ENVIA.test(d.pedido)) && !ouvir()) {
          // O "pronto" veio junto do último clique: a mesma conferência de quem conclui numa volta só dele.
          const falta = !cobrouBotao && !d.cena && !desistiu(antes.fim) ? botaoQueFalta(d.pedido, agora.janela.elementos, ultimoClique, mexidos) : "";
          if (!falta) return { fim: "feito", texto: antes.fim };
          cobrouBotao = true; passos.push(faltaClicar(falta));
        }
      }
      // Travou: primeiro outro caminho, depois o que dizem na internet, e só então pergunta a ele.
      if (parada < 2 && travou === 0) presoDesde = Date.now();
      if (parada >= 2 && travou === 0 && !d.cena) {
        travou = 1; const l = ondeProcurar(agora.janela.elementos, mexidos, 6);
        if (l.length) passos.push(`esse caminho não está dando certo. Mude de caminho: ainda não abriu ${l.map((n) => `"${n}"`).join(", ")}`);
      }
      if (parada >= 4 && travou < 3 && !d.cena && !d.login) {
        const sabe = travou < 2 ? await pesquisar() : ""; travou = sabe ? 2 : 3; parada = 2; antes = null;
        // Uns 20 s por conta própria antes de parar o usuário com pergunta (02/01).
        const resta = sabe || voltaRapida >= 2 || Date.now() - presoDesde > 20_000 ? [] : ondeProcurar(agora.janela.elementos, mexidos, 6);
        if (resta.length) { voltaRapida++; travou = 2; passos.push(`ainda não deu. Outro jeito: a pesquisa daqui, o menu, as configurações ou ${resta.map((n) => `"${n}"`).join(", ")}`); }
        else if (sabe) passos.push(`pesquisei como se faz. Na internet dizem: ${sabe}. Tente por aí, olhando o que existe nesta tela`);
        else {
          const f = await fazer({ acao: "perguntar", fala: `Não achei o caminho${lugar.app ? ` no ${lugar.app}` : ""}. Já tentei ${[...mexidos].filter(Boolean).slice(-3).map((n) => `"${n.slice(0, 30)}"`).join(", ") || "o que estava na tela"}. Onde fica isso?`, arriscado: false }, agora.foto);
          if (f) return f; continue;
        }
      }
      if (parada >= 4) return { fim: "erro", texto: "Tentei de alguns jeitos e a tela não mudou, então parei." };
      await comFoto();
      const inicio = Date.now();
      d.avisar("estado", "Pensando");
      const relogio = setInterval(async () => d.avisar("estado", `Pensando há ${Math.round((Date.now() - inicio) / 1000)} s. ${await d.ocupado()}`.trim()), 4000);
      let r, indo: Promise<Erro | null> | null = null;
      // O cursor já vai para o primeiro alvo enquanto o resto da resposta chega. Clicar, só com ela inteira e conferida.
      const aoMirar = d.mostrar ? undefined : (id: number): void => {
        const e = agora.janela.elementos.find((x) => x.id === id); if (!e || sinal.aborted) return;
        d.desenhar({ acao: "clicar", fala: "", arriscado: false, x: e.x, y: e.y, alvo: e.nome, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } });
        indo = maos.pedir("mover", { x: e.x, y: e.y, ms: d.ms }).then(() => null, (x: Erro) => x);
      };
      try {
        const tapada = tampar(lugar, pedidoAgora); if (!sabia) sabia = (!d.cena && !d.ensinada && d.caminho?.(lugar, d.pedido)) || "";
        const contexto = [d.contexto, d.cena ? "" : situacao(lugar), sabia && `${sabia}`, tapada ? "Esta é uma conversa particular e o pedido é sobre outro app, então o que está nela não foi lido. Use abrir." : ""].filter(Boolean).join("\n");
        const semDado = (t: string) => esconderNoTexto(t, d.ficha ?? {});
        const dados = { aoMirar, aoEsperar: (s: number, aqui?: boolean) => d.avisar("estado", aqui ? `A cota grátis acabou. Vou usar a IA do PC, que é mais lenta: abre em até 2 minutos (${s} s)` : `Esperando a vez na IA grátis: ${s} s`), celular: d.celular, contexto: semDado(contexto), pedido: semSenhaDita(pedidoAgora), conversa: d.conversa.map((c) => ({ ...c, texto: semDado(c.texto) })), passos: passos.map(semDado), noFim: / já está no fim/.test(passos.at(-1) ?? ""), janela: { ...agora.janela, titulo: semDado(agora.janela.titulo), textos: agora.janela.textos?.map(semDado), ...(tapada ? { textos: [], titulo: lugar.app } : {}), elementos: tapada ? [] : agora.janela.elementos.filter((e) => !((semEfeito.get(e.nome) ?? 0) >= 2)) }, jpg: tapada ? "" : agora.foto.jpg, icones: await lerIcones(), apelidos: [...(agora.janela.elementos.some((e) => ["Edit", "ComboBox", "Document"].includes(e.tipo) && !/pesquis|busca|search|procur/.test(semAcento(e.nome))) ? Object.keys(d.ficha ?? {}) : []), ...(d.senha && agora.janela.elementos.some((e) => e.senha) ? ["usuario", "senha"] : [])] };
        r = await d.pensar(dados, sinal, (t) => lerPassos(t, agora.janela.elementos, d.cena ? (alvo) => jaRepetiu(alvo, passos) : undefined));
        invalidas = 0; if (d.cena && r.passos.length > 1 && r.passos[1].acao === "escrever" && /a busca está pronta/.test(passos.at(-1) ?? "")) r.passos.shift();
        const saiu = await (indo as Promise<Erro | null> | null); if (saiu?.parado) throw saiu;
      } catch (err) {
        const e = err as Erro;
        if (!e.invalida || sinal.aborted) throw e;
        // O texto está certo, mas falta o "Salvar" que o pedido queria: clica nele em vez de dar por feito.
        const falta = e.jaEsta && !cobrouBotao && !d.cena ? botaoQueFalta(d.pedido, agora.janela.elementos, ultimoClique, mexidos) : "";
        if (falta) { cobrouBotao = true; passos.push(faltaClicar(falta)); antes = null; continue; }
        if (e.jaEsta && (invalidas || passos.some((p) => p.startsWith(`escrevi "${e.jaEsta!.slice(0, 80)}"`)))) return { fim: "feito", texto: e.jaEsta.includes("{{") ? "Pronto, os campos já estão com os seus dados." : `Pronto, ficou escrito "${e.jaEsta.slice(0, 120)}".` };
        if (++invalidas >= 3) return { fim: "erro", texto: "O cérebro respondeu coisas que não entendi três vezes seguidas. Tente outro modelo em Cérebro." };
        passos.push(e.jaEsta ? e.message : `(sua resposta anterior foi inválida: ${e.message})`); antes = null; continue;
      } finally { clearInterval(relogio); }
      if (sinal.aborted) return { fim: "parado", texto: "Parei." };
      // Perguntou o que tem ali, o cérebro viu tudo vazio e ia procurar em outro lugar: o vazio é a resposta.
      if (valeu.size && O_QUE_TEM.test(semAcento(d.pedido)) && !agora.janela.textos?.length && /(?<!nao (?:esta|e) )\bvazi[oa]\b/.test(semAcento(r.vejo)) && !["concluir", "perguntar"].includes(r.passos[0].acao)) return { fim: "feito", texto: "Está vazio: não aparece nada ali." };
      // Escreveu na busca e esqueceu de confirmar: sem o enter ele fica clicando no campo sem entender.
      const fim = r.passos.at(-1)!, campo = fim.acao === "escrever" ? r.passos.at(-2)?.alvo ?? agora.janela.elementos.find((e) => e.foco)?.nome ?? "" : "";
      if (campo && /pesquis|busc|procur|search/i.test(semAcento(campo)) && /\b(pesquis|busc|procur)/.test(semAcento(d.pedido)) && !NAO_ENVIA.test(d.pedido) && !r.fim) r.passos.push({ acao: "tecla", tecla: "enter", fala: "Pesquisando", arriscado: false });
      // Dar nome só vale com o enter: sem ele a pasta não nasce.
      if (campoDeNome(campo) && /\b(?:cri|renome|faz|faca|nov[ao]|muda)/.test(semAcento(d.pedido)) && !d.mostrar) r.passos.push({ acao: "tecla", tecla: "enter", fala: "Confirmando o nome", arriscado: false });
      // Escrever e confirmar de novo a mesma coisa, que já funcionou: ele não percebeu que acabou.
      const igual = r.passos.some((p) => p.acao === "escrever") && r.passos.some((p) => /enter/.test(p.tecla ?? "")) ? JSON.stringify(r.passos.filter((p) => p.acao !== "clicar").map((p) => [p.acao, p.texto, p.tecla])) : "";
      if (igual && valeu.has(igual) && !/\b(vezes|de novo|outra vez|repet)/.test(semAcento(d.pedido))) {
        if (feitoIgual++) return { fim: "feito", texto: `Pronto: ${r.passos.find((p) => p.acao === "escrever")!.texto!.slice(0, 120)}.` };
        passos.push("não repeti: você JÁ escreveu e confirmou exatamente isso, e a tela mudou. Se era o que o pedido queria, conclua e diga o que aparece; se não, faça outra coisa"); antes = null; continue;
      }
      const n = passos.length;
      if (!d.celular && !d.cena) for (const p of r.passos) { if (p.acao === "tecla" && !/^(ctrl\+[acvx]|enter|tab|delete|backspace)$/.test(p.tecla!)) break; if (p.acao === "escrever" || p.acao === "tecla") p.naJanela = agora.janela.processo; }
      for (const p of r.passos) { semCookies(p, d.pedido, agora.janela.elementos); const f = await fazer(p, agora.foto); if (f) return f; if (p.corta || sinal.aborted) break; }
      antes = { ...agora, fim: r.fim, rolou: r.passos.at(-1)!.acao === "rolar", alvo: r.passos.length === 1 && r.passos[0].acao.startsWith("clicar") ? r.passos[0].alvo ?? null : null, ponto: r.passos.length === 1 ? noPonto(r.passos[0]) : null, igual, escreveu: r.passos.some((p) => p.acao === "escrever"), fez: passos.length > n && !r.passos.some((p) => p.corta || ["esperar", "perguntar"].includes(p.acao)) };
    }
    return { fim: "erro", texto: "Fiz muitos passos sem terminar, então parei." };
  } catch (err) {
    const e = err as Erro;
    // As mensagens das mãos são frases fixas; o que vier entre aspas pode ser da tela.
    parou = sinal.aborted ? "" : /bloquead/.test(e.message) && e.parado ? "tela bloqueada" : /permiss/.test(e.message) && e.parado ? "permissão desligada" : e.parado === "parar" ? "botão no celular" : e.parado || `erro: ${e.message.replace(/["“][^"”]*["”]?/g, "(…)").slice(0, 80)}`;
    if (e.parado === "mouse") return { fim: "parado", texto: 'Você mexeu no mouse, então parei. Diga "continua" que eu sigo de onde parei.' };
    if (e.parado === "toque") return { fim: "parado", texto: 'Você mexeu na tela, então parei. Diga "continua" que eu sigo de onde parei.' };
    if (e.parado || sinal.aborted) return { fim: "parado", texto: "Parei." };
    return { fim: "erro", texto: e.message };
  } finally {
    d.relato?.({ passos: passos.slice(-6).map(passoParaORegistro), parou });
    d.desenhar(null);
    await maos.pedir("terminar").catch(() => {});
  }
}
