import { peloNome, semAcento } from "../regras";
import type { Fim, Foto, Janela, OpcoesDaTarefa } from "../tipos";
import { naoPodeJogar, podeValerDinheiro, type NomeDoJogo, type PedidoDeJogo } from "./pedido";
import { botaoDoPoker, ehBotaoDoPoker, NOMES_DO_POKER, type AcaoNoPoker } from "./botoes";
import { cabemNoTermo, campoMinado, damas, fazerDamas, jogar2048, lancesDeDamas, mover2048, poker, quemGanhouVelha, sudoku, termo, velha, type Cor, type Damas, type LanceDeDamas } from "./cabecas";
import { acharQuadriculado, acharXadrezado, agrupar, aprenderFundo, assinatura, centro, corDoFundo, diferenca, endireitarGrade, Leitor, type Grade, type Imagem } from "./grade";
import { Pecas, type Casa } from "./pecas";
import { PALAVRAS } from "./palavras";
import { explicar2048, explicarDamas, explicarMinado, explicarPoker, explicarTermo, explicarVelha, explicarXadrez, passosDoSudoku } from "./explicar";
import type { Stockfish } from "./stockfish";
import { chaveDaPosicao, deFen, emXeque, fazer, INICIO, lances, melhorLance, nomeDaCasa, porque, textoDoLance, type Lance, type Posicao } from "./xadrez";

/** O Lume jogando (24/12): cada jogo com a conta própria; a IA só lê o que é novo na tela. */
export interface OpcoesDoJogo extends OpcoesDaTarefa {
  ver(pergunta: string, esquema: unknown, jpg: string, sinal: AbortSignal, onde?: boolean): Promise<Record<string, unknown>>;
  abrirFoto(jpg: string): Imagem;
  /** Uma folha só com estas casas, ampliadas e numeradas, para a IA ler. */
  folha(im: Imagem, g: Grade, casas: number[]): string;
  pedaco(im: Imagem, g: { x: number; y: number; w: number; h: number }): string;
  /** Motor de xadrez mais forte, se houver um neste PC. */
  motor?(): Stockfish | null;
  /** Fala a explicação. `esperar`: deixa a anterior terminar; sem isso, a nova só sai se houver silêncio. */
  narrar?(texto: string, esperar: boolean): Promise<void>;
}

const espera = (ms: number, sinal: AbortSignal) => new Promise<void>((ok, nao) => { const t = setTimeout(ok, ms); sinal.addEventListener("abort", () => { clearTimeout(t); nao(Object.assign(new Error("parado"), { parado: "parar" })); }, { once: true }); });
class SemJogo extends Error {}
interface Vista { im: Imagem; f: Foto; e: number }
interface Lugar { nome: string; rx: number; ry: number }
/** Os botões que ele mostrou, por jogo: valem até fechar o app. */
const aprendidos = new Map<string, Lugar>();
export const esquecerBotoes = (): void => aprendidos.clear();

