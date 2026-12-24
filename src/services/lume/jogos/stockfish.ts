import { spawn, type ChildProcess } from "node:child_process";
import { chaveDaPosicao, fazer, lances, MATE, paraFen, textoDoLance, type Escolha, type Lance, type Posicao } from "./xadrez";

/**
 * O Stockfish, programa grátis à parte (GPL), quando o dono o colocou em `motores/`. Vive só enquanto
 * a partida dura. Faltou, travou ou caiu: devolve null e quem chamou usa o motor próprio.
 */
export class Stockfish {
  private p: ChildProcess | null; private resto = ""; private ouvir: ((l: string) => void) | null = null;
  private base = ""; private feitos: string[] = []; private ultima: Posicao | null = null; private aoCair: (() => void) | null = null;
  constructor(exe: string, args: string[] = []) {
    this.p = spawn(exe, args, { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
    this.p.on("error", () => this.fechar()); this.p.on("exit", () => this.fechar()); this.p.stdin!.on("error", () => {});
    this.p.stdout!.setEncoding("utf8").on("data", (t: string) => { const l = (this.resto + t).split(/\r?\n/); this.resto = l.pop()!; for (const x of l) this.ouvir?.(x); });
    this.dizer("uci"); this.dizer("setoption name Hash value 32");
  }
  private dizer(t: string) { this.p?.stdin?.write(t + "\n"); }

  /** Os lances desde a última vez, para o motor saber o que já se repetiu na partida. */
  private seguir(p: Posicao): void {
    const k = chaveDaPosicao(p), u = this.ultima; let caminho: Lance[] | null = null;
    if (u) busca: for (const a of lances(u)) {
      const d = fazer(u, a); if (chaveDaPosicao(d) === k) { caminho = [a]; break; }
      for (const b of lances(d)) if (chaveDaPosicao(fazer(d, b)) === k) { caminho = [a, b]; break busca; }
    }
    if (caminho) this.feitos.push(...caminho.map(textoDoLance)); else { this.base = paraFen(p); this.feitos = []; }
    this.ultima = p;
  }

  async lance(p: Posicao, ms: number): Promise<Escolha | null> {
    if (!this.p) return null;
    this.seguir(p);
    const texto = await new Promise<string | null>((ok) => {
      let nota = 0, fundo = 0, linha = "";
      // A primeira resposta espera o programa abrir.
      const limite = setTimeout(() => { this.fechar(); }, ms + 8000), fim = (t: string | null) => { clearTimeout(limite); this.ouvir = null; this.aoCair = null; ok(t === null ? null : `${t} ${nota} ${fundo} ${linha}`); };
      this.aoCair = () => fim(null);
      this.ouvir = (l) => {
        const n = /^info .*?\bdepth (\d+).* score (cp|mate) (-?\d+)(?:.* pv (.+))?/.exec(l);
        if (n) { fundo = Number(n[1]); const v = Number(n[3]); linha = n[4] ?? "";
          // Mate em lances vira meios-lances, como no motor próprio.
          nota = n[2] === "cp" ? v : v > 0 ? MATE - 2 * v + 1 : -MATE - 2 * v; return; }
        const b = /^bestmove (\S+)/.exec(l); if (b) fim(b[1]);
      };
      this.dizer(`position fen ${this.base}${this.feitos.length ? ` moves ${this.feitos.join(" ")}` : ""}`); this.dizer(`go movetime ${ms}`);
    });
    if (!texto) return null;
    const [nome, nota, fundo, ...linha] = texto.split(" "), lance = lances(p).find((l) => textoDoLance(l) === nome), seguida: Lance[] = [];
    let q = p; for (const t of linha.slice(0, 3)) { const l = lances(q).find((x) => textoDoLance(x) === t); if (!l) break; seguida.push(l); q = fazer(q, l); }
    // Na tela a promoção é sempre dama; se ele quis outra peça, o motor próprio escolhe.
    return !lance || (lance.promo && !nome.endsWith("q")) ? null : { lance, nota: Number(nota), fundo: Number(fundo), ...(linha[0] === nome ? { seguida } : {}) };
  }
  fechar(): void { const p = this.p; this.p = null; p?.kill(); this.aoCair?.(); }
}
