import Store from "electron-store";
import { contaGoogle } from "./googleOAuth";
import { criarPlano, obterPlano, sincronizarItens, type ItemPlano } from "./planos";
import { semAcento } from "./texto";

/**
 * Google Classroom, só leitura (20/12). O dono: "entrasse no Google Classroom e visse o que tem
 * lá de atividade… e me avisar". Conta Google pessoal, pela API oficial, com o mesmo cliente
 * OAuth da Agenda (Ajustes → Escola). Nada roda sozinho: só lê quando ele pede ("tem atividade
 * nova?", o botão Atualizar) — e cada leitura acerta o plano "ETEC" do Hoje: uma seção por
 * matéria, um item por atividade, com prazo e link; entregou lá, fica marcado aqui.
 *
 * O material postado (Docs, Slides, PDF) a Ely lê pelo Drive para explicar ou resumir.
 */

const ESCOPOS = [
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
  "https://www.googleapis.com/auth/classroom.announcements.readonly",
  "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];
const conta = contaGoogle("classroom", ESCOPOS, { secao: "Ajustes → Escola", ligado: "O Google Classroom está ligado ao ELYSIUM (só leitura)." });

export interface Material { titulo: string; link: string; driveId?: string }
export interface Atividade {
  id: string;
  materia: string;
  titulo: string;
  descricao?: string;
  /** ms; sem prazo quando o professor não pôs. */
  prazo?: number;
  link: string;
  criadaEm: number;
  entregue: boolean;
  atrasada?: boolean;
  nota?: string;
  materiais: Material[];
  /** "material" = postagem sem entrega (courseWorkMaterials); "aviso" = mural. */
  tipo: "atividade" | "material" | "aviso";
}

interface Cache { atividades: Atividade[]; lidoEm: number; planoId: string }
const store = new Store<Cache>({ name: "escola", defaults: { atividades: [], lidoEm: 0, planoId: "" } });

export const estadoClassroom = () => conta.estado();
export const conectarClassroom = () => conta.conectar();
export const desconectarClassroom = () => conta.desconectar();

// ── puras ────────────────────────────────────────────────────────────────────

/** dueDate/dueTime do Classroom (UTC) → ms. Sem hora = fim do dia (23:59 UTC). Pura. */
export function prazoDe(d?: { year?: number; month?: number; day?: number }, h?: { hours?: number; minutes?: number }): number | undefined {
  if (!d?.year || !d.month || !d.day) return undefined;
  const temHora = h && (h.hours !== undefined || h.minutes !== undefined);
  return Date.UTC(d.year, d.month - 1, d.day, temHora ? h.hours ?? 0 : 23, temHora ? h.minutes ?? 0 : 59);
}

type MaterialApi = { driveFile?: { driveFile?: { id?: string; title?: string; alternateLink?: string } }; link?: { url?: string; title?: string }; youtubeVideo?: { title?: string; alternateLink?: string }; form?: { formUrl?: string; title?: string } };

/** Os anexos de uma postagem. Pura. */
export function materiaisDe(ms: MaterialApi[] | undefined): Material[] {
  return (ms ?? []).flatMap((m): Material[] => {
    const f = m.driveFile?.driveFile;
    if (f?.id) return [{ titulo: f.title ?? "arquivo", link: f.alternateLink ?? `https://drive.google.com/file/d/${f.id}`, driveId: f.id }];
    if (m.link?.url) return [{ titulo: m.link.title ?? m.link.url, link: m.link.url }];
    if (m.youtubeVideo?.alternateLink) return [{ titulo: m.youtubeVideo.title ?? "vídeo", link: m.youtubeVideo.alternateLink }];
    if (m.form?.formUrl) return [{ titulo: m.form.title ?? "formulário", link: m.form.formUrl }];
    return [];
  });
}

type TrabalhoApi = { id?: string; title?: string; description?: string; dueDate?: { year?: number; month?: number; day?: number }; dueTime?: { hours?: number; minutes?: number }; alternateLink?: string; creationTime?: string; maxPoints?: number; materials?: MaterialApi[] };
type EntregaApi = { courseWorkId?: string; state?: string; late?: boolean; assignedGrade?: number };

/** Uma turma: atividades com o estado da entrega dele. Pura. */
export function atividadesDaTurma(materia: string, trabalhos: TrabalhoApi[], entregas: EntregaApi[]): Atividade[] {
  const porId = new Map(entregas.filter((e) => e.courseWorkId).map((e) => [e.courseWorkId, e]));
  return trabalhos.flatMap((t): Atividade[] => {
    if (!t.id || !t.alternateLink) return [];
    const e = porId.get(t.id);
    const entregue = e?.state === "TURNED_IN" || e?.state === "RETURNED";
    const nota = typeof e?.assignedGrade === "number" ? `${e.assignedGrade}${t.maxPoints ? `/${t.maxPoints}` : ""}` : undefined;
    return [{
      id: t.id, materia, titulo: (t.title ?? "(sem título)").trim(), link: t.alternateLink,
      ...(t.description?.trim() ? { descricao: t.description.trim().slice(0, 600) } : {}),
      ...(prazoDe(t.dueDate, t.dueTime) ? { prazo: prazoDe(t.dueDate, t.dueTime) } : {}),
      criadaEm: Date.parse(t.creationTime ?? "") || 0, entregue,
      ...(e?.late && !entregue ? { atrasada: true } : {}),
      ...(nota ? { nota } : {}),
      materiais: materiaisDe(t.materials), tipo: "atividade",
    }];
  });
}

const DIA = 86_400_000;

/**
 * O que vira item do plano ETEC: toda atividade pendente + as entregues dos últimos 30 dias
 * (o resto é história e só enche a tela). Materiais e avisos não viram item. Pura.
 */
export function itensDoPlanoEtec(as: Atividade[], agora = Date.now()): (Omit<ItemPlano, "id" | "feito"> & { link: string; feito: boolean })[] {
  return as
    .filter((a) => a.tipo === "atividade" && (!a.entregue || (a.prazo ?? a.criadaEm) > agora - 30 * DIA))
    .sort((a, b) => (a.prazo ?? Infinity) - (b.prazo ?? Infinity))
    .map((a) => ({
      titulo: a.titulo.slice(0, 120), secao: a.materia.slice(0, 30), link: a.link, feito: a.entregue,
      ...(a.prazo ? { prazo: a.prazo } : {}),
      ...(a.descricao ? { resumo: a.descricao.slice(0, 200) } : {}),
      campos: { Entrega: a.entregue ? "Entregue" : a.atrasada ? "Atrasada" : "Pendente", ...(a.nota ? { Nota: a.nota } : {}) },
    }));
}

/** "hoje 23h59", "amanhã", "sex 12/12". Pura. */
export function quando(prazo: number, agora = Date.now()): string {
  const d = new Date(prazo), h = new Date(agora);
  const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime()) / DIA);
  const hora = `${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}`;
  if (dias < 0) return `venceu ${-dias === 1 ? "ontem" : `há ${-dias} dias`}`;
  if (dias === 0) return `hoje ${hora}`;
  if (dias === 1) return `amanhã ${hora}`;
  return `${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const PROVA = /\b(prova|avaliacao|simulado|teste|p[12])\b/;

/** A frase para a Ely: pendentes por prazo, as novas desde a última leitura e as provas. Pura. */
export function fraseDasAtividades(as: Atividade[], novas: number, agora = Date.now()): string {
  const pend = as.filter((a) => a.tipo === "atividade" && !a.entregue).sort((a, b) => (a.prazo ?? Infinity) - (b.prazo ?? Infinity));
  const linhas = pend.slice(0, 12).map((a) => `- ${a.materia}: ${a.titulo}${a.prazo ? ` (${quando(a.prazo, agora)})` : " (sem prazo)"}${a.atrasada ? " [atrasada]" : ""}`);
  const provas = as.filter((a) => a.tipo !== "material" && PROVA.test(semAcento(`${a.titulo} ${a.descricao ?? ""}`).toLowerCase()) && (a.prazo ?? a.criadaEm) > agora - DIA);
  const avisos = as.filter((a) => a.tipo === "aviso" && a.criadaEm > agora - 7 * DIA).slice(0, 3).map((a) => `- ${a.materia}: ${a.titulo.slice(0, 160)}`);
  return [
    pend.length ? `Atividades pendentes no Classroom (${pend.length}):\n${linhas.join("\n")}` : "Nenhuma atividade pendente no Classroom.",
    novas ? `${novas} nova(s) desde a última olhada; já estão no plano ETEC do Hoje.` : "",
    avisos.length ? `Avisos da semana no mural:\n${avisos.join("\n")}` : "",
    provas.length ? `Tem prova/avaliação: ${provas.map((p) => `${p.materia} — ${p.titulo}${p.prazo ? ` (${quando(p.prazo, agora)})` : ""}`).join("; ")}. Ofereça montar um plano de estudo até lá (plano_de_estudo).` : "",
  ].filter(Boolean).join("\n");
}

/** A atividade/material que o pedido cita ("o material de sociologia", "trabalho de química"). Pura. */
export function acharAtividade(as: Atividade[], trecho: string): Atividade | undefined {
  const palavras = semAcento(trecho).toLowerCase().split(/\W+/).filter((w) => w.length > 2 && !/^(material|atividade|trabalho|tarefa|aula|semana|ultima|ultimo|essa|esse|sobre|professor|professora)$/.test(w));
  const pontos = (a: Atividade) => { const t = semAcento(`${a.materia} ${a.titulo}`).toLowerCase(); return palavras.filter((w) => t.includes(w)).length; };
  const comMaterial = as.filter((a) => a.materiais.length).sort((a, b) => b.criadaEm - a.criadaEm);
  let melhor: Atividade | undefined, max = 0;
  for (const a of comMaterial) { const p = pontos(a); if (p > max) { max = p; melhor = a; } }
  return melhor ?? (palavras.length ? undefined : comMaterial[0]);
}

// ── com a rede ───────────────────────────────────────────────────────────────

async function api<T>(caminho: string, token: string): Promise<T> {
  const r = await fetch(`https://classroom.googleapis.com/v1/${caminho}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
  if (r.status === 403) throw new Error("o Google recusou o acesso ao Classroom (a Classroom API está ativada no projeto do Google Cloud?)");
  if (!r.ok) throw new Error(`o Classroom respondeu ${r.status}`);
  return (await r.json()) as T;
}