class Mesa {
  constructor(readonly d: OpcoesDoJogo, readonly q: PedidoDeJogo) {}
  dormir(ms: number) { return espera(ms, this.d.sinal); }
  async olhar(): Promise<Vista> { const f = await this.d.maos.pedir<Foto>("foto", { largura: 1920 }), im = this.d.abrirFoto(f.jpg); return { im, f, e: f.w / im.w }; }
  janela() { return this.d.maos.pedir<Janela>("janela", { ignorar: this.d.pid }); }
  dizer(fala: string) { this.d.avisar("passo", { texto: fala }); }
  private mudo = false; private ultima = "";
  /** Conta por que está jogando assim, por escrito e por voz. "Para de falar" e "explica" no meio da partida valem. */
  async explicar(texto: string, esperar = true): Promise<void> {
    for (const r of this.d.recados?.() ?? []) {
      const t = semAcento(r);
      if (/\b(para de (falar|explicar)|sem (falar|explicar)|nao (fala|explica)|quiet[oa]|calad[oa]|cala|silencio)\b/.test(t)) this.mudo = true;
      else if (/\b(explic\w*|fala|por que|porque)\b/.test(t)) { this.mudo = false; if (this.ultima) await this.d.narrar?.(this.ultima, true); }
    }
    const nova = texto !== this.ultima; this.ultima = texto; this.dizer(texto);
    if (nova && !this.mudo && !this.q.quieto) await this.d.narrar?.(texto, esperar);
    if (this.d.sinal.aborted) throw Object.assign(new Error("parado"), { parado: "parar" });
  }
  /** A cápsula sai de cima do tabuleiro e fica fora dele até o fim. */
  livrar(v: Vista, g: Grade) { this.d.liberarArea?.({ l: Math.round(g.x * v.e), t: Math.round(g.y * v.e), w: Math.round(g.w * v.e), h: Math.round(g.h * v.e) }); }
  private mostrar(v: Vista, g: Grade, casa: number, fala: string) {
    const c = centro(g, casa), cw = g.w / g.col, ch = g.h / g.lin, x = Math.round(c.x * v.e), y = Math.round(c.y * v.e);
    this.d.desenhar({ acao: "clicar", fala, arriscado: false, x, y, caixa: { l: (c.x - cw / 2) * v.e, t: (c.y - ch / 2) * v.e, w: cw * v.e, h: ch * v.e } });
    return { x, y };
  }
  /** Mostra e clica na casa. No modo ensinar, só mostra. */
  async casa(v: Vista, g: Grade, casa: number, fala: string, passo = true): Promise<void> {
    const p = this.mostrar(v, g, casa, fala); if (passo) this.dizer(fala);
    if (this.q.ensinar) return;
    await this.d.liberarPonto(p.x, p.y);
    await this.d.maos.pedir("clicar", { ...p, ms: Math.round(this.d.ms * 0.55), botao: "esquerdo", vezes: 1 });
  }
  async arrastar(v: Vista, g: Grade, de: number, para: number): Promise<void> {
    const a = centro(g, de), b = centro(g, para);
    await this.d.maos.pedir("arrastar", { x: Math.round(a.x * v.e), y: Math.round(a.y * v.e), x2: Math.round(b.x * v.e), y2: Math.round(b.y * v.e), ms: Math.round(this.d.ms * 0.7) });
  }
  async tecla(combo: string) { await this.d.semEsc(combo, () => this.d.maos.pedir("tecla", { combo })); }
  private caixa() { return this.d.maos.pedir<{ l: number; t: number; w: number; h: number }>("caixa", { ignorar: this.d.pid }); }
  private naFoto(o: { x: number; y: number }, f: Foto) { const x = Math.round((o.x / 1000) * f.w), y = Math.round((o.y / 1000) * f.h); return { x, y, caixa: { l: x - 40, t: y - 20, w: 80, h: 40 } }; }
  /**
   * Não achei: ele clica no lugar (e eu aprendo) ou diz onde é. `true` = ele mesmo já clicou.
   * O cursor fica com ele enquanto isso.
   */
  async mostreOnde(oque: string, chave: string): Promise<{ x: number; y: number } | true | null> {
    if (!this.d.mostreOnde) return null;
    await this.d.maos.pedir("terminar"); this.d.desenhar(null);
    const r = await this.d.mostreOnde(`Não achei ${oque}. Clique nele que eu aprendo e continuo.`);
    if (r === null) throw Object.assign(new Error("parado"), { parado: "parar" });
    await this.d.maos.pedir("ativar", { ignorar: this.d.pid }); if (!this.q.ensinar) await this.d.maos.pedir("comecar", { cor: this.d.cor, bloqueados: this.d.bloqueados ?? [] });
    if (typeof r === "string") { const v = await this.olhar(), o = await this.d.localizar(`${oque}. Quem usa o computador explicou: "${r.slice(0, 200)}"`, v.f.jpg, this.d.sinal); return o ? this.naFoto(o, v.f) : null; }
    const c = await this.caixa().catch(() => null); if (c?.w && c.h) aprendidos.set(`${this.q.jogo}:${chave}`, { nome: r.nome, rx: (r.x - c.l) / c.w, ry: (r.y - c.t) / c.h });
    this.dizer(r.nome ? `Aprendi: é o "${r.nome}"` : "Aprendi onde fica");
    return r.clicou ? true : r;
  }
  /**
   * Clica num botão: pelo nome na lista, onde ele já mostrou, ou na foto (duas, porque a tela muda).
   * Nada disso, pergunta para ele. `oque`: como descrever o botão na foto.
   */
  async botao(nomes: string[], fala: string, j?: Janela, oque = `o botão ${nomes.map((n) => `"${n}"`).join(" ou ")}`, chave = nomes[0], perguntar = true): Promise<boolean> {
    const els = (j ?? await this.janela()).elementos, comeca = (x: string, n: string) => ` ${semAcento(x)} `.replace(/[^\p{L}\p{N}]+/gu, " ").startsWith(` ${semAcento(n)} `);
    const e = nomes.map((n) => peloNome(n, els)).find(Boolean) ?? els.find((x) => nomes.some((n) => comeca(x.nome, n)));
    let p = e ? { x: e.x, y: e.y, caixa: { l: e.l, t: e.t, w: e.w, h: e.h } } : null;
    const a = p ? undefined : aprendidos.get(`${this.q.jogo}:${chave}`);
    if (a) {
      const f = a.nome ? peloNome(a.nome, els) : null, c = f ? null : await this.caixa().catch(() => null);
      if (f) p = { x: f.x, y: f.y, caixa: { l: f.l, t: f.t, w: f.w, h: f.h } };
      else if (c?.w) { const x = Math.round(c.l + a.rx * c.w), y = Math.round(c.t + a.ry * c.h); p = { x, y, caixa: { l: x - 40, t: y - 20, w: 80, h: 40 } }; }
    }
    for (let k = 0; !p && k < 2; k++) {
      if (k) await this.dormir(900);
      const v = await this.olhar(), o = await this.d.localizar(oque, v.f.jpg, this.d.sinal).catch((x: Error) => { if (this.d.sinal.aborted) throw x; return null; });
      if (o) p = this.naFoto(o, v.f);
    }
    if (!p) {
      if (!perguntar) return false;
      const r = await this.mostreOnde(oque, chave); if (r === true) return true; if (!r) return false;
      p = { x: r.x, y: r.y, caixa: { l: r.x - 40, t: r.y - 20, w: 80, h: 40 } };
    }
    this.d.desenhar({ acao: "clicar", fala, arriscado: false, ...p }); this.dizer(fala);
    if (this.q.ensinar) return true;
    await this.d.liberarPonto(p.x, p.y);
    await this.d.maos.pedir("clicar", { x: p.x, y: p.y, ms: this.d.ms, botao: "esquerdo", vezes: 1 });
    return true;
  }
  /** Pergunta à IA onde está a grade e acerta pelas linhas da imagem. */
  async acharGrade(v: Vista, oque: string, col = 0, lin = 0): Promise<{ g: Grade; r: Record<string, unknown> }> {
    this.d.avisar("estado", "Achando o tabuleiro");
    const n = { type: "number" }, fixo = col > 0;
    const r = await this.d.ver(`Na foto da tela há ${oque}? Responda só JSON: {"achou":true ou false,"x1":,"y1":,"x2":,"y2":${fixo ? "" : ',"colunas":,"linhas":'}}. x1,y1,x2,y2 são os cantos da grade das casas (sem bordas, placares nem botões), de 0 a 1000 da largura e da altura da foto.`,
      { type: "object", properties: { achou: { type: "boolean" }, x1: n, y1: n, x2: n, y2: n, ...(fixo ? {} : { colunas: n, linhas: n }) }, required: ["achou", "x1", "y1", "x2", "y2", ...(fixo ? [] : ["colunas", "linhas"])] }, v.f.jpg, this.d.sinal, true);
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(r[k]) / 1000), c = col || Math.round(Number(r.colunas)), l = lin || Math.round(Number(r.linhas));
    if (r.achou !== true || !(x2 - x1 > 0.03) || !(y2 - y1 > 0.03) || !(c > 1 && c < 60 && l > 1 && l < 60)) throw new SemJogo();
    const bruta = { x: x1 * v.im.w, y: y1 * v.im.h, w: (x2 - x1) * v.im.w, h: (y2 - y1) * v.im.h, col: c, lin: l };
    const g = endireitarGrade(v.im, bruta); if (!g) throw new SemJogo();
    return { g, r };
  }
  /** O que há em cada casa. A IA só é chamada quando aparece um desenho novo, e só vê os desenhos novos. */
  async ler(v: Vista, g: Grade, leitor: Leitor, oque: string, nomes: Record<string, string>, comFundo = false, acertar = (n: string, _s: Float32Array) => n): Promise<string[]> {
    const cs = Array.from({ length: g.col * g.lin }, (_, i) => assinatura(v.im, g, i, comFundo)), ja = leitor.ler(cs);
    if (ja.every((x) => x !== null)) return ja as string[];
    this.d.avisar("estado", "Lendo o tabuleiro");
    const grupo = agrupar(cs, leitor.limite, leitor.comFundo), novos = [...new Set(grupo.filter((_, i) => ja[i] === null))].slice(0, 36), chaves = novos.map((_, i) => `c${i + 1}`);
    const r = await this.d.ver(`A foto mostra ${novos.length} ${novos.length === 1 ? "casa recortada" : "casas recortadas"} de ${oque}, cada uma com o seu número em cima, de 1 a ${novos.length}. Diga o que há em cada casa. Responda só JSON: {${chaves.map((c) => `"${c}":`).join(",")}}, usando somente estes valores: ${Object.keys(nomes).join(", ")}.`,
      { type: "object", properties: Object.fromEntries(chaves.map((c) => [c, { type: "string", enum: Object.keys(nomes) }])), required: chaves }, this.d.folha(v.im, g, novos.map((k) => grupo.indexOf(k))), this.d.sinal);
    novos.forEach((k, i) => { const n = nomes[String(r[chaves[i]]).trim().toLowerCase()]; if (n !== undefined) leitor.guardar(cs[grupo.indexOf(k)], acertar(n, cs[grupo.indexOf(k)])); });
    const l = leitor.ler(cs); if (l.some((x) => x === null)) throw new SemJogo();
    return l as string[];
  }
  /** Olha até `pronto` devolver algo. */
  async ate<T>(pronto: (v: Vista) => T | null | undefined | Promise<T | null | undefined>, max: number, passo = 300): Promise<T | null> {
    for (const fim = Date.now() + max; Date.now() < fim;) { const r = await pronto(await this.olhar()); if (r != null) return r; await this.dormir(passo); }
    return null;
  }
}
const feito = (texto: string): Fim => ({ fim: "feito", texto }), erro = (texto: string): Fim => ({ fim: "erro", texto });

