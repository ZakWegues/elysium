/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { createContext, runInContext } from "node:vm";
import type { Pagina } from "../../src/services/lume/provasCiclo";

/**
 * O pouco de navegador que as telas de mundo.html usam, para rodar as provas sem Electron: cada controle
 * ocupa uma linha de 44 px, na ordem em que aparece. O lugar exato e o desenho ficam para a janela de verdade.
 */
const LINHA = 44, W = 1280, H = 720;
const casa = (e: No, seletor: string): boolean => seletor.split(",").some((s) => {
  const m = /^(\w*)(?:#([\w-]+))?(?:\[([\w-]+)(?:="?([^"\]]*)"?)?\])?$/.exec(s.trim())!;
  return (!m[1] || e.tagName === m[1].toUpperCase()) && (!m[2] || e.id === m[2]) && (!m[3] || (e.getAttribute(m[3]) !== null && (m[4] === undefined || e.getAttribute(m[3]) === m[4])));
});

class Texto { nodeType = 3; parentNode: No | null = null; constructor(public data: string) {} get textContent() { return this.data; } }
class No {
  nodeType = 1; childNodes: (No | Texto)[] = []; parentNode: No | null = null; atributos: Record<string, string> = {};
  id = ""; type = ""; checked = false; disabled = false; scrollTop = 0; readOnly = false; selectionStart = 0; selectionEnd = 0; contentEditable = "";
  style: any = ""; caixa = { x: 0, y: 0, w: 0, h: 0 }; #valor = "";
  onclick: any = null; onkeydown: any = null; onkeyup: any = null; oninput: any = null; onchange: any = null; onfocus: any = null; onscroll: any = null;
  constructor(public tagName: string, public doc: Documento) { if (tagName === "INPUT") this.type = "text"; }
  get value() { return this.tagName === "SELECT" ? this.#valor || (this.childNodes[0]?.textContent ?? "") : this.#valor; }
  set value(v: string) { this.#valor = String(v); this.selectionStart = this.selectionEnd = this.#valor.length; }
  get filhos(): No[] { return this.childNodes.filter((n): n is No => n.nodeType === 1); }
  get children() { return this.filhos; }
  get firstChild() { return this.childNodes[0]; }
  get textContent(): string { return this.childNodes.map((n) => n.textContent).join(""); }
  set textContent(t: string) { this.replaceChildren(...(t === "" ? [] : [String(t)])); }
  get classList() {
    const l = () => (this.getAttribute("class") ?? "").split(" ").filter(Boolean);
    return { contains: (c: string) => l().includes(c), add: (c: string) => { this.atributos.class = [...new Set([...l(), c])].join(" "); }, toggle: (c: string, liga: boolean) => { this.atributos.class = [...l().filter((x) => x !== c), ...(liga ? [c] : [])].join(" "); } };
  }
  setAttribute(k: string, v: unknown) { this.atributos[k] = String(v); }
  getAttribute(k: string): string | null { return this.atributos[k] ?? null; }
  #por(l: unknown[]) { return l.map((x) => { const n = x instanceof No || x instanceof Texto ? x : new Texto(String(x)); if (n instanceof No) n.remove(); n.parentNode = this; return n; }); }
  append(...l: unknown[]) { this.childNodes.push(...this.#por(l)); }
  prepend(...l: unknown[]) { this.childNodes.unshift(...this.#por(l)); }
  replaceChildren(...l: unknown[]) { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; this.append(...l); }
  remove() { if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((n) => n !== this); this.parentNode = null; }
  todos(): No[] { return this.filhos.flatMap((f) => [f, ...f.todos()]); }
  querySelectorAll(s: string) { return this.todos().filter((e) => casa(e, s)); }
  querySelector(s: string) { return this.querySelectorAll(s)[0] ?? null; }
  closest(s: string): No | null { return casa(this, s) ? this : this.parentNode?.closest(s) ?? null; }
  dentro(e: No | null): boolean { return !!e && (e === this || this.dentro(e.parentNode)); }
  get viva() { return this.doc.body.dentro(this); }
  focus() { this.doc.foco = this; this.onfocus?.({ target: this }); }
  blur() { if (this.doc.foco === this) this.doc.foco = null; }
  select() { this.selectionStart = 0; this.selectionEnd = this.value.length; }
  click() { this.doc.tocar(this, { clientX: 0, clientY: 0 }); }
  getContext() { return new Proxy({}, { get: (_t, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true }); }
  get scrollHeight() { this.doc.arrumar(); return this.caixa.h; }
  get clientHeight() { this.doc.arrumar(); return H - Math.max(100, this.caixa.y); }
  scrollBy(_x: number, y: number) { this.scrollTop = Math.max(0, Math.min(Math.max(0, this.scrollHeight - this.clientHeight), this.scrollTop + y)); this.onscroll?.(); }
  getBoundingClientRect() { this.doc.arrumar(); const { x, y, w, h } = this.caixa; return { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h }; }
}
class Documento {
  body = new No("BODY", this); foco: No | null = null; janela: Record<string, ((e: any) => void)[]> = {};
  get activeElement() { return this.foco?.viva ? this.foco : this.body; }
  createElement(t: string) { return new No(t.toUpperCase(), this); }
  getElementById(id: string) { return this.body.querySelector(`#${id}`); }
  querySelector(s: string) { return this.body.querySelector(s); }
  querySelectorAll(s: string) { return this.body.querySelectorAll(s); }
  execCommand() { this.activeElement.select(); }
  /** Um embaixo do outro; a caixa de quem tem filhos abraça todos. O que tem lugar fixo no estilo, fica nele. */
  arrumar() {
    const por = (e: No, y: number, rolado: number): number => {
      const estilo = String(e.style || e.getAttribute("style") || ""), fixo = /position:absolute;.*?top:(\d+)px;.*?left:(\d+)px/.exec(estilo);
      if (e.tagName === "CANVAS") { e.caixa = { x: 0, y: 0, w: W, h: H }; return y; }
      if (estilo.includes("opacity:0") || (e.tagName === "MAIN" && !e.childNodes.length)) { e.caixa = { x: 0, y, w: 0, h: 0 }; return y; }
      if (fixo) { e.caixa = { x: Number(fixo[2]), y: Number(fixo[1]), w: 300, h: 70 }; return y; }
      const de = y, rola = e.tagName === "MAIN" ? e.scrollTop : 0;
      if (!e.filhos.length || e.tagName === "BUTTON" || e.tagName === "SELECT") y += LINHA; else { if (e.childNodes.some((n) => n.nodeType === 3) || e.getAttribute("role")) y += LINHA; 
        // Os dias do mês, sete por linha.
        let k = 0; for (const f of e.filhos) { const dia = String(f.style).includes("width:76px"), fim = por(f, y, rolado + rola); if (dia) f.caixa = { ...f.caixa, x: 20 + (k++ % 7) * 80, w: 76 }; if (!dia || k % 7 === 0) y = fim; } if (k % 7) y += LINHA; }
      e.caixa = { x: 20, y: de - rolado, w: 600, h: y - de };
      return y;
    };
    let y = 0; for (const f of this.body.filhos) if (f.id !== "capa") y = por(f, y, 0);
    for (const f of this.body.filhos) if (f.id === "capa") { por(f, 60, 0); f.caixa = { x: 0, y: 0, w: W, h: H }; }
  }
  elementFromPoint(x: number, y: number): No {
    this.arrumar();
    const capa = this.getElementById("capa"), l = (capa ? [capa, ...capa.todos()] : this.body.todos()).filter(({ caixa: c }) => c.w && x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    return l.at(-1) ?? this.body;
  }
  tocar(e: No, onde: { clientX: number; clientY: number }) {
    const ev = { target: e, ...onde, offsetX: onde.clientX, offsetY: onde.clientY };
    if (e.closest("button")?.disabled) return;
    if (e.type === "checkbox") { e.checked = !e.checked; e.onchange?.(ev); }
    for (let n: No | null = e; n; n = n.parentNode) n.onclick?.(ev);
  }
}

export function abrirPagina(cena: string): Pagina {
  const doc = new Documento(), html = readFileSync(path.join(__dirname, "../../src/lume/mundo.html"), "utf8"), codigo = /<script>([\s\S]*)<\/script>/.exec(html)![1];
  const janela: any = { document: doc, location: { hash: `#${cena}` }, addEventListener: (n: string, f: any) => (doc.janela[n] ??= []).push(f), getSelection: () => "",
    setTimeout: (f: any, ms: number) => setTimeout(f, ms), clearTimeout: (t: any) => clearTimeout(t), setInterval: (f: any, ms: number) => setInterval(f, ms), clearInterval: (t: any) => clearInterval(t) };
  janela.window = janela; createContext(janela); runInContext(codigo, janela);
  let apertou: No | null = null;
  const digitar = (t: string) => {
    const e = doc.activeElement; if (e.readOnly) return;
    if (e.contentEditable) e.append(t);
    else if (["INPUT", "TEXTAREA"].includes(e.tagName)) { const v = e.value, i = e.selectionStart; e.value = v.slice(0, i) + t + v.slice(e.selectionEnd); e.selectionStart = e.selectionEnd = i + t.length; } else return;
    e.oninput?.({ target: e });
  };
  return {
    executeJavaScript: async (c) => { const r = runInContext(c, janela); return r && typeof r === "object" ? JSON.parse(JSON.stringify(r)) : r; },
    insertText: async (t) => digitar(t),
    sendInputEvent: (ev) => {
      if (ev.type === "mouseDown" || ev.type === "mouseUp") {
        const e = doc.elementFromPoint(ev.x, ev.y); for (const f of doc.janela[ev.type.toLowerCase()] ?? []) f({ target: e });
        if (ev.type === "mouseDown") { apertou = e; const foca = e.closest("input,textarea,select,button"); if (foca && !foca.disabled) { if (doc.foco !== foca) foca.focus(); foca.selectionStart = foca.selectionEnd = foca.value.length; } else doc.foco = null; }
        else if (e === apertou && e.viva) doc.tocar(e, { clientX: ev.x, clientY: ev.y });
      } else if (ev.type === "char") { if (ev.keyCode === "\r" && doc.activeElement.tagName === "TEXTAREA") digitar("\n"); }
      else if (ev.type === "keyDown" || ev.type === "keyUp") {
        const e = doc.activeElement, f = { key: ev.keyCode, target: e };
        if (ev.type === "keyUp") e.onkeyup?.(f); else e.onkeydown?.(f);
      }
    },
  };
}
