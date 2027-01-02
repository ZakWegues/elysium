import type { Elemento, Janela, Maos } from "../src/services/lume/tipos";

export const el = (tipo: string, nome: string, t: number, mais: Partial<Elemento> = {}): Elemento => ({ id: t, tipo, nome, x: 500, y: t + 40, l: 0, t, w: 1000, h: 80, ...mais });
/** Um celular de mentira com o WhatsApp e o Spotify de verdade nos gestos: abre, toca, escreve, volta. */
export class Celular implements Maos {
  app = "Início"; tela = "lista"; texto = ""; tocando = ""; busca = ""; foco = false; ordens: string[] = []; enviou = false;
  constructor(private contatos: string[], private trancado = false) {}
  private janela(): Janela {
    const base = { titulo: this.app, processo: this.app, tela: { w: 1000, h: 2400 } };
    if (this.app === "WhatsApp" && this.trancado) return { ...base, elementos: [], bloqueada: true };
    if (this.app === "WhatsApp" && this.tela === "lista") return { ...base, elementos: [el("Button", "Pesquise ou pergunte à Meta AI", 200), el("ListItem", "Foto do perfil | Trabalho | ontem | oi", 400), el("Button", "Nova conversa", 2100)] };
    if (this.app === "WhatsApp" && this.tela === "busca") return { ...base, elementos: [el("Edit", "Pesquisar...", 100, { foco: this.foco }), ...this.contatos.filter((c) => c.toLowerCase().includes(this.texto.toLowerCase())).map((c, i) => el("ListItem", `${c} | ontem | tudo bem?`, 400 + i * 120))] };
    if (this.app === "WhatsApp") return { ...base, elementos: [el("Button", `${this.tela} | online`, 100), el("Button", "Chamada de voz", 110), el("Edit", "Mensagem", 2200)] };
    if (this.app === "Spotify") return { ...base, elementos: [...(this.busca ? [el("ListItem", `${this.busca} | Música`, 500)] : []), el("Button", this.tocando ? "Pausar" : "Tocar", 1800)] };
    return { ...base, elementos: [] };
  }
  async pedir<T>(cmd: string, d: Record<string, unknown> = {}): Promise<T> { return this.agora(cmd, d) as T; }
  agora(cmd: string, d: Record<string, unknown> = {}): unknown {
    this.ordens.push(cmd);
    if (cmd === "janela") return this.janela();
    if (cmd === "abrir") { const u = String(d.url ?? ""); this.busca = decodeURIComponent(/\/search\/(.+)$/.exec(u)?.[1] ?? ""); this.app = u.includes("spotify") || d.nome === "Spotify" ? "Spotify" : String(d.nome); return { aberto: this.app }; }
    if (cmd === "escrever") { if (!this.foco) throw new Error("sem foco"); this.texto = String(d.texto); }
    if (cmd === "tecla" && d.combo === "esc") this.tela = "lista";
    if (cmd === "clicar") {
      const e = this.janela().elementos.find((x) => x.y === d.y); if (!e) throw new Error("toquei no vazio");
      if (/^Pesquis/.test(e.nome)) { this.tela = "busca"; this.foco = true; } else if (this.tela === "busca") this.tela = e.nome.split(" | ")[0]; else if (e.nome === "Tocar") this.tocando = "x"; else if (this.app === "Spotify") this.tocando = this.busca; else if (/Chamada|Mensagem/.test(e.nome)) this.enviou = true;
    }
    return {};
  }
}