/** Lê tudo das turmas ativas. Não grava nada. */
export async function lerClassroom(): Promise<Atividade[]> {
  const token = await conta.token();
  if (!token) throw new Error(conta.estado().configurado ? "falta conectar a conta do Google em Ajustes → Escola" : "o Classroom ainda não foi ligado (Ajustes → Escola)");
  const { courses = [] } = await api<{ courses?: { id: string; name?: string }[] }>("courses?studentId=me&courseStates=ACTIVE&pageSize=30", token);
  const porTurma = await Promise.all(courses.map(async (c) => {
    const materia = (c.name ?? "Turma").trim();
    const [t, e, m, a] = await Promise.all([
      api<{ courseWork?: TrabalhoApi[] }>(`courses/${c.id}/courseWork?pageSize=40&orderBy=updateTime%20desc`, token).catch(() => ({ courseWork: [] })),
      api<{ studentSubmissions?: EntregaApi[] }>(`courses/${c.id}/courseWork/-/studentSubmissions?userId=me&pageSize=80`, token).catch(() => ({ studentSubmissions: [] })),
      api<{ courseWorkMaterial?: TrabalhoApi[] }>(`courses/${c.id}/courseWorkMaterials?pageSize=15`, token).catch(() => ({ courseWorkMaterial: [] })),
      api<{ announcements?: { id?: string; text?: string; alternateLink?: string; creationTime?: string; materials?: MaterialApi[] }[] }>(`courses/${c.id}/announcements?pageSize=8&orderBy=updateTime%20desc`, token).catch(() => ({ announcements: [] })),
    ]);
    const materiais: Atividade[] = (m.courseWorkMaterial ?? []).filter((x) => x.id && x.alternateLink).map((x) => ({
      id: x.id!, materia, titulo: (x.title ?? "material").trim(), link: x.alternateLink!, criadaEm: Date.parse(x.creationTime ?? "") || 0,
      entregue: false, materiais: materiaisDe(x.materials), tipo: "material", ...(x.description ? { descricao: x.description.slice(0, 600) } : {}),
    }));
    const avisos: Atividade[] = (a.announcements ?? []).filter((x) => x.id && x.alternateLink).map((x) => ({
      id: x.id!, materia, titulo: (x.text ?? "").trim().slice(0, 300) || "aviso", link: x.alternateLink!, criadaEm: Date.parse(x.creationTime ?? "") || 0,
      entregue: false, materiais: materiaisDe(x.materials), tipo: "aviso",
    }));
    return [...atividadesDaTurma(materia, t.courseWork ?? [], e.studentSubmissions ?? []), ...materiais, ...avisos];
  }));
  return porTurma.flat();
}