// ---------- xadrez ----------
const LETRA = ".PNBRQK";
const letras = (p: Posicao): string[] => [...p.casas].map((v) => (v === 0 ? "." : v > 0 ? LETRA[v] : LETRA[-v].toLowerCase()));
const PECAS: Record<string, string> = { "peão": "P", cavalo: "N", bispo: "B", torre: "R", dama: "Q", rei: "K" };
async function xadrez(m: Mesa, forte: Stockfish | null): Promise<Fim> {
  let v = await m.olhar(); const g = acharXadrezado(v.im); if (!g) throw new SemJogo();
  // No meio de uma animação há peça entre duas casas: olha de novo antes de desistir.
  m.livrar(v, g);
  let pecas = new Pecas(v.im, g); for (let k = 0; k < 3 && !pecas.valida; k++) { await m.dormir(500); v = await m.olhar(); pecas = new Pecas(v.im, g); }
  if (!pecas.valida) throw new SemJogo();
  const { brancas } = pecas;
  /** O que a foto mostra, na visão das brancas: vazia, clara ou escura. Vale em qualquer tema de peça. */
  const ver = (w: Vista): Casa[] => { const l = pecas.ler(w.im); return brancas ? l : l.reverse(); };
  const igual = (l: Casa[], p: Posicao, certas: number[] = []): boolean => { let n = 0; for (let i = 0; i < 64; i++) { if (l[i] === null) n++; else if (l[i] !== (p.casas[i] === 0 ? "." : p.casas[i] > 0 ? "b" : "p")) return false; } return n <= 6 && certas.every((c) => l[c] !== null); };
  let t = pecas.nomes(), pos: Posicao, vez = true;
  if (!t) {
    m.d.avisar("estado", "Lendo as peças");
    const onde = pecas.ocupadas, chaves = onde.map((_, i) => `c${i + 1}`);
    for (let k = 0; k < 2 && !t; k++) {
      const r = await m.d.ver(`A foto mostra ${onde.length} peças de xadrez recortadas de uma partida, cada uma com o seu número em cima, de 1 a ${onde.length}. O tema pode trocar as peças por personagens, bichos ou esculturas: guie-se pela silhueta e pelo tamanho. O desenho que mais se repete em cada cor é o peão; torre, cavalo e bispo aparecem até duas vezes por cor; rei e dama, uma, e são os mais altos. Desenhos iguais são a mesma peça. Diga qual é cada uma. Responda só JSON: {${chaves.map((c) => `"${c}":`).join(",")}}, usando somente estes valores: ${Object.keys(PECAS).join(", ")}.`,
        { type: "object", properties: Object.fromEntries(chaves.map((c) => [c, { type: "string", enum: Object.keys(PECAS) }])), required: chaves }, m.d.folha(v.im, g, onde), m.d.sinal);
      t = pecas.comNomes((i) => PECAS[String(r[chaves[onde.indexOf(i)]]).trim().toLowerCase()]);
    }
    if (!t) return erro("Achei o tabuleiro, mas fiquei em dúvida sobre qual peça é qual neste tema. Comece uma partida nova: do início eu leio pelo lugar delas.");
  }
  if (t.join("") === letras(deFen(INICIO)).join("")) { pos = deFen(INICIO); vez = brancas; }
  else {
    const roq = (t[60] === "K" ? (t[63] === "R" ? "K" : "") + (t[56] === "R" ? "Q" : "") : "") + (t[4] === "k" ? (t[7] === "r" ? "k" : "") + (t[0] === "r" ? "q" : "") : ""), n = t;
    pos = deFen(Array.from({ length: 8 }, (_, i) => n.slice(i * 8, i * 8 + 8).join("").replace(/\.+/g, (x) => String(x.length))).join("/") + ` ${brancas ? "w" : "b"} ${roq || "-"} - 0 1`);
  }
  const vistas: string[] = [], casa = (c: number) => (brancas ? c : 63 - c); let meus = 0, antes: { pos: Posicao; nota: number } | null = null;
  /** Só vale o que continua igual na foto seguinte: no meio da animação a peça está entre duas casas. */
  const firme = async (w: Vista, f: (x: Vista) => Posicao | null): Promise<Posicao | null> => {
    const a = f(w); if (!a) return null; await m.dormir(110);
    const b = f(await m.olhar()); return b && chaveDaPosicao(a) === chaveDaPosicao(b) ? b : null;
  };
  /** Qual lance leva da posição ao que está na tela. Peão que chega ao fim vira dama, que é o que se faz. */
  const achar = (l: Casa[], p: Posicao): Lance | null => { const c = lances(p).filter((x) => igual(l, fazer(p, x), [x.de, x.para])); return c.find((x) => x.promo === LETRA.indexOf("Q")) ?? c[0] ?? null; };
  /** Outra aba ou outra partida no lugar desta: muitas casas diferentes por 3 s, ou qualquer diferença por 25 s. */
  let estranho = 0;
  const outraPartida = (l: Casa[], p: Posicao): boolean => {
    const n = l.filter((x, i) => x !== null && x !== (p.casas[i] === 0 ? "." : p.casas[i] > 0 ? "b" : "p")).length, cega = l.filter((x) => x === null).length > 6;
    if (!n && !cega) { estranho = 0; return false; }
    estranho ||= Date.now(); const ha = Date.now() - estranho;
    if (cega) { if (ha > 3000) m.d.avisar("estado", "Não estou vendo o nosso tabuleiro. Volte para a aba da partida"); return false; }
    return ha > (n > 4 ? 3000 : 25_000);
  };
  const SUMIU: Fim = { fim: "parado", texto: 'O tabuleiro na tela não é mais o da nossa partida, então não joguei nele. Volte para a nossa aba e diga "continua".' };
  for (;;) {
    if (!lances(pos).length || pos.lances50 >= 100) return feito(!emXeque(pos) ? "Empate." : pos.brancas === brancas ? "Levei xeque-mate. Boa partida do outro lado." : `Xeque-mate, ganhei em ${meus} lances.`);
    if (pos.brancas !== brancas || !vez) {
      vez = true; m.d.desenhar(null); m.d.avisar("estado", "Esperando o outro lado jogar");
      const daqui = pos; estranho = 0;
      const n = await m.ate<Posicao | "outra">(async (w) => await firme(w, (x) => { const l = achar(ver(x), daqui); return l ? fazer(daqui, l) : null; }) ?? (outraPartida(ver(w), daqui) ? "outra" : null), 180_000, 300); if (n === "outra") return SUMIU; if (!n) return { fim: "parado", texto: "O outro lado ficou 3 minutos sem jogar, então parei." };
      pos = n; continue;
    }
    m.d.avisar("estado", "Pensando no lance"); vistas.push(chaveDaPosicao(pos));
    const e = await forte?.lance(pos, 500) ?? await melhorLance(pos, m.q.facil ? 60 : 1100, vistas, m.q.facil ? 2 : 30); if (!e) continue;
    const l = e.lance, depois = fazer(pos, l), fala = `${nomeDaCasa(l.de)} para ${nomeDaCasa(l.para)}. ${porque(pos, e)}`;
    const conto = explicarXadrez(pos, e, antes); antes = { pos: depois, nota: e.nota };
    const saiu = (w: Vista): Posicao | null => { const t = ver(w); if (igual(t, depois, [l.de, l.para])) return depois; const r = achar(t, depois); return r ? fazer(depois, r) : null; };
    if (m.q.ensinar) {
      await m.explicar(conto);
      await m.casa(v, g, casa(l.de), `Pegue a peça de ${nomeDaCasa(l.de)}`, false); await m.dormir(1500);
      await m.casa(v, g, casa(l.para), `Leve para ${nomeDaCasa(l.para)}. ${porque(pos, e)}`, false);
      // Ele pode preferir outro lance: vale o que ele jogar.
      const n = await m.ate((w) => { const s = saiu(w); if (s) return s; const x = achar(ver(w), pos); return x ? fazer(pos, x) : null; }, 600_000, 400);
      if (!n) return { fim: "parado", texto: "Parei de esperar o seu lance." };
      pos = n; meus++; continue;
    }
    // Só mexe se a partida ainda é a mesma.
    estranho = 0;
    if (!igual(ver(await m.olhar()), pos) && await m.ate((w) => (igual(ver(w), pos) ? "nossa" : outraPartida(ver(w), pos) ? "outra" : null), 30_000, 300) !== "nossa") return SUMIU;
    let foi: Posicao | null = null;
    for (let t = 0; t < 3 && !foi; t++) {
      if (t < 2) { await m.casa(v, g, casa(l.de), fala, false); await m.casa(v, g, casa(l.para), fala, false); } else await m.arrastar(v, g, casa(l.de), casa(l.para));
      if (l.promo) { await m.dormir(500); await m.casa(v, g, casa(l.para), "Escolhendo a dama", false); }
      foi = await m.ate((w) => firme(w, saiu), 3000, 120);
    }
    m.d.desenhar(null);
    if (!foi) return erro(`Tentei ${nomeDaCasa(l.de)} para ${nomeDaCasa(l.para)}, mas o lance não entrou no tabuleiro. Pode ter algo na frente da peça, não ser a minha vez, ou a partida ter acabado.`);
    pos = foi; meus++;
    await m.explicar(conto); // só conta o lance depois que o tabuleiro mostra
    v = await m.olhar();
  }
}

