import { COMO_RESOLVER } from "./guias";
import { semAcento } from "../texto";
import { siteConhecido } from "../../actions/sites";
import { emDigitos } from "./conta";
import { grade, lugarUnico, type Area, type ModoOrganizar } from "../layoutJanelas";
import type { Atalho, Focado, Janela, Maos, Passo } from "./tipos";
import { comandoDoNavegador, NAVEGA, paginaInterna, porZonas, semNavegador, type NoNavegador } from "./navegador";
import { ehDoPrograma, ehNavegador, type JanelaAberta } from "./programas";

/**
 * Fechar, minimizar, pôr lado a lado, aba nova, atualizar a página (24/12): o que o Windows faz na
 * hora não precisa de foto nem de cérebro. Fechar é o mesmo do X: quem tem coisa por salvar pergunta.
 */
export type Gesto =
  | { op: "fechar" | "minimizar" | "maximizar" | "restaurar"; alvo: string; /** Ele disse "todas": não há o que conferir. */ todas?: true }
  | { op: "fechar_tudo" | "minimizar_tudo"; /** "Menos o Discord". */ menos?: string[] }
  | { op: "outra_tela"; alvo: string }
  | { op: "lado_a_lado"; alvos: string[]; quantas?: number }
  | { op: "esperar"; ms: number }
  | { op: "aba"; nome: string; fechar?: true }
  | NoNavegador
  | { op: "lugar"; alvo: string; modo: ModoOrganizar }
  | { op: "tecla"; combo: string; fala: string; soNavegador: boolean };

const TECLAS: [RegExp, string, string, boolean][] = [
  [/^(?:abr\w*|cri\w*) (?:uma |outra )?(?:nova )?(?:aba|janela|guia) (?:anonima|privada)$/, "ctrl+shift+n", "Abri uma janela anônima", true],
  [/^(?:abr\w*|cri\w*) (?:uma |mais uma |outra )?(?:nova aba|aba nova|aba)$|^(?:nova aba|aba nova)$/, "ctrl+t", "Abri uma aba nova", true],
  [/^fech\w* (?:a |essa |esta )?(?:aba|guia)(?: atual| aberta)?$/, "ctrl+w", "Fechei a aba", true],
  [/^(?:reabr\w*|abr\w* de novo|traz\w* de volta) (?:a |essa )?(?:ultima )?aba(?: fechada| que (?:eu )?fechei(?: sem querer)?)?$|^abr\w* (?:a )?(?:ultima )?aba (?:fechada|que (?:eu )?fechei(?: sem querer)?)$/, "ctrl+shift+t", "Reabri a aba", true],
  [/^(?:vai |ir |pass\w* |troc\w* |mud\w* )?(?:pra|para|para a|de)? ?(?:a )?(?:proxima aba|outra aba|aba)$/, "ctrl+tab", "Troquei de aba", true],
  [/^(?:vai |volt\w* )?(?:pra |para )?(?:a )?aba anterior$/, "ctrl+shift+tab", "Voltei uma aba", true],
  [/^(?:(?:da|aperta) (?:um )?f5)$|^(?:atualiz\w*|recarreg\w*|f5)(?: (?:a |essa |esta )?(?:pagina|site|aba|tela))?$/, "f5", "Atualizei a página", true],
  [/^volt\w* (?:uma |a |pra |para )?(?:a )?pagina(?: anterior| de antes)?$/, "alt+esquerda", "Voltei uma página", true],
  [/^(?:avanc\w*|vai pra frente) (?:uma |a )?pagina$/, "alt+direita", "Avancei uma página", true],
  [/^(?:tir\w*|faz|bat\w*) (?:um |uma )?(?:print|captura)(?: d[aoe] (?:tela|pc))?$|^print\w*(?: (?:a |essa |esta )?tela| isso)?$/, "win+printscreen", "Tirei o print (fica em Imagens, Capturas de Tela)", false],
  [/^desfa(?:z|ca)(?: isso)?$/, "ctrl+z", "Desfiz", false],
  [/^selecion\w* tudo$/, "ctrl+a", "Selecionei tudo", false],
  [/^copi[ae]r?(?: (?:iss[oa]|a selecao|o (?:texto )?selecionado))?$/, "ctrl+c", "Copiei", false],
  [/^(?:desc|rol)\w*(?: a| mais| um pouco| pra baixo| para baixo)*(?: pagina| tela)?(?: mais| um pouco| pra baixo| para baixo)*$/, "pagedown", "Desci a página", false],
  [/^(?:sob\w*|rol\w* (?:pra|para) cima)(?: a| mais| um pouco)*(?: pagina| tela)?(?: mais| um pouco)*$/, "pageup", "Subi a página", false],
  [/^col[ae]r?(?: (?:aqui|ai|o print|a imagem))?$/, "ctrl+v", "Colei", false],
  [/^(?:vai |sob\w* |rol\w* )?(?:pro |para o |ate o )?(?:topo|(?:comeco|inicio) (?:da pagina|do site)|topo (?:da pagina|do site))$/, "ctrl+home", "Fui para o topo", false],
  [/^(?:vai |desc\w* |rol\w* )?(?:pro |para o |ate o )?(?:fim|final) (?:da pagina|do site)$/, "ctrl+end", "Fui para o fim", false],
  [/^refa(?:z|ca)(?: isso| o que (?:eu )?desfiz)?$/, "ctrl+y", "Refiz", false],
  [/^recort\w*(?: (?:iss[oa]|a selecao|o (?:texto )?selecionado))?$/, "ctrl+x", "Recortei", false],
  [/^(?:abr\w* (?:a )?(?:tela|janela) de impressao|imprim\w* (?:iss[oa]|(?:a |essa |esta )?pagina|(?:o |esse |este )?documento))$/, "ctrl+p", "Abri a impressão: confira e aperte Imprimir", false],
  [/^(?:abr|mostr)\w* (?:o )?historico d[ae] (?:area de transferencia|copia|(?:o )?que (?:eu )?copiei)$|^(?:mostr\w*|ver?|abr\w*) (?:tudo )?(?:o )?que (?:eu )?copiei$/, "win+v", "Abri o que você copiou", false],
  [/^(?:tir|faz)\w* (?:um )?print (?:de )?(?:so )?(?:uma |um |d[ae]ss?[ea] )?(?:parte|pedaco|area)(?: da tela)?$|^(?:recort\w* (?:a |um pedaco da )tela|abr\w* (?:a )?ferramenta de captura)$/, "win+shift+s", "Arraste para escolher o pedaço da tela", false],
  [/^(?:mostr\w*|abr\w*|ver?) (?:todas )?(?:as |minhas )?janelas(?: abertas)?$|^(?:abr\w* )?(?:a )?visao de tarefas$/, "win+tab", "Mostrei as janelas abertas", false],
  [/^(?:abr|mostr)\w* (?:as |minhas )?notificac(?:oes|ao)$/, "win+n", "Abri as notificações", false],
  [/^abr\w* (?:o painel|as configurac(?:oes|ao)|os ajustes) rapid[oa]s?$/, "win+a", "Abri o painel rápido", false],
  [/^(?:volt\w* (?:pra|para a) (?:janela|tela) (?:anterior|de antes)|troc\w* de janela)$/, "alt+tab", "Voltei para a janela de antes", false],
  [/^(?:aperta|aperte|apertar|da um|tecla) (?:o |a )?(?:tecla )?esc$/, "esc", "Apertei Esc", false],
  [/^(?:aperta|aperte|apertar|da um|tecla) (?:o |a )?(?:tecla )?tab$/, "tab", "Apertei Tab", false],
];
const ESTA = /^(?:(?:a |essa |esta )?janela|iss[oa]|isto|est[ae]|ess[ae]|el[ae]|(?:a )?janela del[ae]|(?:a |essa )?janela (?:atual|da frente|aberta))$/;
const VERBOS: [RegExp, "fechar" | "minimizar" | "maximizar" | "restaurar"][] = [[/^(?:fech|encerr)\w* /, "fechar"], [/^minimiz\w* /, "minimizar"], [/^maximiz\w* /, "maximizar"], [/^restaur\w* /, "restaurar"]];
const ORDINAL: Record<string, number> = { primeir: 1, segund: 2, terceir: 3, quart: 4, quint: 5, sext: 6, setim: 7, oitav: 8, ultim: 9 };
const semArtigo = (t: string): string => t.replace(/^(?:o|a|os|as|meu|minha|esse|essa|este|esta) /, "").replace(/^(?:programa|aplicativo|app|janela d[oa]) /, "").trim();
const TODAS = "(?:tudo|todas(?: as| essas)?(?: janelas)?|todos(?: os| esses)? (?:programas|aplicativos|apps)|as janelas(?: todas)?)";

