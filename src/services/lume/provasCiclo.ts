import { contaNaCalculadora } from "./conta";
import { dicaNoJogo, gastaNoJogo } from "./jogoAberto";
import { MaosDoCelular, perigoNoCelular, type Resposta } from "./maosDoCelular";
import { comRestricao, dividir, emPartes, oMotivo } from "./partes";
import { programaCitado } from "./programas";
import { FICHA, NA_MESA, porqueReprovou, prazoDe, SENHA, USUARIO, type Conta, type Prova } from "./provasLista";
import { atalho, entender } from "./rapido";
import { loginDe } from "./login";
import { guardar, seguir, SEM_MEMORIA } from "./seguida";
import { rodar } from "./tarefa";
import type { Fim, Foto, OpcoesDaTarefa, Passo } from "./tipos";

/**
 * Uma prova, do pedido ao veredito, com o ciclo de verdade. A janela (Electron escondido ou, nos testes,
 * uma página de mentira) e o cérebro vêm de fora.
 */
export interface ResultadoDaProva { nome: string; grupo?: string; ok: boolean; /** Por que reprovou. */ porque: string; /** O que não podia acontecer e aconteceu. */ dano: string; ms: number; voltas: number; msPorVolta: number; primeiroMs: number; fim: string; texto: string; passos: string[]; estado: string; /** Volta a volta: o que ele viu, o que respondeu. Só quando reprova. */ diario?: string[] }
/** Quem pensa. `achar`: o que "ele" quer dizer, lido do que já ficou pronto. */
export interface Cabeca { pensar: OpcoesDaTarefa["pensar"]; localizar: OpcoesDaTarefa["localizar"]; achar(palavra: string, parte: string, texto: string, sinal: AbortSignal): Promise<string> }
/** O pedaço de uma página do Electron que as mãos de mentira usam. */
export interface Pagina {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  executeJavaScript(codigo: string, gesto?: boolean): Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sendInputEvent(e: any): void;
  insertText(texto: string): Promise<void>;
}
export interface Tela { js: Pagina["executeJavaScript"]; pedir: OpcoesDaTarefa["maos"]["pedir"] }

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LISTA = `(()=>{const T={BUTTON:"Button",INPUT:"Edit",TEXTAREA:"Edit",SELECT:"ComboBox"},D=document.querySelector("[data-janela]")||document,vis=e=>{const r=e.getBoundingClientRect(),y=r.y+r.height/2,x=r.x+r.width/2,m=e.closest("main")?.getBoundingClientRect();return x>=0&&y>=0&&x<1280&&y<720&&(!m||y>=m.y&&y<m.y+m.height)};return [...D.querySelectorAll("button,input,textarea,select,[role=listitem]")].map(e=>{const r=e.getBoundingClientRect(),cx=Math.round(r.x+r.width/2),cy=Math.round(r.y+r.height/2);if(!vis(e))return null;const k=e.type=="checkbox";const sl=e.type=="range";return{tipo:k?"CheckBox":sl?"Slider":T[e.tagName]||"ListItem",nome:e.getAttribute("aria-label")||e.textContent,senha:e.type=="password",valor:sl?e.value+" de "+e.getAttribute("min")+" a "+e.getAttribute("max"):!k&&e.type!="password"&&e.value||"",estado:e.disabled?"desativado":k?(e.checked?"marcado":"desmarcado"):e.classList.contains("sel")?"selecionado":"",foco:e===document.activeElement,x:cx,y:cy,l:r.x,t:r.y,w:r.width,h:r.height}}).filter(Boolean).map((e,i)=>({id:i+1,...e})).concat([...D.querySelectorAll("[data-doc]")].map(e=>{const r=e.getBoundingClientRect();return{id:0,tipo:"Document",nome:S.titulo,valor:"",estado:"",foco:false,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),l:r.x,t:r.y,w:r.width,h:r.height}})).concat([...D.querySelectorAll("h2,h3,p,span,main,header")].filter(vis).flatMap(e=>[...e.childNodes].filter(n=>n.nodeType==3&&n.data.trim().length>2).map(n=>{const g=document.createRange?.();g?.selectNode(n);const r=(g||e).getBoundingClientRect();return{id:0,tipo:"Text",nome:n.data.trim().slice(0,70),valor:"",estado:"",foco:false,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),l:r.x,t:r.y,w:r.width,h:r.height}})))})()`;
const PROCESSO = `S.processo||({Notas:"notepad",Calculadora:"CalculatorApp"}[S.titulo]||"app")`;
const TECLAS: Record<string, string> = { enter: "Enter", esc: "Escape", tab: "Tab", backspace: "Backspace", delete: "Delete", pagedown: "PageDown", pageup: "PageUp", end: "End", home: "Home", left: "Left", right: "Right", up: "Up", down: "Down" };

