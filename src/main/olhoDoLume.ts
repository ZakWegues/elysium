import { esconderDados } from "../services/lume/ficha";
import { fichaParaUsar, limparFicha } from "../services/lume/cofre";
import { ehJogoAberto, type JanelaCheia } from "../services/lume/jogoAberto";
import { MaosDoWindows } from "../services/lume/maos";
import type { Foto, Janela } from "../services/lume/tipos";
import { getConfig, lerCofre } from "./config";
import { estadoDoLume, SEMPRE_BLOQUEADOS } from "./lume";

/**
 * O olho do Lume ao vivo (01/01): com a conversa aberta e o olho ligado por ele, a tela vai para quem
 * conversa. O Gemini aceita uma imagem por segundo, então só vai quadro quando algo mudou. O que é
 * bloqueado, as senhas e os dados da ficha saem cobertos, como nas fotos da tarefa.
 */
export interface Olhada { jpg?: string; bloqueada?: boolean }
const CADA = 1000, REPETE = 15_000, ESPERA = 8000;
/** O que cada um viu por último: a cápsula daqui e o celular olham cada um no seu passo. */
const vistos = new Map<string, { mini: Buffer; em: number }>();
let maos: MaosDoWindows | null = null, relogio: NodeJS.Timeout | null = null;
const dormir = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Mudou de verdade? O cursor de texto piscando é um pontinho só na miniatura. Pura. */
export function telaMudou(antes: Uint8Array, agora: Uint8Array): boolean {
  if (antes.length !== agora.length) return true;
  let n = 0; for (let i = 0; i < agora.length; i++) if (Math.abs(antes[i] - agora[i]) > 10) n++;
  return n >= 3;
}

/** A próxima imagem para `quem`: espera mudar, no máximo uma por segundo. null: nada novo em 8 s, pergunte de novo. */
export async function olhar(quem: string): Promise<Olhada | null> {
  if (process.platform !== "win32") return null;
  const v = vistos.get(quem) ?? { mini: Buffer.alloc(0), em: 0 }, ate = Date.now() + ESPERA;
  vistos.set(quem, v);
  const m = maos ??= new MaosDoWindows();
  if (relogio) clearTimeout(relogio);
  relogio = setTimeout(() => { maos?.fechar(); maos = null; }, 30_000); relogio.unref?.();
  m.ligar();
  for (;;) {
    // No meio de uma tarefa as mãos também fotografam: o olho vai mais devagar para não atrasar.
    await dormir(Math.max(0, v.em + (estadoDoLume().trabalhando ? 2500 : CADA) - Date.now()));
    if (vistos.get(quem) !== v) return null; // fechou o olho
    const cheia = await m.pedir<JanelaCheia>("jogo", { ignorar: process.pid, bloqueados: [...SEMPRE_BLOQUEADOS, ...getConfig().lumeBloqueados] });
    const mini = Buffer.from((await m.pedir<Foto>("foto", { largura: 320 })).mini ?? "", "base64");
    if (telaMudou(v.mini, mini) || Date.now() - v.em > REPETE) {
      let cobrir: number[][] = [];
      if (!ehJogoAberto(cheia)) {
        const j = await m.pedir<Janela>("janela", { ignorar: process.pid });
        if (j.bloqueada) { v.mini = Buffer.alloc(0); v.em = Date.now(); return { bloqueada: true }; }
        cobrir = [...esconderDados(j.elementos, fichaParaUsar(limparFicha(lerCofre("meusDados")))), ...j.elementos.filter((e) => e.senha).map((e) => [e.l, e.t, e.w, e.h])];
      }
      const f = await m.pedir<Foto>("foto", { largura: 1280, mouse: 1, ...(cobrir.length ? { cobrir } : {}) });
      if (vistos.get(quem) !== v) return null;
      v.mini = mini; v.em = Date.now();
      return { jpg: f.jpg };
    }
    if (Date.now() > ate) return null;
    await dormir(350);
  }
}
/** Fechou o olho: a próxima vez começa do zero. */
export function fecharOlho(quem: string): void { vistos.delete(quem); if (!vistos.size) { maos?.fechar(); maos = null; } }