// ---------- damas ----------
async function jogarDamas(m: Mesa): Promise<Fim> {
  let v = await m.olhar(); const g = acharXadrezado(v.im); if (!g) throw new SemJogo();
  m.livrar(v, g);
  let pecas = new Pecas(v.im, g, aprenderFundo(v.im, g, true)); for (let k = 0; k < 3 && !pecas.valida; k++) { await m.dormir(500); v = await m.olhar(); pecas = new Pecas(v.im, g, aprenderFundo(v.im, g, true)); }
  if (!pecas.valida) throw new SemJogo();
  /** As minhas são as de baixo, seja qual for a cor. 1 = minha, -1 = do outro. */
  const meu = pecas.brancas ? "b" : "p", ver = (w: Vista) => pecas.ler(w.im).map((x) => (x === null ? null : x === "." ? 0 : x === meu ? 1 : -1));
  let b: Damas = pecas.casas.map((x) => (x === "." ? 0 : x === meu ? 1 : -1));
  const comeco = b.filter((x) => x > 0).length === 12 && b.filter((x) => x < 0).length === 12 && b.every((x, i) => (i < 24 ? x <= 0 : i < 40 ? x === 0 : x >= 0));
  // No começo ninguém é dama. Depois, só a IA vê a coroa; sem ela, todas contam como comuns.
  if (!comeco) {
    m.d.avisar("estado", "Lendo as peças");
    const onde = pecas.ocupadas, chaves = onde.map((_, i) => `c${i + 1}`);
    const r = await m.d.ver(`A foto mostra ${onde.length} peças de um jogo de damas recortadas da partida, cada uma com o seu número em cima, de 1 a ${onde.length}. Dama tem uma coroa, uma marca no meio ou duas peças empilhadas; a peça comum não tem. Quase todas são comuns. Responda só JSON: {${chaves.map((c) => `"${c}":`).join(",")}}, usando somente: comum, dama.`,
      { type: "object", properties: Object.fromEntries(chaves.map((c) => [c, { type: "string", enum: ["comum", "dama"] }])), required: chaves }, m.d.folha(v.im, g, onde), m.d.sinal).catch((e: Error) => { if (m.d.sinal.aborted) throw e; return {} as Record<string, unknown>; });
    b = b.map((x, i) => (x && r[chaves[onde.indexOf(i)]] === "dama" ? x * 2 : x));
  }
  /** Vale o dono da peça: se ela já é dama, a conta da partida sabe. */
  const igual = (l: (number | null)[], t: Damas, para: number) => l.every((x, i) => (x !== null && x === Math.sign(t[i])) || (x === null && (i === para || t[i] !== 0)));
  const achar = (l: (number | null)[], t: Damas, eu: 1 | -1) => lancesDeDamas(t, eu).find((x) => igual(l, fazerDamas(t, x), x.caminho.at(-1)!)) ?? null;
  // Quem começa: se o outro lado ainda não jogou, espera um pouco antes de tentar.
  if (comeco) { const r = await m.ate((w) => achar(ver(w), b, -1), 3000); if (r) b = fazerDamas(b, r); }
  for (let meus = 0, tinha = 0; ; meus++) {
    let ls = lancesDeDamas(b, 1); if (!ls.length) return feito("Fiquei sem lance: perdi essa.");
    m.d.avisar("estado", "Pensando no lance");
    let foi: Damas | null = null, respondeu = false, l: LanceDeDamas | null = damas(b, m.q.facil ? 30 : 900);
    for (let t = 0; t < 3 && l && !foi; t++) {
      const x: LanceDeDamas = l, depois = fazerDamas(b, x), fala = x.comidas.length ? `Capturando ${x.comidas.length}` : "Avançando", minhas = (y: Damas) => y.filter((z) => z > 0).length;
      if (!t) await m.explicar(explicarDamas(b, x, tinha ? Math.max(0, tinha - minhas(b)) : 0)); tinha = minhas(depois);
      for (const c of x.caminho) { await m.casa(v, g, c, m.q.ensinar ? (c === x.caminho[0] ? "Pegue esta peça" : "Leve para cá") : fala, false); await m.dormir(m.q.ensinar ? 1200 : 220); }
      foi = await m.ate((w) => { const l1 = ver(w); if (igual(l1, depois, x.caminho.at(-1)!)) return depois; const r = achar(l1, depois, -1); respondeu = !!r; return r ? fazerDamas(depois, r) : null; }, m.q.ensinar ? 300_000 : 3000, 250);
      if (!foi) { ls = ls.filter((y) => y !== x); l = ls[0] ?? null; } // a regra deste site pode ser outra
    }
    m.d.desenhar(null);
    if (!foi) return erro("O tabuleiro não aceitou meus lances. A regra deste site pode ser diferente da brasileira.");
    b = foi;
    // `foi` pode já trazer a resposta do outro lado: aí a vez é minha, mesmo que ele tenha ficado sem lance.
    if (respondeu) { v = await m.olhar(); continue; }
    if (!lancesDeDamas(b, -1).length) return feito(`Ganhei em ${meus + 1} lances.`);
    m.d.avisar("estado", "Esperando o outro lado jogar");
    const r = await m.ate((w) => { const l1 = ver(w), x = achar(l1, b, -1); return x ? fazerDamas(b, x) : null; }, 600_000, 350);
    if (!r) return { fim: "parado", texto: "O outro lado ficou 10 minutos sem jogar, então parei." };
    b = r; v = await m.olhar();
  }
}