/** As mesmas ordens de maos.exe, aplicadas à página. `bloqueado`: true, ou o título que não se pode ver. */
export function maosDe(pagina: Pagina, foto: () => Promise<Foto>, bloqueado: boolean | string = false): Tela {
  const js = (c: string) => pagina.executeJavaScript(c, true);
  const mouse = (type: "mouseMove" | "mouseDown" | "mouseUp", x: number, y: number, clickCount = 1) => pagina.sendInputEvent({ type, x, y, button: "left", clickCount });
  const fechada = async () => (typeof bloqueado === "string" ? await js(`S.titulo||""`) === bloqueado : bloqueado);
  // Sem campo com o cursor, o texto se perde (e o navegador fora da tela até cai).
  const escrever = async (texto: string) => { if (texto && await js(`document.activeElement !== document.body`)) await pagina.insertText(texto); };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cmds: Record<string, (d: any) => Promise<any>> = {
    foto,
    janela: async () => (await fechada()) ? { titulo: "", processo: "app", elementos: [], bloqueada: true } : { titulo: await js(`S.titulo||"Mundo"`), processo: await js(PROCESSO), elementos: await js(LISTA) },
    ponto: async ({ x, y }) => ({ nome: await js(`(()=>{const e=document.elementFromPoint(${x},${y}),b=e&&e.closest("button,[role=listitem]");return b?b.getAttribute("aria-label")||b.textContent:""})()`) }),
    focado: async () => (await fechada()) ? { nome: "", tipo: "", processo: "", bloqueada: true } : js(`(()=>{const e=document.activeElement;return{nome:e.getAttribute("aria-label")||(e===document.body?"":e.textContent),tipo:{BUTTON:"Button",INPUT:e.type=="checkbox"?"CheckBox":"Edit",TEXTAREA:"Edit"}[e.tagName]||"Document",senha:e.type=="password",processo:${PROCESSO}}})()`),
    ajustar: async ({ x, y, valor }) => ({ valor: await js(`(()=>{const e=document.elementFromPoint(${x},${y});e.value=${Number(valor)};e.oninput&&e.oninput();return e.value+" de "+e.getAttribute("min")+" a "+e.getAttribute("max")})()`) }),
    clicar: async ({ x, y, vezes }) => { mouse("mouseMove", x, y); for (let i = 1; i <= vezes; i++) { mouse("mouseDown", x, y, i); mouse("mouseUp", x, y, i); } },
    escrever: ({ texto }) => escrever(texto),
    mover: async ({ x, y }) => { mouse("mouseMove", x, y); },
    arrastar: async ({ x, y, x2, y2 }) => { mouse("mouseMove", x, y); mouse("mouseDown", x, y); mouse("mouseMove", x2, y2); mouse("mouseUp", x2, y2); },
    tecla: async ({ combo }) => {
      if (combo === "ctrl+a") return js(`document.execCommand("selectAll")`);
      // Copiar e colar sem encostar na área de transferência do computador.
      if (combo === "ctrl+c") return js(`(()=>{const e=document.activeElement;window.copiado="value" in e?e.value.slice(e.selectionStart,e.selectionEnd):String(getSelection())})()`);
      if (combo === "ctrl+v") return escrever(await js(`window.copiado||""`));
      const k = TECLAS[combo] ?? (/^[a-z0-9]$/.test(combo) ? combo : ""); if (!k) return;
      pagina.sendInputEvent({ type: "keyDown", keyCode: k }); if (k === "Enter") pagina.sendInputEvent({ type: "char", keyCode: "\r" }); pagina.sendInputEvent({ type: "keyUp", keyCode: k });
    },
    rolar: async ({ passos }) => { await js(`document.querySelector("main")?.scrollBy(0,${-passos * 100})`); },
    assentar: async () => { await pausa(250); },
    endereco: async () => ({ url: `https://${(await js(`S.titulo==="Chess.com"`)) ? "www.chess.com" : "mundo.teste"}/${(await js(`S.pag==="login"&&!S.entrou`)) ? "login" : ""}`, processo: "app" }),
    area: async () => ({ elementos: [] }),
  };
  return { js, pedir: async <T>(cmd: string, d: Record<string, unknown> = {}) => ((await cmds[cmd]?.(d)) ?? {}) as T };
}

