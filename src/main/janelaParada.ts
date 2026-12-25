import type { BrowserWindow } from "electron";

/**
 * O painel fechado no X vai para a bandeja, e ficava inteiro na memória (~150 MB) até o app sair.
 * Depois de um tempo guardado ele é solto; abrir de novo monta outro (1 a 2 s), na mesma aba.
 */
let ultima: { area: { width: number; height: number } | object; cheia: boolean } = { area: {}, cheia: false };
/** O tamanho da que foi solta, para a nova nascer igual. */
export const tamanhoDaUltima = (): typeof ultima => ultima;

export function soltarQuandoParada(w: BrowserWindow, emUso: () => Promise<boolean>, ms = 30 * 60_000): void {
  let t: NodeJS.Timeout | undefined;
  const contar = (): void => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (w.isDestroyed()) return;
      const usando = await emUso().catch(() => true);
      if (w.isDestroyed() || w.isVisible()) return;
      if (usando) { contar(); return; }
      const { width, height } = w.getNormalBounds();
      ultima = { area: { width, height }, cheia: w.isMaximized() };
      w.destroy();
    }, ms);
  };
  w.on("hide", contar);
  w.on("show", () => clearTimeout(t));
}