/** Pura: a frase inteira é um gesto de janela? "Fecha o aviso" também casa: quem não acha a janela devolve ao cérebro. */
export function gestoDeJanela(pedido: string): Gesto | null {
  const t = semAcento(pedido).trim().replace(/[.!?]+$/, "").replace(/^(?:(?:lume|ei|agora|ai|por favor|pode|me)[, ]+)+/, "").replace(/(?:,? (?:ai|aqui|agora|por favor|pra mim))+$/, "").trim();
  if (!t || t.length > 90) return null;
  const menos = new RegExp(`^(fech|encerr|minimiz)\\w* ${TODAS},? (?:menos|exceto|tirando) (.+)$`).exec(t);
  if (menos) return { op: menos[1] === "minimiz" ? "minimizar_tudo" : "fechar_tudo", menos: menos[2].split(/ e |, ?/).map((x) => semArtigo(x.trim())).filter(Boolean) };
  const outra = /^(?:abr|pass|mand|jog|bot|coloc|poe|ponh|mov|lev|arrast)\w* (.+?) (?:n|pr|para |pra )[ao]? ?(?:outr[ao]|segund[ao]) (?:tela|monitor)$/.exec(t);
  if (outra) return { op: "outra_tela", alvo: ESTA.test(outra[1]) ? "" : semArtigo(outra[1]) };
  if (new RegExp(`^(?:fech|encerr)\\w* ${TODAS}$`).test(t)) return { op: "fechar_tudo" };
  if (new RegExp(`^minimiz\\w* ${TODAS}$`).test(t) || /^(?:mostr\w*|vai pra|vai para|volta pra|ir para|abr\w*) (?:a )?(?:area de trabalho|desktop)$/.test(t)) return { op: "minimizar_tudo" };
  // "Vai pra terceira aba": o navegador já tem o atalho, de 1 a 8, e o 9 é a última.
  const aba = /^(?:(?:vai|ir|volt\w*|pass\w*|troc\w*|mud\w*|abr\w*) )?(?:(?:n|pr)?a |para a? ?|pra )?(?:(primeir|segund|terceir|quart|quint|sext|setim|oitav|ultim)a aba|aba (?:numero )?([1-8]))$/.exec(emDigitos(t));
  if (aba) { const k = aba[1] ? ORDINAL[aba[1]] : Number(aba[2]); return { op: "tecla", combo: `ctrl+${k}`, fala: k === 9 ? "Fui para a última aba" : `Fui para a aba ${k}`, soNavegador: true }; }
  const { resto, qual } = semNavegador(t);
  for (const [r, combo, fala, soNavegador] of TECLAS) if (r.test(t) || qual && soNavegador && r.test(resto)) return { op: "tecla", combo, fala, soNavegador };
  const noNavegador = comandoDoNavegador(t); if (noNavegador) return noNavegador;
  // "Vai pra aba do YouTube", "fecha a aba do YouTube": a aba tem o nome da página.
  const dela = /^(?:(vai|ir|volt\w*|pass\w*|troc\w*|mud\w*|abr\w*|mostr\w*|fech\w*) )(?:(?:n|pr)?[ao] |para [ao]? ?|pra )?(?:aba|guia) (?:que (?:ta|esta|tem) )?(?:(?:d|n|com )[oae]?s? )?(.{2,40})$/.exec(resto);
  if (dela && !/^(?:anonima|privada|nova|anterior|proxima|atual|aberta|fechada)/.test(dela[2])) return { op: "aba", nome: dela[2], ...(/^fech/.test(dela[1]) ? { fechar: true as const } : {}) };
  if (/^(?:organiz|arrum)\w* (?:as |minhas |essas )*janelas(?: lado a lado)?$/.test(t)) return { op: "lado_a_lado", alvos: [] };
  let m = /^(?:deix|bot|coloc|poe|ponh|abr|organiz|arrum)\w* (.+?),? lado a lado$/.exec(t) ?? /^divid\w* a tela (?:entre|com) (.+)$/.exec(t);
  const juntos = m && /^(?:(?:os|as) (dois|duas|tres|quatro)|eles|elas|tudo|as janelas)$/.exec(m[1]);
  if (juntos) return { op: "lado_a_lado", alvos: [], quantas: { dois: 2, duas: 2, tres: 3, quatro: 4 }[juntos[1] ?? ""] ?? (/^el/.test(m![1]) ? 2 : 4) };
  if (m) { const alvos = m[1].split(/ e |, ?/).map((x) => semArtigo(x.trim())).filter(Boolean); return alvos.length > 1 && alvos.length < 5 ? { op: "lado_a_lado", alvos } : null; }
  const e = /^(?:esper|aguard)\w* (?:uns |umas |por )?(\d{1,3}) (segundos?|minutos?)$/.exec(emDigitos(t));
  if (e) return { op: "esperar", ms: Math.min(600, (Number(e[1]) || 1) * (e[2].startsWith("min") ? 60 : 1)) * 1000 };
  m = /^(?:deix|bot|jog|abr|coloc|poe|ponh|mand|pass)\w* (.+?) (?:na|no|pra|pro|para a|para o|a) (?:lado (?:da |de )?|metade (?:da |de )?)?(esquerda|direita)(?: da tela)?$/.exec(t);
  if (m) return { op: "lugar", alvo: ESTA.test(m[1]) ? "" : semArtigo(m[1]), modo: m[2] as ModoOrganizar };
  m = /^deix\w* (.+?) (minimiz|maximiz)ad[oa]$/.exec(t);
  if (m) return { op: `${m[2]}ar` as "minimizar" | "maximizar", alvo: ESTA.test(m[1]) ? "" : semArtigo(m[1]) };
  // "Abre o Paint e maximiza": o que está na frente.
  if (/^(?:minimiz|maximiz)\w*$/.test(t)) return { op: t.startsWith("min") ? "minimizar" : "maximizar", alvo: "" };
  // "Fecha isso" pode ser um aviso dentro da página: fechar a janela inteira, só se ele disse janela.
  if (/^(?:fech|encerr)\w* (?!.*janela)/.test(t) && ESTA.test(t.replace(/^\S+ /, ""))) return null;
  const delas = /^(?:fech|encerr)\w* (?:todas )?as janelas d[aeo] (.+)$/.exec(t) ?? /^(?:fech|encerr)\w* todas (?:as )?janelas d[aeo] (.+)$/.exec(t);
  if (delas) return { op: "fechar", alvo: semArtigo(delas[1]), todas: true };
  for (const [r, op] of VERBOS) if (r.test(t)) { const alvo = t.replace(r, "").trim(); return ESTA.test(alvo) ? { op, alvo: "" } : semArtigo(alvo) ? { op, alvo: semArtigo(alvo) } : null; }
  return null;
}

