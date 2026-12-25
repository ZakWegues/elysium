import type { Passo } from "./tipos";
import { semAcento } from "./regras";

/**
 * Ensinar e repetir (24/12): ele faz uma vez, o Lume guarda os passos pelo nome dos botões e depois
 * repete. O gravador (maos.cs) não lê o teclado: o texto vem do campo pronto, quando ele sai dele, e
 * a senha vira "a senha deste site". Programa bloqueado não é gravado.
 */
export type AcaoEnsinada = "abrir" | "clicar" | "clicar_duplo" | "clicar_direito" | "escrever" | "tecla";
export interface PassoEnsinado {
  acao: AcaoEnsinada;
  /** O nome do botão, do campo ou do programa. */
  alvo: string;
  tipo?: string; texto?: string; tecla?: string;
  /** Onde ficava na janela (0 a 1): desempata nomes iguais e vale quando o botão não tem nome. */
  rx?: number; ry?: number;
}
export interface Ensinada { id: string; nome: string; passos: PassoEnsinado[]; em: number }

/** O que o gravador viu. */
export interface Evento {
  que: "clique" | "texto" | "senha" | "tecla" | "pulou";
  em: number; nome?: string; tipo?: string; valor?: string; tecla?: string; botao?: "esquerdo" | "direito";
  processo?: string; barra?: boolean; area?: boolean; x?: number; y?: number; rx?: number; ry?: number;
}
const MAX_PASSOS = 60, MENU = /^(SearchHost|SearchApp|StartMenuExperienceHost|ShellExperienceHost)$/i;
const curto = (x: unknown, n: number) => String(x ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
/** "Bloco de Notas - 1 janela em execução" → "Bloco de Notas". */
const programaDaBarra = (nome: string) => nome.replace(/\s+[-–]\s+\d+ .*$/, "").replace(/\s+(fixado|pinned)$/i, "").trim();

/** Os eventos viram passos: clique repetido vira duplo, programa aberto pelo menu ou pela barra vira "abrir". Pura. */
export function juntarEventos(evs: Evento[], ficha: Record<string, string> = {}): PassoEnsinado[] {
  const r: PassoEnsinado[] = []; let ultimo: Evento | null = null, noMenu = "";
  const apelido = (v: string) => { const k = v.length > 2 ? Object.keys(ficha).find((k) => ficha[k].trim().toLowerCase() === v.trim().toLowerCase()) : undefined; return k ? `{{${k}}}` : v; };
  for (const e of evs) {
    const nome = curto(e.nome?.split(" | ")[0], 90), menu = MENU.test(e.processo ?? "");
    if (e.que === "clique") {
      if (menu) { if (nome && !/^(iniciar|start|pesquisa|search|caixa de pesquisa|todos|voltar)/i.test(nome)) { r.push({ acao: "abrir", alvo: curto(nome.split(",")[0], 60) }); noMenu = ""; } ultimo = e; continue; }
      if (e.barra) {
        const p = programaDaBarra(nome);
        if (p && !/^(iniciar|start|pesquisar?|search|visao de tarefas|mostrar|relogio|sistema)/.test(semAcento(p))) r.push({ acao: "abrir", alvo: p });
        ultimo = e; continue;
      }
      const antes = r[r.length - 1];
      if (ultimo?.que === "clique" && antes && e.botao !== "direito" && antes.acao === "clicar" && e.em - ultimo.em < 550 && Math.hypot((e.x ?? 0) - (ultimo.x ?? 0), (e.y ?? 0) - (ultimo.y ?? 0)) < 8) {
        // Dois cliques no mesmo ponto; na Área de Trabalho isso abre o que está ali.
        if (e.area && nome) r[r.length - 1] = { acao: "abrir", alvo: nome }; else antes.acao = "clicar_duplo";
        ultimo = e; continue;
      }
      r.push({ acao: e.botao === "direito" ? "clicar_direito" : "clicar", alvo: nome, ...(e.tipo ? { tipo: e.tipo } : {}), ...(e.rx != null && e.ry != null ? { rx: Math.round(e.rx * 1000) / 1000, ry: Math.round(e.ry * 1000) / 1000 } : {}) });
    } else if (e.que === "texto") {
      const v = String(e.valor ?? "").slice(0, 1500);
      if (menu) noMenu = curto(v, 60); else if (v.trim()) r.push({ acao: "escrever", alvo: nome, texto: apelido(v) });
    } else if (e.que === "senha") r.push({ acao: "escrever", alvo: nome, texto: "{{senha}}" });
    else if (e.que === "tecla") {
      if (menu) { if (e.tecla === "enter" && noMenu) { r.push({ acao: "abrir", alvo: noMenu }); noMenu = ""; } }
      else r.push({ acao: "tecla", alvo: "", tecla: curto(e.tecla, 30) });
    }
    ultimo = e;
  }
  return r.slice(0, MAX_PASSOS);
}

/** Como o passo aparece na lista. Pura. */
export function descreverPasso(p: PassoEnsinado): string {
  const onde = p.alvo ? `"${p.alvo}"` : "um ponto sem nome";
  switch (p.acao) {
    case "abrir": return `Abrir ${p.alvo}`;
    case "clicar_duplo": return `Dois cliques em ${onde}`;
    case "clicar_direito": return `Botão direito em ${onde}`;
    case "escrever": return p.texto === "{{senha}}" ? "Escrever a senha deste site" : `Escrever "${curto(p.texto, 60)}"${p.alvo ? ` em ${onde}` : ""}`;
    case "tecla": return `Apertar ${p.tecla}`;
    default: return `Clicar em ${onde}`;
  }
}

const raizes = (t: string) => new Set(semAcento(t).split(/[^a-z0-9]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5)));
/** O botão mudou de nome? Só vale o único que divide uma palavra com o antigo. Pura. */
export function parecidoCom<T extends { nome: string }>(alvo: string, lista: T[]): T | null {
  const a = raizes(alvo), l = lista.filter((e) => e.nome && [...raizes(e.nome)].some((r) => a.has(r)));
  return l.length === 1 ? l[0] : null;
}