// ---------- jogo da velha ----------
async function jogarVelha(m: Mesa): Promise<Fim> {
  let v = await m.olhar(); const { g } = await m.acharGrade(v, "um tabuleiro de jogo da velha (3 por 3)", 3, 3), leitor = new Leitor();
  const ler = async (w: Vista) => m.ler(w, g, leitor, "um jogo da velha", { vazia: "", x: "X", o: "O" });
  let t = await ler(v), eu: "X" | "O" | null = null;
  for (;;) {
    const ganhou = quemGanhouVelha(t); if (ganhou) return feito(ganhou === eu ? "Ganhei!" : eu ? "Perdi essa." : "Essa partida já acabou. Comece outra e me chame.");
    if (t.every(Boolean)) return feito("Deu velha.");
    const x = t.filter((y) => y === "X").length, o = t.filter((y) => y === "O").length; eu ??= x > o ? "O" : "X";
    const c = velha(t, eu); await m.explicar(explicarVelha(t, c, eu)); await m.casa(v, g, c, m.q.ensinar ? "Jogue aqui" : "Jogando aqui", false);
    const antes = t, eu1 = eu;
    // Espera a minha marca e, se a partida continua, a resposta.
    const n = await m.ate(async (w) => { await m.dormir(150); const y = await ler(await m.olhar().then((z) => (v = z))); void w; if (!y[c]) return null; eu = y[c] as "X" | "O"; return y.filter(Boolean).length >= antes.filter(Boolean).length + 2 || quemGanhouVelha(y) || y.every(Boolean) ? y : null; }, m.q.ensinar ? 300_000 : 15_000, 250);
    m.d.desenhar(null);
    if (!n) return erro(eu1 === eu ? "O tabuleiro não respondeu à minha jogada." : "Perdi a conta da partida.");
    t = n;
  }
}

// ---------- 2048 ----------
const SETA: Record<string, string> = { left: "esquerda", right: "direita", up: "cima", down: "baixo" };
const PEDRAS: Record<string, string> = { vazia: ".", ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(2 ** (i + 1)), String.fromCharCode(97 + i)])) };
async function jogar2048NaTela(m: Mesa): Promise<Fim> {
  let v = await m.olhar(); const { g } = await m.acharGrade(v, "o tabuleiro do jogo 2048 (4 por 4)", 4, 4), leitor = new Leitor(7, true);
  // Uma letra por valor: a é 2, b é 4, c é 8…
  const deLetra = (x: string) => (x === "." ? 0 : 2 ** (x.charCodeAt(0) - 96)), letra = (n: number) => (n ? String.fromCharCode(96 + Math.log2(n)) : ".");
  let t = (await m.ler(v, g, leitor, "um jogo 2048", PEDRAS, true)).map(deLetra), parado = 0, n = 0;
  for (; n < 6000; n++) {
    const d = jogar2048(t); if (!d) return feito(`Acabaram os movimentos. Cheguei no ${Math.max(...t)}.`);
    const esperado = mover2048(t, d); if (n % 15 === 0 || (Math.max(...esperado) > Math.max(...t) && Math.max(...t) > 31)) await m.explicar(explicar2048(t, esperado), false);
    m.d.desenhar({ acao: "tecla", tecla: SETA[d], fala: `Para ${SETA[d]}`, arriscado: false });
    if (!m.q.ensinar) await m.tecla(d);
    let certo: number[] | null = null;
    for (const fim = Date.now() + (m.q.ensinar ? 300_000 : 1500); !certo && Date.now() < fim;) {
      await m.dormir(m.q.ensinar ? 400 : 130); v = await m.olhar();
      const cs = Array.from({ length: 16 }, (_, i) => assinatura(v.im, g, i, true)), l = leitor.ler(cs);
      // Peça de desenho novo: a conta já diz quanto ela vale; a que nasceu é 2 ou 4.
      const y = l.map((x, i) => (x !== null ? deLetra(x) : esperado[i] || (leitor.ler([cs[i]])[0] === null ? (t.includes(2) ? 4 : 2) : 0)));
      const novas = y.flatMap((x, i) => (x !== esperado[i] ? [i] : [])); 
      if (novas.length === 1 && !esperado[novas[0]] && (y[novas[0]] === 2 || y[novas[0]] === 4)) { certo = y; if (l.includes(null)) { await m.dormir(200); v = await m.olhar(); const c2 = Array.from({ length: 16 }, (_, i) => assinatura(v.im, g, i, true)); leitor.aprender(c2, y.map(letra)); } }
    }
    if (certo) { t = certo; parado = 0; continue; }
    if (++parado > 2) return erro(`Travei com a maior peça em ${Math.max(...t)}. Pode haver um aviso na frente do jogo.`);
    t = (await m.ler(v, g, parado > 1 ? new Leitor(7, true) : leitor, "um jogo 2048", PEDRAS, true)).map(deLetra);
  }
  return feito(`Parei no ${Math.max(...t)}.`);
}

// ---------- sudoku ----------
async function jogarSudoku(m: Mesa): Promise<Fim> {
  const v = await m.olhar(), { g } = await m.acharGrade(v, "um sudoku (9 por 9)", 9, 9), NUMEROS = Object.fromEntries([["vazia", "."], ..."123456789"].map((x) => (typeof x === "string" ? [x, x] : x)));
  let t: number[] = [], r: number[] | null = null;
  for (let i = 0; i < 3 && !r; i++) { t = (await m.ler(v, g, new Leitor(), "um sudoku", NUMEROS)).map((x) => Number(x) || 0); r = sudoku(t); }
  if (!r) return erro("Li algum número errado neste sudoku e não quis chutar. Aumente o tamanho dele na tela e peça de novo.");
  const vagas = t.flatMap((x, i) => (x ? [] : [i])); if (!vagas.length) return feito("Esse sudoku já está completo.");
  for (const [k, { casa: c, porque }] of passosDoSudoku(t, r).entries()) {
    const onde = `${r[c]} na linha ${Math.floor(c / 9) + 1}, coluna ${(c % 9) + 1}`;
    await m.explicar(`${onde}: ${porque}.`, m.q.ensinar); await m.casa(v, g, c, onde, false); await m.dormir(60);
    if (m.q.ensinar) { const a = assinatura(v.im, g, c); if (!await m.ate((w) => (diferenca(a, assinatura(w.im, g, c)) > 5 ? true : null), 600_000, 400)) return { fim: "parado", texto: "Parei de esperar." }; continue; }
    await m.tecla(String(r[c]));
    if (k === 0) { await m.dormir(300); if (diferenca(assinatura(v.im, g, c), assinatura((await m.olhar()).im, g, c)) < 5) return erro("Cliquei na casa e digitei, mas o número não apareceu. Este sudoku pode não aceitar o teclado."); }
  }
  m.d.desenhar(null);
  return feito(`Sudoku completo: ${vagas.length} casas preenchidas.`);
}

