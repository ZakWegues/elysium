import type { BrowserWindow, Rectangle } from "electron";

/**
 * O painel fechado no X vai para a bandeja, e ficava inteiro na memória (~150 MB) até o app sair.
 * Depois de um tempo guardado ele é solto; abrir de novo monta outro (1 a 2 s), na mesma aba.
 */
let ultima: { area: { x?: number; y?: number; width?: number; height?: number }; cheia: boolean } = { area: {}, cheia: false };

/** A que foi solta, para a nova nascer igual. O lugar só vale se a barra dela ainda cai numa das telas. */
export function ultimaJanela(telas: Pick<Rectangle, "x" | "y" | "width" | "height">[]): typeof ultima {
  const { x = 0, y = 0, width = 0, height } = ultima.area;
  const alcanca = telas.some((t) => Math.min(x + width, t.x + t.width) - Math.max(x, t.x) >= 100 && y >= t.y - 10 && y <= t.y + t.height - 40);
  return alcanca ? ultima : { area: width ? { width, height } : {}, cheia: ultima.cheia };
}

export function soltarQuandoParada(w: BrowserWindow, emUso: () => Promise<boolean>, ms = 30 * 60_000): void {
  let t: NodeJS.Timeout | undefined;
  const contar = (): void => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (w.isDestroyed()) return;
      const usando = await emUso().catch(() => true);
      if (w.isDestroyed() || w.isVisible()) return;
      if (usando) { contar(); return; }
      ultima = { area: w.getNormalBounds(), cheia: w.isMaximized() };
      w.destroy();
    }, ms);
  };
  w.on("hide", contar);
  w.on("show", () => clearTimeout(t));
}