const FEITO = { fechar: "Fechei", minimizar: "Minimizei", maximizar: "Maximizei", restaurar: "Restaurei" } as const;
const lista = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0] ?? "");
const curto = (j: JanelaAberta): string => (NAVEGA.test(j.processo) ? "o navegador" : (j.titulo.split(/\s[-–—|]\s/).pop() ?? j.titulo).slice(0, 40));

/** "Fecha a loja" pode ser a de dentro do site ou do jogo. */
const COMUM_NAS_PAGINAS = /^(?:loja|fotos|ajustes|configuracoes|notas|camera|relogio|calendario|mensagens|terminal|ajuda|email|menu)$/;
const CASA = (t: string): string => semAcento(t).replace(/[^a-z0-9]/g, "");
/** O Explorador mostra o nome da pasta aberta, às vezes com " e mais 2 guias". Pura. */
export function ehDaPasta(pasta: string, j: JanelaAberta): boolean {
  if (!/^explorer$/i.test(j.processo)) return false;
  const c = pastaComum(`pasta ${pasta}`), t = CASA(j.titulo.split(/\s[-–—]\s/)[0].replace(/ (?:e mais|and) \d+ .*$/i, ""));
  return [pasta, c?.nome, c?.chave].some((x) => !!x && CASA(x) === t);
}
/** A aba que está à vista é deste site? O fim do título é o nome do navegador. Pura. */
export function ehDoSite(site: string, j: JanelaAberta): boolean {
  const t = CASA(j.titulo.split(/\s[-–—]\s/).slice(0, -1).join(" ")), marca = new URL(siteConhecido(site) ?? "https://x").hostname.replace(/^www\./, "").split(".")[0];
  return NAVEGA.test(j.processo) && [CASA(site), marca].some((x) => x.length > 2 && t.includes(x));
}

