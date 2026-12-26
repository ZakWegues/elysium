import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import * as path from "node:path";
import type { Maos } from "./tipos";

/** O programa das mãos (lume/maos.cs). Fora do asar: o Windows só roda exe que está no disco. */
export const EXE = path.join(__dirname, "../../lume/maos.exe").replace(/app\.asar(?=[\\/])/, "app.asar.unpacked");

/** Conversa com o maos.exe por linhas JSON. Ele só existe durante a tarefa: parado, nada fica rodando. */
export class MaosDoWindows implements Maos {
  private n = 0;
  private espera = new Map<number, { sim: (v: never) => void; nao: (e: Error) => void }>();
  private proc: ChildProcessWithoutNullStreams | null = null;
  constructor(private readonly simular = false, private readonly exe = EXE) {}

  ligar(): void {
    if (this.proc) return;
    const p = this.proc = spawn(this.exe, this.simular ? ["--simular"] : [], { windowsHide: true });
    let resto = "";
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (d: string) => {
      const linhas = (resto + d).split("\n"); resto = linhas.pop() ?? "";
      for (const l of linhas) {
        let r: { n: number; parado?: string; erro?: string }; try { r = JSON.parse(l); } catch { continue; }
        const e = this.espera.get(r.n); if (!e) continue;
        this.espera.delete(r.n);
        if (r.parado) e.nao(Object.assign(new Error("parado"), { parado: r.parado }));
        else if (r.erro) e.nao(new Error(r.erro));
        else e.sim(r as never);
      }
    });
    p.stderr.resume();
    p.stdin.on("error", () => {});
    p.on("exit", () => {
      this.cair(p, new Error("O controle do mouse fechou sozinho."));
      // Se ele caiu no meio, ninguém devolveu o cursor: devolve aqui.
      if (!this.simular) spawnSync(this.exe, ["--restaurar"], { windowsHide: true, timeout: 5000 });
    });
    p.on("error", (e) => this.cair(p, e));
  }
  private cair(p: ChildProcessWithoutNullStreams, e: Error): void {
    if (this.proc !== p) return;
    this.proc = null;
    for (const x of this.espera.values()) x.nao(e);
    this.espera.clear();
  }
  pedir<T = Record<string, unknown>>(cmd: string, dados: Record<string, unknown> = {}): Promise<T> {
    this.ligar();
    const n = ++this.n;
    return new Promise<T>((sim, nao) => { this.espera.set(n, { sim, nao }); this.proc!.stdin.write(JSON.stringify({ n, cmd, ...dados }) + "\n"); });
  }
  /** Travou: encerra já. A saída responde a quem esperava e devolve o cursor do Windows. */
  matar(): void { this.proc?.kill(); }
  /** Pede para sair; se ele travou, encerra (e a saída devolve o cursor do Windows). */
  fechar(): void {
    const p = this.proc; if (!p) return;
    p.stdin.end();
    const t = setTimeout(() => p.kill(), 3000); p.once("exit", () => clearTimeout(t));
  }
}
