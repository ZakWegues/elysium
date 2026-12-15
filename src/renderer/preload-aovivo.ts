import { contextBridge, ipcRenderer } from "electron";

// 14/12: janela oculta da tela ao vivo do trackpad (src/services/telaAoVivo.ts). Só manda quadros.
contextBridge.exposeInMainWorld("aoVivo", {
  quadro: (jpeg: ArrayBuffer, w: number, h: number) => ipcRenderer.send("aoVivo:quadro", jpeg, w, h),
  erro: (msg: string) => ipcRenderer.send("aoVivo:erro", msg),
  aoAjuste: (cb: (a: { largura: number; fps: number; qualidade: number }) => void) => { ipcRenderer.on("aoVivo:ajuste", (_e, a) => cb(a)); },
});