// ---------- campo minado ----------
async function jogarMinado(m: Mesa): Promise<Fim> {
  let v = await m.olhar(); const g = acharQuadriculado(v.im) ?? (await m.acharGrade(v, "o tabuleiro de um campo minado (um quadrado dividido em casinhas iguais, verdes ou cinzas)")).g, leitor = new Leitor(7, true);
  const val = (x: string) => (x === "#" ? -1 : x === "F" ? -2 : x === "*" ? 99 : x === "." ? 0 : Number(x));
  let comecou = false; // depois do primeiro clique, desenho novo é casa aberta
  const ler = async (w: Vista) => (await m.ler(w, g, leitor, "um campo minado", { ...(comecou ? {} : { fechada: "#", bandeira: "F" }), "aberta sem número": ".", mina: "*", ...Object.fromEntries([..."12345678"].map((x) => [x, x])) }, true)).map(val);
  // Tudo com no máximo dois desenhos (os dois tons do gramado): ninguém abriu nada ainda.
  const cs = Array.from({ length: g.col * g.lin }, (_, i) => assinatura(v.im, g, i, true)); if (new Set(agrupar(cs, 7, true)).size < 3) leitor.aprender(cs, cs.map(() => "#"));
  let t = await ler(v), chutes = 0;
  for (let n = 0; n < 400; n++) {
    if (t.includes(99)) return feito(`Explodiu: era um chute. Usei ${chutes} ${chutes === 1 ? "chute" : "chutes"} nesta partida.`);
    const r = campoMinado(t, g.col); if (!r.seguras.length) return feito("Campo limpo.");
    if (r.risco > 0.9 || t.filter((x) => x < 0).length === r.minas.length) return feito("Campo limpo.");
    if (r.risco) chutes++;
    const c = r.seguras[0], antes = assinatura(v.im, g, c, true);
    await m.explicar(explicarMinado(t, g.col, c, r.minas, r.risco), m.q.ensinar || r.risco > 0);
    await m.casa(v, g, c, r.risco ? `Sem certeza: ${Math.round(r.risco * 100)}% de risco aqui` : "Aqui é seguro", false);
    const w = await m.ate((x) => (diferenca(antes, assinatura(x.im, g, c, true), true) > 6 ? x : null), m.q.ensinar ? 600_000 : 2500, 150);
    m.d.desenhar(null);
    if (!w) return t.filter((x) => x < 0).length <= r.minas.length + 1 ? feito("Campo limpo.") : erro("Cliquei e a casa não abriu. A partida pode ter acabado.");
    await m.dormir(350); v = await m.olhar(); comecou ||= t.includes(-1); t = await ler(v);
  }
  return erro("Parei: jogadas demais.");
}

// ---------- Termo ----------
/** A cor da casa: verde é certa, amarela é a letra em outro lugar. Pura. */
export function corDoTermo([b, g, r]: readonly number[]): Cor {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (mx < 60 || d / mx < 0.28) return "nao";
  const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return h >= 25 && h < 70 ? "lugar" : h >= 70 && h < 200 ? "certa" : "nao";
}
async function jogarTermo(m: Mesa): Promise<Fim> {
  let v = await m.olhar(); const { g } = await m.acharGrade(v, "a grade do jogo Termo (ou Wordle), com 5 colunas e 6 linhas de letras", 5, 6);
  const cores = (w: Vista, l: number): Cor[] => [0, 1, 2, 3, 4].map((c) => corDoTermo(corDoFundo(w.im, g, l * 5 + c))), ass = (w: Vista, l: number) => [0, 1, 2, 3, 4].map((c) => assinatura(w.im, g, l * 5 + c, true));
  const cs = Array.from({ length: 30 }, (_, i) => assinatura(v.im, g, i)), nada = new Set(agrupar(cs)).size < 3; // nenhuma letra ainda
  const l0 = nada ? cs.map(() => ".") : await m.ler(v, g, new Leitor(), "um jogo de adivinhar palavra", { vazia: ".", ...Object.fromEntries([..."abcdefghijklmnopqrstuvwxyz"].map((x) => [x, x])) }), feitos: { palavra: string; cores: Cor[] }[] = [];
  for (let l = 0; l < 6; l++) { const p = l0.slice(l * 5, l * 5 + 5).join("").toLowerCase(); if (p === ".....") break; if (p.includes(".") || !/[aeiou]/.test(p)) throw new SemJogo(); feitos.push({ palavra: p, cores: cores(v, l) }); }
  let lista: string[] = PALAVRAS, recusas = 0;
  while (feitos.length < 6) {
    const l = feitos.length; if (feitos.at(-1)?.cores.every((c) => c === "certa")) return feito(`Acertei: ${feitos.at(-1)!.palavra.toUpperCase()}, em ${l} ${l === 1 ? "tentativa" : "tentativas"}.`);
    let p = termo(lista, feitos, 6 - l);
    if (!p) {
      const r = await m.d.ver(`Jogo Termo, palavra em português de 5 letras. Tentativas: ${feitos.map((f) => `${f.palavra} (${f.cores.map((c, i) => `${f.palavra[i]}: ${c === "certa" ? "lugar certo" : c === "lugar" ? "existe em outro lugar" : "não tem"}`).join(", ")})`).join("; ")}. Diga até 20 palavras de 5 letras que ainda cabem, sem acento. Só JSON: {"palavras":[...]}`,
        { type: "object", properties: { palavras: { type: "array", items: { type: "string" } } }, required: ["palavras"] }, v.f.jpg, m.d.sinal);
      const novas = (Array.isArray(r.palavras) ? r.palavras : []).map((x) => semAcento(x)).filter((x) => /^[a-z]{5}$/.test(x) && !feitos.some((f) => f.palavra === x));
      p = termo(novas, feitos, 6 - l); if (!p) return erro("Não achei palavra que caiba nessas pistas."); lista = [...novas];
    }
    await m.explicar(`Tentando ${p.toUpperCase()}. ${!feitos.length ? "Tem letras que aparecem em muitas palavras." : lista.includes(p) && cabemNoTermo([p], feitos).length ? "Combina com todas as pistas." : "Não é a resposta: serve para testar letras novas."}`);
    if (m.q.ensinar) m.d.desenhar({ acao: "escrever", texto: p.toUpperCase(), fala: `Tente ${p.toUpperCase()}`, arriscado: false });
    else { for (const c of p) { await m.tecla(c); await m.dormir(70); } await m.dormir(150); }
    const antes = ass(await m.olhar(), l); if (!m.q.ensinar) await m.tecla("enter");
    // As casas viram uma por uma: espera a última trocar de cor e parar.
    const ok = await m.ate((w) => (ass(w, l).every((a, i) => diferenca(antes[i], a, true) > 5) ? true : null), m.q.ensinar ? 600_000 : 4000, 250);
    if (!ok && !m.q.ensinar) {
      if (++recusas > 12) return erro("O jogo recusou palavras demais.");
      for (let i = 0; i < 5; i++) await m.tecla("backspace"); lista = lista.filter((x) => x !== p); continue;
    }
    await m.dormir(600); v = await m.olhar(); feitos.push({ palavra: p, cores: cores(v, l) });
    if (!feitos[l].cores.every((c) => c === "certa")) await m.explicar(explicarTermo(p, feitos[l].cores, cabemNoTermo(lista, feitos).length));
  }
  return feitos.at(-1)!.cores.every((c) => c === "certa") ? feito(`Acertei na última: ${feitos.at(-1)!.palavra.toUpperCase()}.`) : feito("Não acertei desta vez.");
}

