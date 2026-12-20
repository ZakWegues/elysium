import { contaGoogle } from "./googleOAuth";

/**
 * Google Agenda, só leitura (fase 13, bloco 120).
 *
 * OAuth de "app para computador" com redirecionamento em loopback: um servidor HTTP
 * temporário em 127.0.0.1 numa porta livre recebe o código, com PKCE (S256) e `state`
 * aleatório. Não passa pelo servidor da porta 4200 — aquele atende o celular pela rede e
 * não precisa de mais uma rota sem token. Escopo `calendar.readonly`: o ELYSIUM lê, nunca
 * cria nem apaga evento.
 *
 * O cliente OAuth (ID + segredo) é do dono, criado no Google Cloud dele; mora no
 * `elysium-config.json` ao lado da chave da Groq, fora dos `overrides` (não vai no backup).
 * O refresh token mora em `agenda.json`. Sem cliente configurado, tudo aqui fica quieto.
 */

const ESCOPO = "https://www.googleapis.com/auth/calendar.readonly";
// 20/12: o login (loopback + PKCE, refresh cifrado) foi para googleOAuth.ts, que o Classroom também usa.
const conta = contaGoogle("agenda", [ESCOPO], { secao: "Ajustes → Google Agenda", ligado: "A agenda do Google está ligada ao ELYSIUM (só leitura)." });

export interface Evento { id: string; titulo: string; inicio: number; fim: number; diaInteiro: boolean; local?: string }

export function estadoAgenda(): { configurado: boolean; conectado: boolean; conta: string } { return conta.estado(); }
export function desconectarAgenda(): void { conta.desconectar(); }
/** Abre o navegador para o dono autorizar; resolve quando o Google devolver o código (ou em 5 min). */
export function conectarAgenda(): Promise<{ ok: boolean; mensagem: string }> { return conta.conectar(); }
const tokenDeAcesso = () => conta.token();

/** Converte o formato da API em Evento. Pura, para teste. */
export function interpretarEventos(itens: unknown[]): Evento[] {
  return itens.flatMap((x) => {
    const e = x as { id?: string; summary?: string; status?: string; location?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } };
    if (!e.id || e.status === "cancelled" || !e.start) return [];
    const diaInteiro = !e.start.dateTime;
    // Dia inteiro vem como "2026-10-01": meia-noite LOCAL, não UTC.
    const quando = (d?: { dateTime?: string; date?: string }) => d?.dateTime ? Date.parse(d.dateTime) : d?.date ? new Date(`${d.date}T00:00:00`).getTime() : NaN;
    const inicio = quando(e.start), fim = quando(e.end);
    if (Number.isNaN(inicio)) return [];
    return [{ id: e.id, titulo: (e.summary ?? "(sem título)").trim(), inicio, fim: Number.isNaN(fim) ? inicio : fim, diaInteiro, local: e.location }];
  });
}

export async function eventosEntre(inicio: number, fim: number): Promise<Evento[]> {
  const token = await tokenDeAcesso();
  if (!token) return [];
  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.search = new URLSearchParams({ timeMin: new Date(inicio).toISOString(), timeMax: new Date(fim).toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "25" }).toString();
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`a agenda respondeu ${r.status}`);
  return interpretarEventos(((await r.json()) as { items?: unknown[] }).items ?? []);
}

function limitesDoDia(deslocamento: number): [number, number] {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + deslocamento);
  const ini = d.getTime();
  d.setDate(d.getDate() + 1);
  return [ini, d.getTime()];
}

export async function eventosDoDia(deslocamento = 0): Promise<Evento[]> {
  if (!estadoAgenda().conectado) return [];
  const [a, b] = limitesDoDia(deslocamento);
  return eventosEntre(a, b);
}

/** Frase para a voz e para a ferramenta do cérebro. */
export async function agendaFalada(quando: "hoje" | "amanha" | "semana"): Promise<string> {
  const est = estadoAgenda();
  if (!est.configurado) return "A agenda do Google ainda não foi ligada (Ajustes → Google Agenda).";
  if (!est.conectado) return "A agenda do Google está configurada, mas falta conectar a conta em Ajustes → Google Agenda.";
  const hora = (ms: number) => { const d = new Date(ms); return `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, "0") : ""}`; };
  if (quando === "semana") {
    const [ini] = limitesDoDia(0);
    const ev = await eventosEntre(ini, ini + 7 * 86_400_000);
    if (!ev.length) return "Nada na agenda nos próximos 7 dias.";
    return ev.slice(0, 8).map(e => `${new Date(e.inicio).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}: ${e.titulo}${e.diaInteiro ? "" : ` às ${hora(e.inicio)}`}`).join("; ") + ".";
  }
  const ev = await eventosDoDia(quando === "hoje" ? 0 : 1);
  const dia = quando === "hoje" ? "hoje" : "amanhã";
  if (!ev.length) return `Nada na agenda ${dia}.`;
  return `Na agenda ${dia}: ` + ev.map(e => e.diaInteiro ? `${e.titulo} (o dia todo)` : `${e.titulo} às ${hora(e.inicio)}`).join("; ") + ".";
}

// ── Aviso 10 min antes (bloco 120) ───────────────────────────────────────────

const avisados = new Set<string>();
let vigia: NodeJS.Timeout | null = null;

export function vigiarAgenda(avisar: (titulo: string, corpo: string) => void): void {
  if (vigia) return;
  const conferir = async () => {
    try {
      if (!estadoAgenda().conectado) return;
      const agora = Date.now();
      for (const e of await eventosEntre(agora, agora + 15 * 60_000)) {
        if (e.diaInteiro || avisados.has(e.id) || e.inicio < agora) continue;
        avisados.add(e.id);
        const min = Math.max(1, Math.round((e.inicio - agora) / 60_000));
        avisar(e.titulo, `Começa em ${min} min${e.local ? ` — ${e.local}` : ""}.`);
      }
    } catch (err) { console.warn("[agenda] vigia falhou:", err instanceof Error ? err.message : err); }
  };
  vigia = setInterval(() => { void conferir(); }, 5 * 60_000);
  setTimeout(() => { void conferir(); }, 60_000);
}
