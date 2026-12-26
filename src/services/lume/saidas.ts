/**
 * Quem espera uma tarefa do Lume. Parar pede para ela sair; se o que a prende não larga (o controle do
 * mouse travado, uma resposta que não vem), `soltar` responde a quem espera e a cápsula volta para ele.
 */
export class Saidas<T> {
  private portas = new Set<(r: T) => void>();
  async com(f: () => Promise<T>): Promise<T> {
    let porta!: (r: T) => void;
    const saida = new Promise<T>((ok) => { porta = ok; });
    this.portas.add(porta);
    try { return await Promise.race([f(), saida]); } finally { this.portas.delete(porta); }
  }
  soltar(r: T): void { for (const p of [...this.portas]) p(r); }
}