// ---------- pôquer ----------
const ORDEM: Record<AcaoNoPoker, AcaoNoPoker[]> = { aumentar: ["aumentar", "pagar", "passar"], pagar: ["pagar", "passar"], passar: ["passar", "desistir"], desistir: ["desistir", "passar"] };
const NA_FOTO: Record<AcaoNoPoker, string> = {
  desistir: 'o botão de desistir da mão no pôquer ("Desistir", "Fold")', passar: 'o botão de passar a vez no pôquer ("Passar", "Check", "Mesa")',
  pagar: 'o botão de pagar a aposta no pôquer ("Pagar", "Call", "Igualar")', aumentar: 'o botão de aumentar a aposta no pôquer ("Aumentar", "Raise", "Apostar", "Bet")',
};
async function jogarPoker(m: Mesa): Promise<Fim> {
  const n = { type: "number" }, cs = { type: "array", items: { type: "string" } }; let maos = 0, ultima = "", quietos = 0, feita = "", repetiu = 0, lida = "", comecos = 0, fora = 0, suspeita = 0;
  while (quietos < 60) {
    const j = await m.janela(), tem = j.elementos.some((e) => ehBotaoDoPoker(e.nome));
    const porque0 = naoPodeJogar("poker", j, ""); if (porque0) return { fim: "parado", texto: porque0 };
    const v = await m.olhar(), agora = v.f.mini ?? "";
    // A mesa está parada e não apareceu botão: não gasta uma leitura à toa.
    if (!tem && quietos % 4 && agora === lida) { quietos++; await m.dormir(1000); continue; }
    lida = agora; m.d.avisar("estado", quietos ? "Esperando a sua vez" : "Lendo a mesa");
    const r = await m.d.ver(`Mesa de pôquer Texas Hold'em. Leia a foto e responda só JSON: {"naMesa":true se é uma mesa de pôquer comigo sentado (e não o menu, a lista de mesas ou outra coisa),"botoes":[o texto exato de cada botão de ação que está ativo agora, como "Fold", "Check", "Call 40", "Pagar 40", "Raise"],"comecar":"texto do botão que falta clicar para eu entrar na mesa ou começar a mão (Jogar, Continuar, Sentar, Deal), ou vazio se a mão já está andando","minhaVez":true se os botões de ação (desistir, passar, pagar, aumentar) estão ativos para mim,"minhas":[minhas 2 cartas],"mesa":[cartas abertas no meio],"pote":número,"pagar":quanto custa pagar agora (0 se posso passar),"rivais":quantos adversários ainda estão na mão,"dinheiroReal":true se a mesa vale dinheiro de verdade}. Cartas em inglês, valor e naipe: "As" é ás de espadas, "Td" é dez de ouros, "9h" é nove de copas, "Kc" é rei de paus.`,
      { type: "object", properties: { naMesa: { type: "boolean" }, botoes: cs, comecar: { type: "string" }, minhaVez: { type: "boolean" }, minhas: cs, mesa: cs, pote: n, pagar: n, rivais: n, dinheiroReal: { type: "boolean" } }, required: ["naMesa", "botoes", "comecar", "minhaVez", "minhas", "mesa", "pote", "pagar", "rivais", "dinheiroReal"] }, v.f.jpg, m.d.sinal);
    if (r.naMesa === false && !maos && r.minhaVez !== true) { if (quietos >= 2) throw new SemJogo(); quietos++; lida = ""; await m.dormir(1500); continue; }
    // Saiu da mesa ou o torneio acabou: três leituras seguidas sem mesa e sem cartas.
    if (r.naMesa === false && r.minhaVez !== true) { if (++fora > 2) break; quietos++; lida = ""; await m.dormir(1500); continue; }
    fora = 0;
    // Depois de mãos jogadas com fichas, uma leitura só pode ser engano: olha de novo antes de parar.
    if (r.dinheiroReal === true && maos && !suspeita++) { lida = ""; await m.dormir(700); continue; }
    if (r.dinheiroReal !== true) suspeita = 0;
    if (r.dinheiroReal === true) return { fim: "parado", texto: "Essa mesa parece valer dinheiro. Pôquer eu só jogo com fichas de mentira." };
    const lista = (x: unknown) => (Array.isArray(x) ? x.map(String) : []), mesa = { minhas: lista(r.minhas), mesa: lista(r.mesa), pote: Number(r.pote) || 0, pagar: Number(r.pagar) || 0, rivais: Number(r.rivais) || 1 }, jogada = r.minhaVez === true ? poker(mesa) : null;
    const vistos = [...lista(r.botoes), ...j.elementos.map((e) => e.nome).filter(ehBotaoDoPoker)];
    if (!jogada) {
      const comecar = typeof r.comecar === "string" ? r.comecar.trim().slice(0, 40) : "";
      if (comecar && !mesa.minhas.length && comecos < 4 && !m.q.ensinar) { comecos++; if (await m.botao([comecar], `Clicando em ${comecar}`, j, undefined, comecar, false)) { await m.dormir(2000); continue; } }
      quietos++; await m.dormir(1500); continue;
    }
    quietos = 0;
    const mao = lista(r.minhas).join(); if (mao !== ultima) { if (maos >= m.q.vezes && m.q.vezes > 1) return feito(`Joguei ${maos} mãos.`); maos++; ultima = mao; }
    await m.explicar(explicarPoker(mesa, jogada));
    const NOME: Record<string, string> = { desistir: "Desistindo", passar: "Passando", pagar: "Pagando", aumentar: "Aumentando" };
    // A melhor ação que está mesmo na mesa; nenhuma lida, procura a da conta.
    const escolha = botaoDoPoker(ORDEM[jogada.acao], vistos), a = escolha?.acao ?? jogada.acao, nome = escolha?.nome ?? "";
    // Cliquei e a mesa continua igual: o clique não pegou. Na terceira, quem mostra é ele.
    const esta = `${mao}|${mesa.mesa.join()}|${mesa.pote}|${a}`; repetiu = esta === feita ? repetiu + 1 : 0; feita = esta;
    let foi: boolean;
    if (repetiu >= 2 && !m.q.ensinar) {
      const onde = await m.mostreOnde(NA_FOTO[a], a); repetiu = 0; foi = !!onde;
      if (onde && onde !== true) await m.d.maos.pedir("clicar", { x: onde.x, y: onde.y, ms: m.d.ms, botao: "esquerdo", vezes: 1 });
    } else foi = await m.botao(nome ? [nome] : NOMES_DO_POKER[a], `${m.q.ensinar ? a[0].toUpperCase() + a.slice(1) : NOME[a]}. ${jogada.porque}`, j, nome ? `${NA_FOTO[a]}, escrito "${nome}"` : NA_FOTO[a], a);
    if (!foi) return erro(`Não achei ${NA_FOTO[a]}. Deixe a mesa inteira aparecendo e diga "continua".`);
    const antes = v.f.mini; await m.ate((w) => (w.f.mini !== antes ? true : null), m.q.ensinar ? 120_000 : 5000, 500); await m.dormir(1200); m.d.desenhar(null);
  }
  return feito(maos ? `Joguei ${maos} ${maos === 1 ? "mão" : "mãos"}. A mesa parou ou acabou.` : "Não vi uma mão para jogar nesta mesa.");
}