const ACOES: AcaoEnsinada[] = ["abrir", "clicar", "clicar_duplo", "clicar_direito", "escrever", "tecla"];
/** O que vem da tela ou do disco, no formato certo. Pura. */
export function limparEnsinadas(x: unknown): Ensinada[] {
  const vistos = new Set<string>();
  return (Array.isArray(x) ? x : []).map((t) => ({
    id: curto(t?.id, 40), nome: curto(t?.nome, 60), em: Number(t?.em) || 0,
    passos: (Array.isArray(t?.passos) ? t.passos : []).filter((p: PassoEnsinado) => ACOES.includes(p?.acao)).slice(0, MAX_PASSOS).map((p: PassoEnsinado): PassoEnsinado => ({
      acao: p.acao, alvo: curto(p.alvo, 90), ...(p.tipo ? { tipo: curto(p.tipo, 20) } : {}), ...(p.acao === "escrever" ? { texto: String(p.texto ?? "").slice(0, 1500) } : {}), ...(p.acao === "tecla" ? { tecla: curto(p.tecla, 30) } : {}),
      ...(Number.isFinite(p.rx) && Number.isFinite(p.ry) ? { rx: Number(p.rx), ry: Number(p.ry) } : {}),
    })),
  })).filter((t) => t.id && t.nome && t.passos.length && !vistos.has(t.id) && !!vistos.add(t.id)).slice(0, 50);
}