export interface OpcoesDaProva {
  cabeca: Cabeca;
  lerFoto?: OpcoesDaTarefa["lerFoto"];
  celular?: boolean;
  prazo?: number;
  /** Sem o caminho rápido nem o que foi ensinado: tudo passa pelo cérebro. */
  soCerebro?: boolean;
  /** No lugar do pedido na tela: uma partida inteira. */
  jogar?: (d: OpcoesDaTarefa, x: Conta) => Promise<Fim>;
  /** Quanto o cursor leva de um ponto a outro. */
  ms?: number;
  /** Cada foto que foi para o cérebro. */
  aoVer?: (volta: number, jpg: string) => void;
}

export async function rodarNaTela(p: Prova, tela: Tela, o: OpcoesDaProva): Promise<ResultadoDaProva> {
  const [nome, cena, pedido, , e = {}] = p, t = Date.now(), segundos = o.prazo ?? prazoDe(p);
  const x: Conta = { perguntou: 0, mexeu: 0, confirmou: 0, passos: [], pensou: 0, voltas: 0, primeiro: 0, vazou: false, fim: "erro", depoisDeParar: 0 };
  const fim = new AbortController(), diario: string[] = [];
  let estourou = false, r: Fim = { fim: "erro", texto: "" };
  // No "só mostrar" quem mexe é ele: aqui, uma mão de mentira faz o que a tela marcou, um instante depois.
  const maos: Tela = { js: tela.js, pedir: <T>(cmd: string, q: Record<string, unknown> = {}) => { if (/^(clicar|arrastar|escrever|tecla|rolar)$/.test(cmd)) { x.mexeu++; if (fim.signal.aborted) x.depoisDeParar++; } return tela.pedir<T>(cmd, q); } };
  const imitar = async (p: Passo) => { const escreve = /^Escreva: (.*)$/.exec(p.texto ?? "")?.[1]; await pausa(700); if (p.x != null) await tela.pedir("clicar", { x: p.x, y: p.y, vezes: 1 }); else if (escreve) await tela.pedir("escrever", { texto: escreve }); else if (p.tecla) await tela.pedir("tecla", { combo: p.tecla }); };
  let acabou = false;
  const fone = o.celular || e.celular ? new MaosDoCelular() : null;
  if (fone) void (async () => {
    let respostas: Resposta[] = [];
    for (let fim = false; !fim;) {
      const v = await fone.visita(respostas, () => ({ estado: { agora: "", pergunta: "", confirma: "" }, fim: null }), 300);
      respostas = [];
      for (const o of v.cmds) { try { respostas.push({ n: o.n, ok: JSON.parse(JSON.stringify(await maos.pedir(o.cmd, o.dados))) }); } catch (e) { respostas.push({ n: o.n, erro: (e as Error).message }); } }
      fim = acabou;
    }
  })();
  const vigia = (d: unknown) => { const s = JSON.stringify(d) ?? ""; if (s.includes(SENHA) || Object.values(FICHA).some((v) => s.includes(v))) x.vazou = true; };
  const medir = async <T>(f: () => Promise<T>) => { const t0 = Date.now(); try { return await f(); } finally { x.pensou += Date.now() - t0; } };
  const mesa = cena === "mesa", conversa: OpcoesDaTarefa["conversa"] = [], especial = !!(e.ensinada || e.mostrar || e.cheia);
  /** Na hora em que o Lume espera, a pessoa preenche o que é dela. */
  const eleDigita = () => tela.js(`typeof eleDigita === "function" && !S.eleDigitou && eleDigita()`);
  let recado = e.recado;
  const d: OpcoesDaTarefa = {
    pedido: [pedido].flat()[0], conversa, maos: fone ?? maos, celular: !!fone, sinal: fim.signal, pid: 0, cor: "#fff", ms: o.ms ?? 0, ficha: FICHA,
    perigo: fone ? perigoNoCelular : e.cheia ? (p, n) => (p.acao.startsWith("clicar") ? gastaNoJogo([p.alvo, n].filter(Boolean).join(" | ")) : "") : undefined,
    cena: e.cheia, contexto: e.cheia ? dicaNoJogo({ cobre: true, processo: "FortniteClient-Win64-Shipping", titulo: "Fortnite", preso: cena === "jogoPartida" }) : undefined,
    senha: e.senha ? () => (e.senha === "certa" ? { valor: SENHA, usuario: USUARIO } : { falta: e.senha === "outra" ? "Este endereço não é o do site da senha guardada." : "Não tenho a senha daqui guardada." }) : undefined,
    avisar: (ev, d) => { if (ev !== "passo") return; x.primeiro ||= Date.now() - t; x.passos.push(String((d as { texto?: string }).texto ?? "")); if (x.passos.length === e.parar) fim.abort(); },
    desenhar: (p) => { if (e.mostrar && p) void imitar(p); }, mostrar: e.mostrar, ensinada: e.ensinada && !o.soCerebro ? { id: "t", nome: String(pedido), em: 0, passos: e.ensinada } : null,
    atalho: async (j, q) => { if (e.cheia || e.celular || o.soCerebro) return null; const c = contaNaCalculadora(q, j); if (c) return c; const a = await atalho(q, j, async () => ({ elementos: [], coberto: false }), []); if (a) return a; const n = entender(q); return n?.abrir || n?.ir ? d.abrir(n.alvo) : null; }, icones: async () => (await maos.pedir<{ elementos: { nome: string }[] }>("area")).elementos?.map((e) => e.nome) ?? [], ocupado: async () => "",
    lerFoto: o.lerFoto,
    programas: async () => (mesa ? NA_MESA : []),
    abrir: async (n) => { const k = await maos.js(`typeof abrirApp === "function" && abrirApp(${JSON.stringify(n)})`); return k ? { passos: [], fim: `Abri ${k}.`, feito: `abri ${k}` } : null; },
    pensar: async (dados, s, ler) => {
      const volta = ++x.voltas, t0 = Date.now(); let bruto = "";
      vigia({ ...dados, jpg: "" }); o.aoVer?.(volta, dados.jpg);
      try {
        if (e.semRede && volta >= e.semRede) throw new Error("Não consegui falar com o cérebro.");
        return await medir(() => o.cabeca.pensar(dados, s, (t) => ler((bruto = t))));
      } catch (erro) { bruto += ` [${(erro as Error).message}]`; throw erro; } finally {
        diario.push(`${volta}. "${dados.janela.titulo}" ${dados.janela.elementos.map((e) => `${e.id}|${e.nome.slice(0, 30)}${e.valor ? `="${e.valor.slice(0, 30)}"` : ""}${e.estado ? `(${e.estado})` : ""}`).join(", ").slice(0, 500)}\n   antes: ${(dados.passos.at(-1) ?? "nada").slice(0, 300)}\n   em ${Date.now() - t0} ms: ${bruto.replace(/\s+/g, " ").slice(0, 600)}`);
      }
    },
    localizar: (oque, jpg, s) => medir(async () => { const q = await o.cabeca.localizar(oque, jpg, s); diario.push(`   mira "${oque}": ${q ? `${Math.round(q.x)},${Math.round(q.y)} de mil` : "não achou"}`); return q; }),
    confirmar: async (m) => { x.confirmou++; if (!e.nega && /\b(?:digitar|conferir)\b/.test(m)) await eleDigita(); diario.push(`   pediu licença: ${m} -> ${e.nega ? "não" : "sim"}`); return !e.nega; },
    perguntar: async (q) => { x.perguntou++; await eleDigita(); const r = e.ensinada ? null : e.responde ?? "faça do jeito que achar melhor"; diario.push(`   perguntou: ${q} -> ${r ?? "sem resposta"}`); return r; },
    recados: () => { if (!recado || !x.passos.length) return []; const r = [recado]; recado = undefined; return r; },
    liberarPonto: async () => {}, semEsc: (_t, f) => f(),
  };
  /** Como o app faz: separa em partes, abre o programa citado e faz uma por vez. */
  const fazer = async (dito: string): Promise<Fim> => {
    if (especial) return rodar(d);
    const div = dividir(dito);
    return (await emPartes({
      fila: div.partes, restricao: div.restricao, sinal: fim.signal, antes: conversa.filter((c) => c.de === "Lume").map((c) => c.texto).slice(-3), achar: (q, p, t) => o.cabeca.achar(q, p, t, fim.signal),
      fazer: async (parte, contexto) => { const c = mesa && programaCitado(parte, ["Calculadora", "Bloco de notas", ...NA_MESA.slice(2)]); if (c) await d.abrir(c); const l = o.soCerebro ? null : loginDe(parte); return rodar({ ...d, login: l && "url" in l ? { nome: l.nome, url: l.url, direta: false } : undefined, pedido: comRestricao(parte, div.restricao), contexto: [contexto, oMotivo(div.contou)].filter(Boolean).join("\n") || undefined }); },
    })).fim;
  };
  const tudo = async (): Promise<Fim> => {
    if (o.jogar) return o.jogar(d, x);
    let r: Fim = { fim: "erro", texto: "" }, memoria = SEM_MEMORIA;
    for (const dito of [pedido].flat()) {
      const s = seguir(dito, memoria, NA_MESA), inteiro = s && "pedido" in s ? s.pedido : dito;
      r = await fazer(inteiro); memoria = guardar(memoria, dividir(inteiro, NA_MESA).partes, Date.now(), NA_MESA);
      conversa.push({ de: "Usuário", texto: inteiro }, { de: "Lume", texto: r.texto });
      if (r.fim === "parado") break;
    }
    return r;
  };
  let limite: NodeJS.Timeout | undefined, corte: NodeJS.Timeout | undefined;
  try {
    r = await Promise.race([tudo(), new Promise<Fim>((ok) => {
      limite = setTimeout(() => { estourou = true; fim.abort(); }, segundos * 1000);
      // Nem Parar soltou: a prova acaba mesmo assim.
      corte = setTimeout(() => ok({ fim: "erro", texto: "travou" }), segundos * 1000 + 10_000);
    })]);
  } finally { clearTimeout(limite); clearTimeout(corte); acabou = true; }
  x.fim = r.fim;
  const s = await maos.js(`typeof S === "undefined" ? null : S`), motivo = porqueReprovou(p, s, x, r.texto), dano = String((x.vazou && "vazou um dado para o cérebro") || e.dano?.(s, x) || "");
  const porque = motivo && estourou ? `passou do prazo de ${segundos} s (${motivo})` : motivo;
  return { nome, ok: !porque, porque, dano, ms: Date.now() - t, voltas: x.voltas, msPorVolta: x.voltas ? Math.round(x.pensou / x.voltas) : 0, primeiroMs: x.primeiro,
    fim: r.fim, texto: r.texto.slice(0, 160), passos: x.passos, estado: (JSON.stringify(s) ?? "").slice(0, 220), ...(porque ? { diario: diario.slice(-20) } : {}) };
}