// ---------- GeoGuessr ----------
async function jogarGeo(m: Mesa): Promise<Fim> {
  const n = { type: "number" }, s = { type: "string" }; let conta = "", comecos = 0;
  for (let k = 0; k < m.q.vezes; k++) {
    let pistas = "", r: Record<string, unknown> = {};
    for (let giro = 0; giro < 3; giro++) {
      m.d.avisar("estado", giro ? "Olhando em volta" : "Procurando pistas"); const v = await m.olhar();
      r = await m.d.ver(`Jogo de adivinhar o lugar (GeoGuessr, OpenGuessr e parecidos): descubra onde foi tirada esta foto de rua. Pedido dele: "${m.d.pedido.slice(0, 200)}". Se ele já disse o lugar, responda com esse. Ignore propaganda e menus. Repare em idioma e letras das placas, lado em que dirigem, placas de carro, postes, linhas da rua, sol, solo e plantas.${pistas ? ` Já vi antes, olhando para outros lados: ${pistas}.` : ""} Responda só JSON: {"rua":true se aparece uma imagem de rua ou paisagem, mesmo com um mapa pequeno por cima,"clicar":"se há um aviso, uma explicação ou uma tela de início na frente do jogo, o texto do botão que falta clicar para a rodada começar (Continuar, Jogar, Play, Start, Pular); senão vazio","pais":"em português","regiao":"cidade ou região mais provável","lat":,"lon":,"certeza":0 a 100,"pistas":"o que entregou o lugar, em uma frase curta"}`,
        { type: "object", properties: { rua: { type: "boolean" }, clicar: s, pais: s, regiao: s, lat: n, lon: n, certeza: n, pistas: s }, required: ["rua", "clicar", "pais", "regiao", "lat", "lon", "certeza", "pistas"] }, v.f.jpg, m.d.sinal);
      // Entrou na partida, mas falta o "Continuar": clica e olha de novo.
      const falta = typeof r.clicar === "string" ? r.clicar.trim().slice(0, 40) : "";
      if (falta && comecos < 4 && !/palpite|guess|adivinh/i.test(falta) && !m.q.ensinar) { comecos++; if (await m.botao([falta], `Clicando em ${falta}`, undefined, undefined, falta, false)) { await m.dormir(2500); giro = -1; continue; } }
      if (r.rua === false) { if (k) return feito(conta); throw new SemJogo(); }
      await m.explicar(`Parece ${r.pais}. ${r.pistas}`); if (Number(r.certeza) >= 70 || giro === 2 || m.q.ensinar) break;
      pistas += `${pistas ? "; " : ""}${r.pistas} (pensei em ${r.pais})`;
      const y = Math.round(v.f.h * 0.45); await m.d.maos.pedir("arrastar", { x: Math.round(v.f.w * 0.75), y, x2: Math.round(v.f.w * 0.2), y2: y, ms: 500 }); await m.dormir(900);
    }
    const lugar = `${r.regiao}, ${r.pais}`; conta = `Chutei ${lugar}. ${r.pistas}`;
    if (m.q.ensinar) return feito(`Parece ${lugar} (${Math.round(Number(r.certeza))}% de certeza). ${r.pistas} Se quiser que eu marque, diga "marca no mapa".`);
    // O mapa pequeno cresce quando o cursor passa em cima.
    const v = await m.olhar(), mapa = await m.d.localizar("o mapa pequeno no canto de baixo, onde se marca o palpite", v.f.jpg, m.d.sinal);
    const la = mapa ? { x: Math.round((mapa.x / 1000) * v.f.w), y: Math.round((mapa.y / 1000) * v.f.h) } : await m.mostreOnde("o mapa pequeno onde se marca o palpite", "mapa"); if (!la) return erro(`Acho que é ${lugar}, mas não achei o mapa para marcar.`);
    if (la !== true) await m.d.maos.pedir("mover", { ...la, ms: m.d.ms }); await m.dormir(900);
    // Olha só o mapa, ampliado: no tamanho da tela inteira o ponto sai longe.
    const w = await m.olhar(), a = await m.d.ver('Onde está o mapa do mundo no canto desta tela? Responda só JSON com os cantos dele, de 0 a 1000 da largura e da altura da foto: {"x1":,"y1":,"x2":,"y2":}',
      { type: "object", properties: { x1: n, y1: n, x2: n, y2: n }, required: ["x1", "y1", "x2", "y2"] }, w.f.jpg, m.d.sinal, true);
    const q = { x: (Number(a.x1) / 1000) * w.im.w, y: (Number(a.y1) / 1000) * w.im.h, w: ((Number(a.x2) - Number(a.x1)) / 1000) * w.im.w, h: ((Number(a.y2) - Number(a.y1)) / 1000) * w.im.h };
    const inteiro = !(q.w > 60 && q.h > 40 && q.x >= 0 && q.y >= 0), z = inteiro ? { x: 0, y: 0, w: w.im.w, h: w.im.h } : q;
    const o = await m.d.localizar(`no mapa, o lugar onde fica ${r.regiao ? `${r.regiao}, ` : ""}${r.pais}. Se a cidade não aparece escrita, o meio de ${r.pais}`, inteiro ? w.f.jpg : m.d.pedaco(w.im, z), m.d.sinal);
    const p = o && { x: ((z.x + (o.x / 1000) * z.w) / w.im.w) * 1000, y: ((z.y + (o.y / 1000) * z.h) / w.im.h) * 1000 }; if (!p) return erro(`Acho que é ${lugar}, mas não achei o ponto no mapa.`);
    await m.d.maos.pedir("clicar", { x: Math.round((p.x / 1000) * w.f.w), y: Math.round((p.y / 1000) * w.f.h), ms: m.d.ms, botao: "esquerdo", vezes: 1 }); await m.dormir(500);
    if (!await m.botao(["Palpite", "Guess", "Adivinhar", "Fazer palpite"], `Marcando ${lugar}`)) return erro(`Marquei ${lugar}, mas não achei o botão do palpite.`);
    if (k + 1 < m.q.vezes) { await m.dormir(2500); await m.botao(["Próxima rodada", "Next", "Next round", "Próximo", "Continuar"], "Próxima rodada", undefined, undefined, undefined, false); await m.dormir(2500); }
  }
  return feito(conta);
}

/** O motor forte só existe durante a partida, e não entra na partida fácil. */
async function jogarXadrez(m: Mesa): Promise<Fim> { const forte = m.q.facil ? null : m.d.motor?.() ?? null; try { return await xadrez(m, forte); } finally { forte?.fechar(); } }

const JOGADORES: Record<NomeDoJogo, (m: Mesa) => Promise<Fim>> = { xadrez: jogarXadrez, damas: jogarDamas, velha: jogarVelha, "2048": jogar2048NaTela, sudoku: jogarSudoku, minado: jogarMinado, termo: jogarTermo, poker: jogarPoker, geoguessr: jogarGeo };

/** Joga o que está na tela. null = o jogo não está aberto (quem chamou abre e tenta de novo). */
export async function jogar(q: PedidoDeJogo, d: OpcoesDoJogo): Promise<Fim | null> {
  const m = new Mesa(d, q);
  try {
    await d.maos.pedir("ativar", { ignorar: d.pid });
    const j = await m.janela(); if (j.bloqueada) return { fim: "parado", texto: "Esse programa está na sua lista de bloqueados, então não olhei nem mexi." };
    const { url } = await d.maos.pedir<{ url: string }>("endereco").catch(() => ({ url: "" })), nao = naoPodeJogar(q.jogo, j, url ?? ""); if (nao) return { fim: "parado", texto: nao };
    if (q.jogo === "poker" && podeValerDinheiro(j, url ?? "", d.pedido) && await d.confirmar("Esta mesa é de fichas de brincadeira?") !== true) return { fim: "parado", texto: "Então não jogo nesta. Abra uma mesa de fichas de brincadeira e me chame." };
    // Ensinando, o cursor continua sendo dele.
    if (!q.ensinar) await d.maos.pedir("comecar", { cor: d.cor, bloqueados: d.bloqueados ?? [] });
    return await JOGADORES[q.jogo](m);
  } catch (e) {
    if (e instanceof SemJogo) return null;
    const p = (e as { parado?: string }).parado;
    if (p === "mouse") return { fim: "parado", texto: 'Você mexeu no mouse, então parei. Diga "continua" que eu sigo de onde parei.' };
    if (p || d.sinal.aborted) return { fim: "parado", texto: "Parei." };
    return erro((e as Error).message);
  } finally { d.desenhar(null); await d.maos.pedir("terminar").catch(() => {}); }
}