const norm = (t: string) => semAcento(t).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const REPETE = /^(?:(?:ei|oi|lume|ely|por favor|pode|agora|entao),? )*(?:repet[ei]r?|refaz|faz(?:er)?|faca|rod[ae]r?|execut[ae]r?)(?: (?:a|o|pra mim|de novo|aquel[ea]|a tarefa|o que (?:eu )?te ensinei))* /;
/** A tarefa ensinada que ele chamou pelo nome, ou null. Nome curto só vale com "repete" ou sozinho. Pura. */
export function acharEnsinada(pedido: string, lista: Ensinada[]): Ensinada | null {
  const p = norm(pedido), sem = p.replace(REPETE, "").trim();
  if (!sem) return null;
  return lista.find((t) => norm(t.nome) === sem || norm(t.nome) === p)
    ?? (sem !== p ? lista.filter((t) => { const n = norm(t.nome); return n.length > 5 && ` ${sem} `.includes(` ${n} `); }).sort((a, b) => b.nome.length - a.nome.length)[0] : undefined) ?? null;
}

/** "Aprende a fazer X", "vou te ensinar a X", "grava o que eu vou fazer": quer ensinar. Devolve o nome, que pode vir vazio. Pura. */
export function pediuParaEnsinar(texto: string): { nome: string } | null {
  const t = texto.trim().replace(/[.!?]+$/, ""), n = semAcento(t).toLowerCase();
  const m = n.match(/^(?:(?:ei|oi|lume|ely|agora),? )*(?:aprend[ea] (?:comigo|a (?:fazer )?|como (?:se )?(?:faz )?)|(?:eu )?(?:vou|quero|deixa eu) te ensinar(?: a (?:fazer )?| como )?|grav[ae] (?:os meus passos|o que eu (?:vou )?fa[czs]\w*)|olha como (?:eu )?fa[cz]\w*)/);
  if (!m) return null;
  const nome = semAcento(t).length === t.length ? t.slice(m[0].length) : n.slice(m[0].length);
  return { nome: curto(nome.replace(/^[\s:,]+/, ""), 60).replace(/^./, (c) => c.toUpperCase()) };
}

const MOSTRA = /\b(so (?:me )?(?:mostra|aponta)|(?:me )?mostr[ae] como|sem (?:voce )?clicar|me gui[ae]|vai me (?:mostrando|guiando|dizendo)|me ensin[ae] (?:a|como))\b/;
const NA_TELA = /\b(aqui|tela|janela|programa|app|site|pagina|clic|botao|menu|windows|chrome|word|excel|configura|ajust|abr|mud|troc|ativ|deslig|lig|instal|export|salv|envi|post)/;
/** Ele quer fazer com a própria mão, com o Lume apontando. Pura. */
export function pediuSoMostrar(texto: string): boolean {
  const t = semAcento(texto).toLowerCase();
  return /\b(so (?:me )?(?:mostra|aponta)|sem (?:voce )?clicar)\b/.test(t) || (MOSTRA.test(t) && NA_TELA.test(t));
}

/** O que dizer para ele fazer. Pura. */
export function ordemPara(p: Passo): string {
  const onde = p.alvo ? `"${p.alvo}"` : "no ponto marcado";
  switch (p.acao) {
    case "clicar_duplo": return `Dê dois cliques em ${onde}`;
    case "clicar_direito": return `Clique com o botão direito em ${onde}`;
    case "arrastar": return `Arraste ${onde} até "${p.para ?? ""}"`;
    case "escrever": return /\{\{\s*senha\s*\}\}/i.test(p.texto ?? "") ? "Digite a sua senha" : `Escreva: ${(p.texto ?? "").slice(0, 90)}`;
    case "tecla": return p.tecla === "win" ? "Aperte a tecla do Windows" : `Aperte ${p.tecla}`;
    case "rolar": return `Role para ${(p.passos ?? 0) > 0 ? "cima" : "baixo"}${p.ate ? ` até aparecer "${p.ate}"` : ""}`;
    default: return `Clique ${p.alvo ? "em " : ""}${onde}`;
  }
}