/** Faz o gesto. `null`: não há essa janela, e o cérebro tenta do jeito dele. */
export async function fazerGesto(g: Gesto, o: {
  maos: Maos; pid: number; confirmar(motivo: string): Promise<boolean>; abrir(nome: string): Promise<Atalho | null>;
  /** O nome certo do programa dito ("bloco" → "Bloco de notas"), ou null. */
  nome(dito: string): { nome: string; appId: string; exe?: string } | null; esperar(ms: number): Promise<void>; /** Quantos monitores. */ telas?: number;
}): Promise<Atalho | null> {
  const janelas = async () => (await o.maos.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: o.pid })).janelas ?? [];
  const pronto = (fim: string, passos: Passo[] = []): Atalho => ({ passos, fim, feito: fim.toLowerCase().replace(/\.$/, "") });
  const todas = await janelas(); let livres = todas.filter((j) => !j.bloqueada);
  const daqui = (alvo: string): JanelaAberta[] => {
    if (!alvo) { const f = todas.find((j) => j.frente) ?? todas[0]; return f && !f.bloqueada ? [f] : []; }
    if (ehNavegador(alvo)) return livres.filter((j) => NAVEGA.test(j.processo));
    const pasta = /^pasta (?:d[eoa]s? )?(.+)$/.exec(alvo)?.[1]; if (pasta) return livres.filter((j) => ehDaPasta(pasta, j));
    const p = o.nome(alvo) ?? (paginaDeAjustes(alvo) ? o.nome("configurações") : null), l = p ? livres.filter((j) => ehDoPrograma(p, j)) : [];
    return l.length || !siteConhecido(alvo) ? l : livres.filter((j) => ehDoSite(alvo, j));
  };
  const chamar = (alvo: string): string => { const pasta = /^pasta (?:d[eoa]s? )?(.+)$/.exec(alvo)?.[1]; return !alvo ? "a janela" : pasta ? `a pasta ${pastaComum(alvo)?.nome ?? pasta}` : o.nome(alvo)?.nome ?? "o navegador"; };
  const agir = (j: JanelaAberta, acao: string) => o.maos.pedir("gesto", { h: j.h, acao });
  if ("menos" in g && g.menos) {
    const ficam = g.menos.map(daqui);
    // Um nome que ele não reconhece fecharia justo o que era para ficar.
    if (g.menos.some((x, i) => !ficam[i].length && !ehNavegador(x) && !o.nome(x))) return null;
    livres = livres.filter((j) => !ficam.flat().some((f) => f.h === j.h));
  }
  const alem = "menos" in g && g.menos ? `, menos ${lista(g.menos)}` : "";
  switch (g.op) {
    case "esperar": await o.esperar(g.ms); return pronto(`Esperei ${g.ms >= 60_000 && g.ms % 60_000 === 0 ? `${g.ms / 60_000} min` : `${g.ms / 1000} segundos`}.`);
    case "tecla": {
      const f = todas.find((j) => j.frente);
      const nav = g.soNavegador && !(f && NAVEGA.test(f.processo)) ? livres.find((j) => NAVEGA.test(j.processo)) : undefined;
      if (g.soNavegador && !nav && !(f && NAVEGA.test(f.processo))) return null;
      if (nav) await o.maos.pedir("trazer", { h: nav.h });
      if (!g.soNavegador && !f) await o.maos.pedir("ativar", { ignorar: o.pid }); // a janela do próprio Lume estava na frente
      await o.maos.pedir("tecla", { combo: g.combo });
      return pronto(`${g.fala}.`);
    }
    case "navegador": {
      const f = todas.find((j) => j.frente) ?? todas[0], serve = (j: JanelaAberta | undefined): j is JanelaAberta => !!j && !j.bloqueada && NAVEGA.test(j.processo) && (!g.qual || j.processo.toLowerCase() === g.qual);
      if ((g.solto || g.site) && !serve(f) || g.site && !g.site.test(f.titulo)) return null;
      let j = serve(f) ? f : livres.find(serve);
      if (!j) {
        if (!g.abre || !(await o.abrir(g.qual === "msedge" ? "edge" : g.qual ?? "navegador"))) return null;
        for (let i = 0; i < 10 && !j; i++) { await o.esperar(300); j = (await janelas()).find((x) => x.frente && serve(x)); }
        if (!j) return null;
      } else if (!j.frente) await o.maos.pedir("trazer", { h: j.h });
      // "Abre o histórico", e a página tem um: é o dela.
      if (g.solto && porZonas(await o.maos.pedir<Janela>("janela", { ignorar: o.pid })).elementos?.some((e) => e.zona === "pagina" && e.tipo !== "Text" && g.solto!.test(semAcento(e.nome).trim()))) return null;
      if (g.site && ["Edit", "ComboBox"].includes((await o.maos.pedir<Focado>("focado")).tipo)) return null;
      // O delete tira o que o navegador completa sozinho depois do cursor.
      for (const t of g.pagina ? ["ctrl+t", `texto:${paginaInterna(j.processo, g.pagina)}`, "delete", "enter"] : g.teclas) {
        if (t.startsWith("texto:")) await o.maos.pedir("escrever", { texto: t.slice(6), ritmo: 0 }); else await o.maos.pedir("tecla", { combo: t });
        await o.esperar(t === "ctrl+t" || t === "ctrl+d" || t === "ctrl+f" ? 350 : 90);
      }
      return pronto(`${g.fala}.`);
    }
    case "aba": {
      const navs = livres.filter((j) => NAVEGA.test(j.processo)), quer = CASA(g.nome);
      for (const j of [...navs].sort((a, b) => Number(!!b.frente) - Number(!!a.frente))) {
        if (!j.frente) { if (!CASA(j.titulo).includes(quer) && navs.length > 1) continue; await o.maos.pedir("trazer", { h: j.h }); await o.esperar(200); }
        const l = (await o.maos.pedir<Janela>("janela", { ignorar: o.pid })).elementos?.filter((e) => e.tipo === "TabItem") ?? [], e = l.find((x) => CASA(x.nome).startsWith(quer)) ?? l.find((x) => CASA(x.nome).includes(quer));
        if (!e) continue;
        if (e.estado !== "selecionado") await o.maos.pedir("clicar", { x: e.x, y: e.y, ms: 0, botao: "esquerdo", vezes: 1 });
        if (!g.fechar) return pronto(`Fui para a aba "${e.nome.slice(0, 50)}".`);
        await o.esperar(150); await o.maos.pedir("tecla", { combo: "ctrl+w" });
        return pronto(`Fechei a aba "${e.nome.slice(0, 50)}".`);
      }
      return null;
    }
    case "minimizar_tudo": for (const j of livres) await agir(j, "minimizar"); return pronto(livres.length ? `Minimizei tudo${alem}.` : "Não tinha nenhuma janela aberta.");
    case "fechar_tudo": {
      if (!livres.length) return pronto("Não tinha nenhuma janela aberta.");
      // Uma só, ele mandou fechar: não há o que conferir.
      if (livres.length > 1 && !(await o.confirmar(`Fechar ${`as ${livres.length} janelas abertas`}: ${lista([...new Set(livres.map(curto))])}`))) return pronto("Certo, não fechei nada.");
      for (const j of livres) await agir(j, "fechar");
      return pronto(await sobrou(livres, `Fechei tudo${alem}.`));
    }
    case "lado_a_lado": {
      const quem: JanelaAberta[] = [];
      for (const alvo of g.alvos) {
        let j = daqui(alvo)[0];
        if (!j) { if (!(await o.abrir(alvo))) return null; const agora = await janelas(); j = agora.find((x) => x.frente && !x.bloqueada) ?? agora[0]; }
        if (j && !quem.some((x) => x.h === j.h)) quem.push(j);
      }
      const usar = g.alvos.length ? quem : livres.slice(0, g.quantas ?? 4);
      if (usar.length < 2) return g.alvos.length ? null : pronto("Só tem uma janela aberta.");
      const a = await o.maos.pedir<Area>("area_util", { h: usar[0].h });
      const lugares = grade(usar.length, a);
      for (let i = usar.length - 1; i >= 0; i--) await o.maos.pedir("por", { h: usar[i].h, ...lugares[i] });
      return pronto(`Deixei ${g.alvos.length ? lista(g.alvos) : "as janelas"} lado a lado.`);
    }
    case "outra_tela": {
      if ((o.telas ?? 2) < 2) return pronto("Só achei um monitor ligado.");
      let j = daqui(g.alvo)[0];
      if (!j && g.alvo && (ehNavegador(g.alvo) || o.nome(g.alvo)) && await o.abrir(g.alvo)) j = (await janelas()).find((x) => x.frente && !x.bloqueada)!;
      if (!j) return null;
      await o.maos.pedir("trazer", { h: j.h }); await o.maos.pedir("tecla", { combo: "win+shift+direita" });
      return pronto(`Passei ${g.alvo ? o.nome(g.alvo)?.nome ?? "o navegador" : "a janela"} para a outra tela.`);
    }
    case "lugar": {
      let j = daqui(g.alvo)[0];
      // "Abre o Discord na esquerda": não estava aberto, abre e já põe no lugar.
      if (!j && g.alvo && (ehNavegador(g.alvo) || o.nome(g.alvo)) && await o.abrir(g.alvo)) j = (await janelas()).find((x) => x.frente && !x.bloqueada)!;
      if (!j) return null;
      await o.maos.pedir("por", { h: j.h, ...lugarUnico(g.modo, await o.maos.pedir<Area>("area_util", { h: j.h })) });
      return pronto(`Coloquei na ${g.modo}.`);
    }
    default: {
      const js = daqui(g.alvo), nome = chamar(g.alvo);
      // O programa existe, mas não está aberto: o cérebro procuraria à toa, e podia mexer em outra janela.
      if (!js.length) return /^pasta /.test(g.alvo) || o.nome(g.alvo) && !COMUM_NAS_PAGINAS.test(g.alvo) ? pronto(`Não achei ${nome} entre as janelas abertas.`) : null;
      // Um site é uma aba: fechar o navegador inteiro levaria as outras.
      if (g.op === "fechar" && g.alvo && NAVEGA.test(js[0].processo) && !ehNavegador(g.alvo) && !o.nome(g.alvo)) {
        await o.maos.pedir("trazer", { h: js[0].h }); await o.maos.pedir("tecla", { combo: "ctrl+w" });
        return pronto(`Fechei a aba do ${siteConhecido(g.alvo)!.replace(/^https:\/\//, "")}.`);
      }
      // Várias janelas do mesmo programa: fechar todas só com o ok dele.
      if (g.op === "fechar" && js.length > 1 && !g.todas && !(await o.confirmar(`Fechar as ${js.length} janelas de ${nome}`))) return pronto("Certo, não fechei nada.");
      for (const j of g.op === "fechar" ? js : js.slice(0, 1)) await agir(j, g.op);
      return pronto(g.op === "fechar" ? await sobrou(js, `Fechei ${nome}.`) : `${FEITO[g.op]} ${nome}.`);
    }
  }
  /** Quem ficou aberto está perguntando se quer salvar: isso é com ele. */
  async function sobrou(js: JanelaAberta[], fim: string): Promise<string> {
    let ficou = js;
    for (let i = 0; i < 8 && ficou.length; i++) { await o.esperar(200); const agora = new Set((await janelas()).map((j) => j.h)); ficou = js.filter((j) => agora.has(j.h)); }
    return ficou.length ? `Mandei fechar, mas ${lista([...new Set(ficou.map(curto))])} continua aberto: deve estar perguntando se quer salvar.` : fim;
  }
}

