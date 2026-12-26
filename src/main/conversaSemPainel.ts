import { getSession, upsertMessages, type ChatRole, type ChatSession, type StoredMessage } from "../services/chatSessionsStore";

/**
 * Quem grava a conversa do Chat é a página. Sem página (painel solto da memória, ou ainda não aberto) a
 * gravação é aqui, na mesma conversa; ao abrir, a página recebe a conversa de volta e assume.
 */
const DE: Record<string, ChatRole> = {
  "voice:transcript": "me", "voice:reply": "reply", "chat:reply": "reply", "voice:error": "error", "chat:error": "error",
};
/** A conversa que está no Chat (null = conversa nova). */
let aberta: string | null = null;
let pronto = false;
/** Os botões da última fala, para a página pôr de volta. */
let extras: unknown[] = [];
/** Tela sendo montada → a mensagem em que ela entra. */
const telas = new Map<string, string>();

export function conversaAberta(id: string | null): void { aberta = id; }
export function painelSumiu(): void { pronto = false; }

/** A página abriu e está ouvindo: daqui em diante quem grava é ela. */
export function painelPronto(): { sessao: ChatSession | null; extras: unknown[]; telas: { id: string; msg: string }[] } {
  pronto = true;
  const r = { sessao: aberta ? getSession(aberta) : null, extras, telas: [...telas].map(([id, msg]) => ({ id, msg })) };
  extras = [];
  telas.clear();
  return r;
}

/** Guarda o aviso de conversa que a página não vai receber. false = não é daqui, segue para a janela. */
export function guardarSemPainel(canal: string, valor: unknown): boolean {
  if (pronto) return false;
  const de = DE[canal];
  const sessao = aberta ? getSession(aberta) : null;
  const msgs: StoredMessage[] = sessao?.messages.slice() ?? [];
  // Apagada pelo celular enquanto isso: a próxima fala começa outra conversa.
  const gravar = (): void => { aberta = upsertMessages(sessao?.id ?? null, msgs)?.id ?? null; };
  if (de) {
    msgs.push({ id: `${de}-${Date.now()}-${msgs.length}`, from: de, text: String(valor), ts: Date.now() });
    gravar();
    extras = [];
    return true;
  }
  if (canal === "chat:extras") {
    const { desfazer: _vale30s, ...x } = valor as Record<string, unknown>;
    if (Object.keys(x).length) extras.push(x);
    return true;
  }
  if (canal === "chat:tela") {
    const x = valor as { id: string; estado?: string; parcial?: string; programa?: string; texto?: string };
    if (x.parcial !== undefined) return true;
    if (x.estado === "gerando") {
      const ultima = msgs.filter((m) => m.from === "reply").pop();
      if (ultima) telas.set(x.id, ultima.id);
      return true;
    }
    const i = msgs.findIndex((m) => m.id === telas.get(x.id));
    telas.delete(x.id);
    if (i < 0) return true;
    msgs[i] = { ...msgs[i], ...(x.texto ? { text: x.texto } : {}), ...(x.programa ? { tela: { programa: x.programa } } : {}) };
    gravar();
    return true;
  }
  return false;
}