/** Lê o Classroom, acerta o plano ETEC e devolve a frase. É o que o botão e a Ely chamam. */
export async function atualizarClassroom(): Promise<{ atividades: Atividade[]; novas: number; planoId: string; frase: string }> {
  const atividades = await lerClassroom();
  let planoId = store.get("planoId");
  if (!planoId || !obterPlano(planoId)) {
    planoId = criarPlano({ titulo: "ETEC", tipo: "estudo", modelo: "secoes", descricao: "Atividades do Google Classroom, por matéria." }).id;
    store.set("planoId", planoId);
  }
  const { novos } = sincronizarItens(planoId, itensDoPlanoEtec(atividades));
  store.set("atividades", atividades);
  store.set("lidoEm", Date.now());
  return { atividades, novas: novos, planoId, frase: fraseDasAtividades(atividades, novos) };
}

/** O plano "ETEC" que as atividades alimentam ("" = ainda não leu o Classroom). */
export function planoEtecId(): string {
  return store.get("planoId");
}

/** O que foi lido por último (sem ir à rede). */
export function classroomGuardado(): { atividades: Atividade[]; lidoEm: number } {
  return { atividades: store.get("atividades"), lidoEm: store.get("lidoEm") };
}

/** Texto do arquivo do Drive: Docs/Slides/Sheets exportados; PDF transcrito pelo Gemini. */
async function textoDoArquivo(id: string, token: string): Promise<string | null> {
  const h = { Authorization: `Bearer ${token}` };
  const meta = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=mimeType,size`, { headers: h, signal: AbortSignal.timeout(15000) });
  if (!meta.ok) return null;
  const { mimeType = "", size } = await meta.json() as { mimeType?: string; size?: string };
  const exportar: Record<string, string> = { "application/vnd.google-apps.document": "text/plain", "application/vnd.google-apps.presentation": "text/plain", "application/vnd.google-apps.spreadsheet": "text/csv" };
  if (exportar[mimeType]) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=${encodeURIComponent(exportar[mimeType])}`, { headers: h, signal: AbortSignal.timeout(30000) });
    return r.ok ? await r.text() : null;
  }
  if (/^text\//.test(mimeType)) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: h, signal: AbortSignal.timeout(30000) });
    return r.ok ? await r.text() : null;
  }
  if (mimeType === "application/pdf" && Number(size ?? 0) < 15_000_000) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: h, signal: AbortSignal.timeout(60000) });
    if (!r.ok) return null;
    const base64 = Buffer.from(await r.arrayBuffer()).toString("base64");
    const { gerarGemini } = await import("./gemini");
    const g = await gerarGemini({ mensagens: [{ papel: "user", texto: "Transcreva o texto deste PDF, sem comentar. Tabelas viram linhas de texto.", imagem: { mime: "application/pdf", base64 } }], maxTokens: 6000, prazoMs: 90_000 });
    return g?.texto ?? null;
  }
  return null;
}

/** O material que ele citou, em texto, para a Ely explicar/resumir/fazer quiz. */
export async function materialDoClassroom(trecho: string): Promise<string> {
  const as = store.get("atividades");
  if (!as.length) return "Ainda não li o Classroom — use escola_atividades primeiro.";
  const a = acharAtividade(as, trecho);
  if (!a) return `Não achei material com "${trecho}". Com material: ${as.filter((x) => x.materiais.length).slice(0, 8).map((x) => `${x.materia}: ${x.titulo}`).join("; ") || "nenhum"}.`;
  const token = await conta.token();
  const partes: string[] = [];
  for (const m of a.materiais.slice(0, 3)) {
    const texto = m.driveId && token ? await textoDoArquivo(m.driveId, token).catch(() => null) : null;
    partes.push(texto ? `## ${m.titulo}\n${texto.trim().slice(0, 9000)}` : `## ${m.titulo}\n(não deu para ler o conteúdo; link: ${m.link})`);
  }
  return [`Material de ${a.materia} — ${a.titulo}${a.descricao ? `\n${a.descricao}` : ""}`, ...partes].join("\n\n").slice(0, 14000);
}