/** "Configurações de bluetooth" → a página certa do Windows. Lista fechada. */
const PAGINAS: [RegExp, string, string][] = [
  [/vpn/, "network-vpn", "VPN"], [/(?:ponto de acesso|hotspot|roteador)(?: movel)?/, "network-mobilehotspot", "ponto de acesso"], [/proxy/, "network-proxy", "proxy"], [/ethernet|cabo de rede/, "network-ethernet", "rede por cabo"],
  [/modo (?:de )?jogo/, "gaming-gamemode", "Modo de Jogo"], [/(?:xbox )?game bar|barra de jogos/, "gaming-gamebar", "Game Bar"], [/(?:placa de video|graficos|gpu)/, "display-advancedgraphics", "gráficos"], [/(?:taxa de atualizacao|hz|hertz)(?: da tela| do monitor)?/, "display-advanced", "taxa de atualização"],
  [/touchpad/, "devices-touchpad", "touchpad"], [/nao incomodar|assistente de foco|foco/, "quiethours", "Não incomodar"], [/multitarefas?|areas de trabalho/, "multitasking", "multitarefa"], [/area de transferencia/, "clipboard", "área de transferência"],
  [/acessibilidade/, "easeofaccess", "acessibilidade"], [/lupa/, "easeofaccess-magnifier", "Lupa"], [/(?:ponteiro|cursor)(?: do mouse)?/, "easeofaccess-mousepointer", "ponteiro do mouse"], [/(?:alto )?contraste/, "easeofaccess-highcontrast", "contraste"], [/filtros? de cor(?:es)?/, "easeofaccess-colorfilter", "filtros de cor"],
  [/tela de bloqueio/, "lockscreen", "tela de bloqueio"], [/menu iniciar/, "personalization-start", "menu Iniciar"], [/fontes/, "fonts", "fontes"], [/(?:opcoes|formas) de entrada|senha do (?:pc|windows)|impressao digital/, "signinoptions", "opções de entrada"],
  [/(?:sobre|informacoes) ?(?:o |do )?(?:pc|computador)/, "about", "informações do PC"], [/recuperacao/, "recovery", "recuperação"], [/ativacao/, "activation", "ativação"], [/localizacao/, "privacy-location", "localização"], [/camera/, "privacy-webcam", "permissão da câmera"], [/permiss(?:ao|oes) do microfone/, "privacy-microphone", "permissão do microfone"],
  [/reproducao automatica|autoplay/, "autoplay", "reprodução automática"], [/encontrar (?:meu )?dispositivo/, "findmydevice", "Encontrar meu dispositivo"], [/desenvolvedor(?:es)?/, "developers", "desenvolvedores"], [/projecao|projetar/, "project", "projeção"], [/solucao de problemas|solucionador/, "troubleshoot", "solução de problemas"],
  [/bluetooth|dispositivos/, "bluetooth", "Bluetooth"], [/wi-?fi/, "network-wifi", "Wi-Fi"], [/rede|internet/, "network-status", "rede"], [/som|audio|volume|microfone/, "sound", "som"],
  [/papel de parede|fundo|plano de fundo/, "personalization-background", "papel de parede"], [/cores|modo escuro|tema/, "personalization-colors", "cores"], [/luz noturna/, "nightlight", "luz noturna"], [/tela|video|monitor|brilho|resolucao/, "display", "tela"],
  [/bateria|energia/, "powersleep", "energia"], [/armazenamento|disco/, "storagesense", "armazenamento"], [/atualizac|(?:windows )?update/, "windowsupdate", "atualizações"], [/notificac/, "notifications", "notificações"],
  [/(?:aplicativos|programas|apps) (?:padrao|padroes)/, "defaultapps", "programas padrão"], [/(?:aplicativos|programas|apps) (?:de|que) inici|inicializac/, "startupapps", "programas que iniciam com o PC"], [/aplicativos|programas|apps/, "appsfeatures", "programas"],
  [/mouse/, "mousetouchpad", "mouse"], [/teclado/, "typing", "teclado"], [/impressora/, "printers", "impressoras"], [/privacidade/, "privacy", "privacidade"], [/data|hora|relogio/, "dateandtime", "data e hora"], [/idioma|lingua/, "regionlanguage", "idioma"], [/barra de tarefas/, "taskbar", "barra de tarefas"], [/jogo/, "gaming-gamebar", "jogos"],
];
/** O endereço da página de Configurações, ou null. Pura. */
export function paginaDeAjustes(alvo: string): { uri: string; nome: string } | null {
  const m = /^(?:(?:as?|os?) )?(?:configurac(?:ao|oes)|ajustes?|opcoes) (?:do |da |de |dos |das )(?:windows (?:de |do |da )?)?(.+)$/.exec(semAcento(alvo).trim());
  const solta = /^(?:o |a )?(bluetooth|wi-?fi|windows update|luz noturna)$/.exec(semAcento(alvo).trim()); if (solta) return paginaDeAjustes(`configuracoes de ${solta[1]}`);
  const p = m && PAGINAS.find(([r]) => new RegExp(`^(?:o |a |os |as )?(?:${r.source})(?:s|es|ao|oes)?$`).test(m[1]));
  return p ? { uri: `ms-settings:${p[1]}`, nome: p[2] } : null;
}
/** O que se liga ou troca nas Configurações: ele abre a página certa e o cérebro só mexe na chave. Pura. */
const TROCAS: [RegExp, string][] = [
  [/^(?:des)?(?:lig|ativ)\w* (?:o )?bluetooth$/, "bluetooth"], [/^(?:des)?(?:lig|ativ)\w* (?:o )?wi-?fi$/, "network-wifi"], [/^(?:des)?(?:lig|ativ)\w* (?:o )?modo aviao$/, "network-airplanemode"],
  [/^(?:(?:des)?(?:lig|ativ)|coloc|bot|mud)\w* (?:(?:o|no|pro) )?(?:modo|tema) (?:escuro|claro)$/, "personalization-colors"], [/^(?:des)?(?:lig|ativ)\w* (?:a )?luz noturna$/, "nightlight"],
  [/^(?:mud|troc|coloc)\w* (?:o |um )?(?:papel de parede|plano de fundo|fundo da area de trabalho)(?: novo)?$/, "personalization-background"], [/^(?:mud|troc|aument|diminu)\w* a resolucao(?: da tela| do monitor)?$/, "display"], [/^(?:aument|diminu|abaix|sob|baix)\w* o brilho(?: da tela| do monitor)?$/, "display"],
  [/^(?:des)?(?:lig|ativ)\w* (?:as )?notificac(?:ao|oes)$/, "notifications"], [/^(?:mud|troc)\w* (?:a saida|o aparelho|a entrada) de (?:som|audio)(?: (?:pr[oa]|para [oa]) .+)?$/, "sound"], [/^(?:aument|diminu|abaix|sob|baix|mut|tir)\w* o (?:volume|som) d[oa] (?!pc\b|computador|celular|musica|spotify|jogo|video|youtube|site)[a-z0-9 ]{3,25}$/, "apps-volume"],
  [/^(?:tir|remov)\w* (?:o |a )?.{2,30} d[ao]s? (?:inicializacao|programas que iniciam)$|^(?:nao deix\w*|impe\w*) (?:o |a )?.{2,30} (?:abrir|iniciar) (?:com o|junto com o) (?:pc|windows|computador)$/, "startupapps"], [/^(?:mud|troc)\w* o (?:navegador|programa) padrao$/, "defaultapps"],
  // "Tá ruim": a reclamação já diz qual ajuste resolve.
  [/^(?:o |meu )?mouse (?:ta|esta|anda) (?:muito |meio |bem )?(?:rapido|lento|sensivel|devagar)(?: demais)?$|^(?:aument|diminu)\w* a (?:velocidade|sensibilidade) do mouse$/, "mousetouchpad"],
  [/^(?:a |as |essas |o )?(?:letras?|fontes?|texto|tudo)(?: d[oa] (?:pc|windows|tela))? (?:ta|tao|esta|estao) (?:muito |meio |bem )?(?:pequen|grand)\w*(?: demais)?$|^(?:aument|diminu)\w* (?:a letra|o texto|a fonte)(?: do (?:pc|windows|computador))?$/, "easeofaccess-display"],
  [/^(?:a )?(?:tela|imagem) (?:ta|esta) (?:muito |meio )?(?:amarel|laranj)\w*$/, "nightlight"],
  [/^(?:tem |ta vindo |recebo )(?:muita|notificac(?:ao|oes) demais)(?: notificac(?:ao|oes))?$/, "notifications"],
  [/^(?:tem )?(?:muit[ao]s? )(?:coisas?|programas?|apps?) (?:abr\w*|inici\w*) (?:sozinh[ao]s? )?(?:com|junto com|quando (?:eu )?lig\w*) o (?:pc|windows|computador)$|^(?:o |meu )?(?:pc|computador|windows) (?:demora|ta demorando) (?:muito )?(?:pra|para) (?:ligar|iniciar)$/, "startupapps"],
  [/^(?:o |meu )?(?:pc|computador) (?:ta |fica |esta )?(?:dormindo|suspendendo|dorme|suspende)(?: sozinho| toda hora| rapido| muito rapido)+$|^(?:a )?tela (?:ta )?(?:apaga|apagando|desliga|desligando)(?: sozinha| toda hora| rapido| muito rapido)+$/, "powersleep"],
  [/^(?:o |meu )?(?:disco|hd|ssd|pc|computador) (?:ta|esta) (?:muito |quase )?(?:cheio|sem espaco)$/, "storagesense"],
  [/^(?:o |meu )?microfone (?:nao (?:funciona|ta funcionando|pega)|(?:ta|esta) (?:baixo|muito baixo|alto|ruim|estourando))$/, "sound"],
  [/^(?:o |meu )?(?:pc|computador|som|audio|fone|headset)(?: do (?:pc|computador))? (?:ta |esta |ficou )(?:sem (?:som|audio)|mudo)$|^(?:o )?(?:som|audio|fone|headset)(?: do (?:pc|computador))? nao (?:sai|funciona|ta (?:saindo|funcionando|pegando)|pega)$/, "sound"],
  [/^(?:o |meu )?bluetooth (?:do (?:pc|computador) )?nao (?:conecta|funciona|ta (?:conectando|funcionando|achando)|acha|liga|pega)(?: nada)?$/, "bluetooth"],
  [/^(?:a )?(?:tela|imagem|resolucao) (?:ta |esta |ficou )(?:muito |meio )?(?:esticad|embacad|borrad|cortad|estranh|errad)\w*$/, "display"],
  [/^(?:o |meu )?teclado (?:ta |esta |ficou )?(?:trocando (?:as )?(?:letras|teclas)|errado|desconfigurado|em ingles|sem acento)$/, "regionlanguage"],
  [/^(?:a )?(?:hora|data)(?: do (?:pc|computador|windows))? (?:ta|esta|ficou) (?:errad|atrasad|adiantad)\w*$/, "dateandtime"],
  [/^(?:o |meu )?wi-?fi (?:do (?:pc|computador) )?(?:nao (?:conecta|funciona|ta (?:conectando|funcionando|pegando)|pega|aparece)|(?:ta |fica )?(?:caindo|cai|desconectando)(?: toda hora)?|(?:ta|esta) (?:ruim|fraco))$/, "network-wifi"],
  [/^(?:a |minha )?(?:internet|rede|conexao)(?: do (?:pc|computador))? (?:nao (?:funciona|ta funcionando|pega)|(?:ta |esta |fica |ficou )?(?:muito )?(?:caindo|cai|lenta|ruim|fora)(?: toda hora)?)$|^(?:to |estou |fiquei )?sem internet$/, "network-status"],
  [/^(?:o )?(?:windows|pc|computador) (?:fica |ta |esta )?(?:atualizando|reiniciando|reinicia)(?: sozinho| toda hora| do nada)+$/, "windowsupdate"],
  [/^(?:a )?(?:tela|imagem|monitor) (?:ta |esta |fica )?(?:piscando|tremendo|travando|lent[ao]|com pouco hz|em 60 ?hz)$/, "display-advanced"],
];
/** "Mano, ajeita o mouse que tá muito rápido aí" → "o mouse tá muito rápido". Pura. */
export function soAQueixa(pedido: string): string {
  let t = semAcento(pedido).trim().replace(/[.!?]+$/, "").replace(/[,;]+/g, " ").replace(/\s+/g, " ");
  const PEDE = "(?:ajeit|arrum|resolv|consert|corrig|melhor|regul)\\w*";
  t = t.replace(/^(?:(?:lume|ely|ei|mano|cara|po|olha|opa|oi|tipo|entao|aqui|e que|por favor|acho que|parece que) )+/, "");
  t = t.replace(new RegExp(`(?: (?:ai|mano|cara|po|viu|por favor|pra mim|agora|hoje|demais da conta|me ajuda|da um jeito|tem como|pode|consegue|isso|ela|ele|${PEDE}))+$`), "");
  const m = new RegExp(`^(?:(?:tem como|pode|consegue|me ajuda a|da pra|da um jeito em|da um jeito n[oa]|me ajuda com) )*(?:${PEDE} )?(?:isso )?((?:o|a|os|as|meu|minha) .+?) (?:que|porque|pois) ((?:ta|tao|esta|estao|fica|ficou|nao|cai|demora) .+)$`).exec(t);
  return m ? `${m[1]} ${m[2]}` : t;
}
/** Ele reclamou em vez de pedir: o que o cérebro precisa saber para resolver, ou "". Pura. */
export const dicaDaQueixa = (pedido: string, celular = false): string => telaDoAjuste(pedido) && /\b(?:sem internet$|(?:ta|tao|esta|estao|tem|fica|ficou|nao|demora|dorme|suspende|apaga|desliga|cai|reinicia|sozinh[ao]s?) )/.test(soAQueixa(pedido)) && !/^(?:des)?(?:lig|ativ|tir|remov|mud|troc)/.test(soAQueixa(pedido)) ? "Ele está reclamando de um problema. A página que costuma resolver já está aberta: ache o ajuste certo, mude um pouco para o lado que resolve e, no fim, diga o que mudou, de quanto para quanto. Não apague arquivos nem desinstale nada. Se resolver exigir apagar ou desinstalar, só diga o que ocupa mais ou o que dá para desligar." + (!celular && COMO_RESOLVER[telaDoAjuste(pedido)!.slice(12)] ? ` Nesta página, olhe: ${COMO_RESOLVER[telaDoAjuste(pedido)!.slice(12)]}.` : "") : "";
export function telaDoAjuste(pedido: string): string | null {
  const t = semAcento(pedido).trim().replace(/[.!?]+$/, ""), q = soAQueixa(pedido), p = TROCAS.find(([r]) => r.test(t) || r.test(q));
  return p ? `ms-settings:${p[1]}` : null;
}
const PASTAS: [RegExp, string, string][] = [[/downloads?/, "downloads", "Downloads"], [/documentos/, "documents", "Documentos"], [/(?:minhas )?(?:imagens|fotos)/, "pictures", "Imagens"], [/(?:meus )?videos/, "videos", "Vídeos"], [/(?:minhas )?musicas/, "music", "Músicas"]];
/** "A pasta de downloads" → a pasta do Windows (só abre, não mexe em nada). Pura. */
export function pastaComum(alvo: string): { chave: string; nome: string } | null {
  const t = semAcento(alvo).trim(), pasta = /\bpasta\b/.test(t), s = t.replace(/^(?:(?:o|a|os|as) )?(?:minhas? |meus? )?(?:pasta )?(?:(?:de|do|da|dos|das) )?/, "");
  const p = PASTAS.find(([r]) => new RegExp(`^(?:${r.source})$`).test(s));
  // "Abre as músicas" e "abre as fotos" podem ser outra coisa; com a palavra pasta, é a pasta.
  return p && (pasta || /^(downloads?|documentos)$/.test(s)) ? { chave: p[1], nome: p[2] } : null;
}
