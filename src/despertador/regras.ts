import * as crypto from "node:crypto";

/**
 * O despertador do ELYSIUM (29/11) — as regras, puras para teste. Ver `despertador.ts`.
 *
 * O dono: "um botão 'abrir ELYSIUM no PC' que funcione mesmo com o ELYSIUM 100% fechado". Para isso
 * um processo pequeno fica sempre ligado: o próprio `ELYSIUM.exe --despertador`, sem janela, que só
 * espera o sinal do celular (pela ponte ou pela rede de casa) e abre o app — e reabre se ele cair.
 */

/** A porta do despertador na rede de casa (o servidor do app é a 4200). */
export const PORTA_DESPERTADOR = 4199;

/** O que o app deixa escrito para o despertador (`despertador.json` na pasta de dados). */
export interface MarcaDoApp {
  /** O dono saiu pelo "Sair": não reabre sozinho (o botão do celular ainda abre). */
  saiu?: boolean;
  /** Até quando não reabrir sozinho (instalando atualização). */
  pausaAte?: number;
}

/**
 * Reabre sozinho? Só se o app esteve de pé nesta sessão, caiu (duas checagens seguidas sem ele),
 * não foi o dono que saiu, não está atualizando, e no máximo 3 vezes em 10 minutos (um app que
 * quebra ao abrir não vira um laço).
 */
export function deveReabrir(e: { jaEsteveVivo: boolean; falhasSeguidas: number; marca: MarcaDoApp; reaberturas: number[]; agora: number }): boolean {
  if (!e.jaEsteveVivo || e.falhasSeguidas < 2) return false;
  if (e.marca.saiu) return false;
  if ((e.marca.pausaAte ?? 0) > e.agora) return false;
  return e.reaberturas.filter((t) => e.agora - t < 10 * 60_000).length < 3;
}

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
