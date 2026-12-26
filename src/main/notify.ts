import { Notification } from "electron";
import { foraDoJogo } from "../services/modoJogo";

/** O último aviso com botões: sem guardar, o coletor de lixo o levava e o toque não chegava. */
let comBotoes: Notification | null = null;

/**
 * Notificações nativas do Windows como apoio visual.
 * A experiência principal é por voz; isto nunca deve travar o app.
 */
export function notify(title: string, body: string, botoes?: { rotulos: string[]; aoTocar: (indice: number) => void }): void {
  // 08/12: com jogo em tela cheia na frente, espera ele sair (modoJogo.ts).
  foraDoJogo(() => {
    try {
      if (Notification.isSupported()) {
        const n = new Notification({ title, body, silent: true, ...(botoes ? { actions: botoes.rotulos.map((text) => ({ type: "button" as const, text })) } : {}) });
        if (botoes) { comBotoes = n; n.on("action", (d, indice) => botoes.aoTocar(d.actionIndex ?? indice)); }
        n.show();
      }
    } catch {
      // notificação é best-effort; ignora qualquer falha
    }
  });
}
