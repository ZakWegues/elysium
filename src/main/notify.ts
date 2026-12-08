import { Notification } from "electron";
import { foraDoJogo } from "../services/modoJogo";

/**
 * Notificações nativas do Windows como apoio visual.
 * A experiência principal é por voz; isto nunca deve travar o app.
 */
export function notify(title: string, body: string): void {
  // 08/12: com jogo em tela cheia na frente, espera ele sair (modoJogo.ts).
  foraDoJogo(() => {
    try {
      if (Notification.isSupported()) {
        new Notification({ title, body, silent: true }).show();
      }
    } catch {
      // notificação é best-effort; ignora qualquer falha
    }
  });
}
