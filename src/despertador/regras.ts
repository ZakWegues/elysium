import * as crypto from "node:crypto";

/**
 * O despertador do ELYSIUM (29/11) — as regras, puras para teste. Ver `despertador.ts`.
 *
 * O dono: "um botão 'abrir ELYSIUM no PC' que funcione mesmo com o ELYSIUM 100% fechado". Para isso
 * um processo pequeno fica sempre ligado: o próprio `ELYSIUM.exe --despertador`, sem janela, que só
 * espera o sinal do celular (pela ponte ou pela rede de casa) e abre o app.
 *
 * 08/12: não reabre mais sozinho quando o app "cai". Fechar pelo Gerenciador de Tarefas para jogar
 * parecia queda, e o ELYSIUM (com o Ollama atrás) voltava no meio da partida, tirando o foco do jogo.
 */

/** A porta do despertador na rede de casa (o servidor do app é a 4200). */
export const PORTA_DESPERTADOR = 4199;

/** O endereço do despertador na ponte: `wss://…/desp/<sala>`. */
export function urlDoDespertador(url: string, sala: string): string | null {
  if (!/^https:\/\//.test(url) || !/^[0-9a-f]{32}$/.test(sala)) return null;
  return `${url.replace(/^https:/, "wss:").replace(/\/+$/, "")}/desp/${sala}`;
}

/** Os tokens que valem para assinar o "acordar" na rede de casa — os mesmos do servidor. */
export function tokensQueValem(mestre: string, guardado: { lista?: { id: string }[]; pendente?: string; mestreAte?: number }, agora: number): string[] {
  if (!mestre) return [];
  const ids = [...(guardado.lista ?? []).map((a) => a.id), guardado.pendente ?? ""].filter(Boolean);
  const tokens = ids.map((id) => crypto.createHmac("sha256", mestre).update(`aparelho:${id}`).digest("hex"));
  const ate = guardado.mestreAte ?? 0;
  if (!ate || agora < ate) tokens.push(mestre);
  return tokens;
}
