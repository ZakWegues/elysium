import Store from "electron-store";
import crypto from "node:crypto";
import { getApiKey, getConfig } from "../main/config";
import { criarCartao } from "./cartoes";
import { MATERIAS, TEMAS, materiaPorId, nomeDaProva, temaPorId, type ProvaId } from "./edital";
import { diaLocal } from "./hora";
import { callChat, type Provider } from "./llm";

/**
 * Estudo para o vestibular (fase 2 do plano de 20/12): Fuvest, Enem e Provão Paulista, no motor
 * do Rumo ao Estágio — acerto por tema, caderno de erros, plano do dia montado pelos temas em
 * que ele mais erra, simulado, apostila e vídeos por tema — mais redação corrigida e as leituras
 * obrigatórias da Fuvest.
 *
 * Nada aqui avisa sozinho: o plano do dia só aparece quando ele abre a aba (ou no cartão do
 * Hoje). As questões são geradas pela IA "no estilo" de cada prova e assim marcadas — nunca
 * passam por questão oficial. Datas e leituras vêm de pesquisa, com a fonte guardada.
 */

export interface Questao {
  id: string;
  tema: string;
  materia: string;
  prova: ProvaId;
  enunciado: string;
  alternativas: string[];
  certa: number;
  explicacao: string;
}

export interface Desempenho { ok: number; n: number; em: number }
export interface Registro { tipo: TipoSessao; prova: ProvaId; ok: number; n: number; em: number }
export interface Redacao { em: number; prova: ProvaId; nota: number; max: number; resumo: string }
export interface Leituras { ano: string; lista: { id: string; titulo: string; autor: string }[]; fontes: string[]; em: number }
export interface Datas { lista: { prova: string; fase: string; data: string }[]; fontes: string[]; em: number }

export type TipoSessao = "tema" | "materia" | "mini" | "simulado" | "erros";

interface Dados {
  temas: Record<string, Desempenho>;
  erros: Questao[];
  banco: Record<string, Questao[]>;
  vistas: Record<string, number>;
  historico: Registro[];
  apostilas: Record<string, { texto: string; em: number }>;
  videos: Record<string, { videos: Video[]; em: number }>;
  feitos: { dia: string; blocos: string[] };
  redacoes: Redacao[];
  leituras: Leituras | null;
  lidas: string[];
  datas: Datas | null;
  sessao: { id: string; tipo: TipoSessao; prova: ProvaId; questoes: Questao[]; em: number } | null;
}

const VAZIO: Dados = { temas: {}, erros: [], banco: {}, vistas: {}, historico: [], apostilas: {}, videos: {}, feitos: { dia: "", blocos: [] }, redacoes: [], leituras: null, lidas: [], datas: null, sessao: null };
const store = new Store<Dados>({ name: "estudo", defaults: VAZIO });
const ler = <K extends keyof Dados>(k: K): Dados[K] => store.get(k) ?? VAZIO[k];

const MAX_ERROS = 80;
const MAX_BANCO = 30;
const MAX_HIST = 60;

// ---------- parte pura ----------

export const acerto = (d?: Desempenho): number => (d && d.n ? d.ok / d.n : 0);

/** Temas com 3 respostas ou mais e abaixo de 70%, piores primeiro (empate: matéria que pesa mais). */
export function temasFracos(temas: Record<string, Desempenho>): { tema: string; acc: number; n: number }[] {
  return Object.entries(temas)
    .filter(([id, d]) => d.n >= 3 && acerto(d) < 0.7 && temaPorId(id))
    .map(([tema, d]) => ({ tema, acc: acerto(d), n: d.n }))
    .sort((a, b) => a.acc - b.acc || (materiaPorId(temaPorId(b.tema)!.materia)!.peso - materiaPorId(temaPorId(a.tema)!.materia)!.peso));
}

/** Temas nunca treinados, na ordem do peso; o dia gira a lista para não começar sempre igual. */
export function temasNovos(temas: Record<string, Desempenho>, giro = 0): string[] {
  const novos = TEMAS.filter((t) => !temas[t.id]?.n);
  const porPeso = [3, 2, 1].flatMap((p) => {
    const grupo = novos.filter((t) => materiaPorId(t.materia)!.peso === p);
    // Intercala as matérias do mesmo peso (história, geografia, português, história…).
    const mats = [...new Set(grupo.map((t) => t.materia))];
    const filas = mats.map((m) => grupo.filter((t) => t.materia === m));
    const out: string[] = [];
    for (let i = 0; out.length < grupo.length; i++) for (const f of filas) if (f[i]) out.push(f[i].id);
    return out;
  });
  if (!porPeso.length) return [];
  const g = giro % Math.min(porPeso.length, 6);
  return [...porPeso.slice(g), ...porPeso.slice(0, g)];
}

export interface Bloco {
  id: string;
  tipo: "revisao" | "fraco" | "novo" | "simulado" | "erros" | "redacao" | "leitura";
  titulo: string;
  detalhe: string;
  tema?: string;
  essencial: boolean;
  feito: boolean;
}

export interface EntradaDoPlano {
  temas: Record<string, Desempenho>;
  erros: number;
  historico: Registro[];
  redacoes: Redacao[];
  leituraPendente?: string;
  feitos: { dia: string; blocos: string[] };
  cartoesVencidos: number;
  diasParaProva?: number | null;
}

const DIA_MS = 86_400_000;

/**
 * O plano do dia (como o do Rumo ao Estágio): até três blocos essenciais — revisão dos cartões,
 * o tema em que ele mais erra e um tema novo (ou um mini-simulado, a menos de 30 dias da prova) —
 * e extras que só entram com motivo (erros acumulados, uma semana sem simulado ou sem redação,
 * leitura da Fuvest por ler).
 */
export function planoDoDia(e: EntradaDoPlano, hoje = new Date()): Bloco[] {
  const dia = diaLocal(hoje);
  const feitos = e.feitos.dia === dia ? new Set(e.feitos.blocos) : new Set<string>();
  const giro = Math.floor(hoje.getTime() / DIA_MS);
  const blocos: Omit<Bloco, "feito">[] = [];
  const nomeTema = (id: string) => temaPorId(id)?.nome ?? id;
  const nomeMat = (id: string) => materiaPorId(temaPorId(id)?.materia ?? "")?.nome ?? "";

  if (e.cartoesVencidos > 0) blocos.push({ id: "revisao", tipo: "revisao", titulo: `Revisar ${e.cartoesVencidos} ${e.cartoesVencidos === 1 ? "cartão" : "cartões"}`, detalhe: "O que você errou volta no dia certo.", essencial: true });

  const fracos = temasFracos(e.temas);
  const novos = temasNovos(e.temas, giro);
  const usados = new Set<string>();
  const primeiro = fracos[0]?.tema ?? novos[0];
  if (primeiro) {
    usados.add(primeiro);
    const f = fracos[0];
    blocos.push(f
      ? { id: `fraco:${primeiro}`, tipo: "fraco", tema: primeiro, titulo: nomeTema(primeiro), detalhe: `${nomeMat(primeiro)} · você acerta ${Math.round(f.acc * 100)}%. Ler o resumo e fazer 8 questões.`, essencial: true }
      : { id: `novo:${primeiro}`, tipo: "novo", tema: primeiro, titulo: nomeTema(primeiro), detalhe: `${nomeMat(primeiro)} · primeiro contato. Ler o resumo e fazer 8 questões.`, essencial: true });
  }

  const reta = e.diasParaProva != null && e.diasParaProva >= 0 && e.diasParaProva <= 30;
  const ultimoSim = [...e.historico].reverse().find((h) => h.tipo === "mini" || h.tipo === "simulado");
  const semSimulado = !ultimoSim || hoje.getTime() - ultimoSim.em > 7 * DIA_MS;
  if (reta) {
    blocos.push({ id: "simulado", tipo: "simulado", titulo: "Mini-simulado", detalhe: `Faltam ${e.diasParaProva} dias: 15 questões cronometradas.`, essencial: true });
  } else {
    const matDoPrimeiro = temaPorId(primeiro ?? "")?.materia;
    const segundo = [...novos, ...fracos.map((f) => f.tema)].find((t) => !usados.has(t) && temaPorId(t)?.materia !== matDoPrimeiro);
    if (segundo) {
      usados.add(segundo);
      const f = fracos.find((x) => x.tema === segundo);
      blocos.push({ id: `${f ? "fraco" : "novo"}:${segundo}`, tipo: f ? "fraco" : "novo", tema: segundo, titulo: nomeTema(segundo), detalhe: `${nomeMat(segundo)} · ${f ? `você acerta ${Math.round(f.acc * 100)}%` : "primeiro contato"}. Resumo e 8 questões.`, essencial: true });
    }
    if (semSimulado) blocos.push({ id: "simulado", tipo: "simulado", titulo: "Mini-simulado", detalhe: ultimoSim ? "Faz mais de uma semana do último." : "Para saber de onde você parte.", essencial: false });
  }

  if (e.erros >= 5) blocos.push({ id: "erros", tipo: "erros", titulo: `Refazer erros (${Math.min(10, e.erros)})`, detalhe: "As questões que você errou, de novo.", essencial: false });
  const ultimaRed = e.redacoes[e.redacoes.length - 1];
  if (!ultimaRed || hoje.getTime() - ultimaRed.em > 7 * DIA_MS) blocos.push({ id: "redacao", tipo: "redacao", titulo: "Escrever uma redação", detalhe: ultimaRed ? "Faz mais de uma semana da última." : "A Ely corrige pelos critérios da Fuvest ou do Enem.", essencial: false });
  if (e.leituraPendente) blocos.push({ id: "leitura", tipo: "leitura", titulo: `Ler: ${e.leituraPendente}`, detalhe: "Leitura obrigatória da Fuvest · 30 min.", essencial: false });

  return blocos.map((b) => ({ ...b, feito: feitos.has(b.id) }));
}

/** Soma as respostas de uma sessão por tema (é o `registra` do Rumo ao Estágio). */
export function somarRespostas(temas: Record<string, Desempenho>, respostas: { tema: string; acertou: boolean }[], agora = Date.now()): Record<string, Desempenho> {
  const novo = { ...temas };
  for (const r of respostas) {
    const d = novo[r.tema] ?? { ok: 0, n: 0, em: 0 };
    novo[r.tema] = { ok: d.ok + (r.acertou ? 1 : 0), n: d.n + 1, em: agora };
  }
  return novo;
}

/** Acerto por matéria, a partir dos temas. */
export function porMateria(temas: Record<string, Desempenho>): { id: string; nome: string; ok: number; n: number }[] {
  return MATERIAS.map((m) => {
    let ok = 0, n = 0;
    for (const t of TEMAS) if (t.materia === m.id && temas[t.id]) { ok += temas[t.id].ok; n += temas[t.id].n; }
    return { id: m.id, nome: m.nome, ok, n };
  });
}

/** Confere e normaliza o que o modelo devolveu; embaralha as alternativas (o modelo põe a certa em A). */
export function questoesValidas(bruto: unknown, prova: ProvaId, temaPadrao: string, sorteio: () => number = Math.random): Questao[] {
  const lista = (bruto as { questoes?: unknown })?.questoes;
  if (!Array.isArray(lista)) return [];
  const out: Questao[] = [];
  for (const q of lista as Record<string, unknown>[]) {
    const alts = Array.isArray(q?.alternativas) ? (q.alternativas as unknown[]).map((a) => String(a ?? "").replace(/^\s*[A-Ea-e][).:-]\s+/, "").trim()) : [];
    const certa = Number(q?.certa);
    const enunciado = String(q?.enunciado ?? "").trim();
    if (alts.length !== 5 || alts.some((a) => !a) || !Number.isInteger(certa) || certa < 0 || certa > 4 || enunciado.length < 10) continue;
    const temaId = temaPorId(String(q?.tema ?? "")) ? String(q.tema) : temaPadrao;
    const tema = temaPorId(temaId);
    if (!tema) continue;
    const ordem = [0, 1, 2, 3, 4];
    for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(sorteio() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; }
    out.push({
      id: crypto.randomBytes(5).toString("hex"), tema: tema.id, materia: tema.materia, prova,
      enunciado: enunciado.slice(0, 2500), alternativas: ordem.map((i) => alts[i].slice(0, 500)), certa: ordem.indexOf(certa),
      explicacao: String(q?.explicacao ?? "").trim().slice(0, 800),
    });
  }
  return out;
}

/** Quantas questões de cada matéria num simulado de `n`, proporcional ao peso (todas com pelo menos 1). */
export function distribuicao(n: number): { materia: string; n: number }[] {
  const total = MATERIAS.reduce((s, m) => s + m.peso, 0);
  const base = MATERIAS.map((m) => ({ materia: m.id, n: Math.max(1, Math.floor((n * m.peso) / total)) }));
  let sobra = n - base.reduce((s, b) => s + b.n, 0);
  for (let i = 0; sobra > 0; i = (i + 1) % base.length) { if (materiaPorId(base[i].materia)!.peso >= 2) { base[i].n++; sobra--; } }
  while (sobra < 0) { const b = base.reduce((a, c) => (c.n > a.n ? c : a)); b.n--; sobra++; }
  return base.filter((b) => b.n > 0);
}

/** Dias inteiros até a próxima prova guardada (a partir de hoje); `null` sem datas. */
export function diasAte(datas: Datas | null, hoje = new Date()): { dias: number; prova: string; fase: string } | null {
  const dia0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime();
  const futuras = (datas?.lista ?? [])
    .map((d) => { const [a, m, dd] = d.data.split("-").map(Number); return { ...d, t: new Date(a, (m || 1) - 1, dd || 1).getTime() }; })
    .filter((d) => Number.isFinite(d.t) && d.t >= dia0)
    .sort((a, b) => a.t - b.t);
  const p = futuras[0];
  return p ? { dias: Math.round((p.t - dia0) / DIA_MS), prova: p.prova, fase: p.fase } : null;
}

/** Tira o JSON da resposta do modelo (com ou sem cerca de código, com texto em volta). */
export function jsonDaResposta(texto: string): unknown {
  const limpo = texto.replace(/```(?:json)?/g, "").trim();
  try { return JSON.parse(limpo); } catch { /* procura o objeto */ }
  const i = limpo.indexOf("{"), j = limpo.lastIndexOf("}");
  if (i >= 0 && j > i) { try { return JSON.parse(limpo.slice(i, j + 1)); } catch { /* sem jeito */ } }
  return null;
}

// ---------- modelo ----------

export async function pedirModelo(sistema: string, usuario: string, o: { imagem?: { mime: string; base64: string }; buscar?: boolean; maxTokens?: number; json?: boolean } = {}): Promise<{ texto: string; fontes: string[] }> {
  const { gerarGemini } = await import("./gemini");
  const r = await gerarGemini({ sistema, mensagens: [{ papel: "user", texto: usuario, ...(o.imagem ? { imagem: o.imagem } : {}) }], maxTokens: o.maxTokens ?? 6000, prazoMs: 90_000, temperatura: 0.6, ...(o.buscar ? { buscar: true, lerPaginas: true } : {}) }).catch(() => null);
  if (r?.texto) return { texto: r.texto, fontes: r.fontes.map((f) => f.url) };
  if (o.imagem || o.buscar) throw new Error("o Gemini não respondeu (precisa dele para isso)");
  const cfg = getConfig();
  const provider: Provider = getApiKey() ? "groq" : "ollama";
  const texto = await callChat({ provider, model: provider === "ollama" ? cfg.ollamaChatModel : cfg.brainModel, json: o.json, messages: [{ role: "system", content: sistema }, { role: "user", content: usuario }], temperature: 0.6, maxTokens: o.maxTokens ?? 6000, timeoutMs: 90_000 });
  return { texto, fontes: [] };
}

const PROMPT_QUESTOES = (prova: string) => `Você escreve questões de múltipla escolha NO ESTILO da prova ${prova} (vestibular brasileiro) para um aluno do ensino médio que quer cursar Direito na USP.
Regras:
- Questões originais (nunca copie questão oficial), com enunciado contextualizado como na prova de verdade: um texto curto, um trecho, um dado ou uma situação, e então a pergunta.
- 5 alternativas plausíveis, só uma certa. Sem "todas as anteriores".
- Explicação de 2 a 3 frases: por que a certa está certa e o erro da pegadinha principal.
- Português do Brasil correto. Fórmulas em texto simples.
Responda só JSON: {"questoes":[{"tema":"<id do tema>","enunciado":"...","alternativas":["...","...","...","...","..."],"certa":0,"explicacao":"..."}]}`;

/** Gera `n` questões dos temas pedidos (o modelo distribui), no estilo da prova. */
export async function gerarQuestoes(temas: string[], n: number, prova: ProvaId): Promise<Questao[]> {
  const lista = temas.map((id) => temaPorId(id)).filter(Boolean).map((t) => `- ${t!.id}: ${t!.nome} (${materiaPorId(t!.materia)!.nome})`).join("\n");
  const { texto } = await pedirModelo(PROMPT_QUESTOES(nomeDaProva(prova)), `Crie ${n} questões, espalhadas por estes temas:\n${lista}`, { json: true, maxTokens: Math.min(16_000, 900 * n + 500) });
  return questoesValidas(jsonDaResposta(texto), prova, temas[0]).slice(0, n);
}

/** Guarda no banco do tema (para reaproveitar as que ele viu menos). */
function guardarNoBanco(qs: Questao[]): void {
  const banco = { ...ler("banco") };
  for (const q of qs) banco[q.tema] = [...(banco[q.tema] ?? []), q].slice(-MAX_BANCO);
  store.set("banco", banco);
}

/** Do banco do tema, as menos vistas (empate: sorteio). */
function doBanco(tema: string, n: number, excluir: Set<string>): Questao[] {
  const vistas = ler("vistas");
  return [...(ler("banco")[tema] ?? [])]
    .filter((q) => !excluir.has(q.id))
    .sort(() => Math.random() - 0.5)
    .sort((a, b) => (vistas[a.id] ?? 0) - (vistas[b.id] ?? 0))
    .slice(0, n);
}

/** Pega `n` de cada tema: metade do banco (as menos vistas, se ele já viu menos de 2 vezes), o resto gerado. */
async function questoesDosTemas(pedidos: { tema: string; n: number }[], prova: ProvaId): Promise<Questao[]> {
  const vistas = ler("vistas");
  const usados = new Set<string>();
  const doBancoTodas: Questao[] = [];
  const faltam: { tema: string; n: number }[] = [];
  for (const p of pedidos) {
    const velhas = doBanco(p.tema, Math.floor(p.n / 2), usados).filter((q) => (vistas[q.id] ?? 0) < 2 && q.prova === prova);
    velhas.forEach((q) => usados.add(q.id));
    doBancoTodas.push(...velhas);
    if (p.n - velhas.length > 0) faltam.push({ tema: p.tema, n: p.n - velhas.length });
  }
  // Em lotes de até 8 questões, em paralelo: uma resposta só com 45 ficaria grande e lenta demais.
  const lotes: { temas: string[]; n: number }[] = [];
  let atual: { temas: string[]; n: number } = { temas: [], n: 0 };
  for (const f of faltam) {
    let resto = f.n;
    while (resto > 0) {
      const cabe = Math.min(resto, 8 - atual.n);
      atual.temas.push(f.tema); atual.n += cabe; resto -= cabe;
      if (atual.n >= 8) { lotes.push(atual); atual = { temas: [], n: 0 }; }
    }
  }
  if (atual.n) lotes.push(atual);
  const novas = (await Promise.all(lotes.map((l) => gerarQuestoes([...new Set(l.temas)], l.n, prova).catch(() => [] as Questao[])))).flat();
  if (!novas.length && !doBancoTodas.length) throw new Error("não consegui gerar as questões agora (sem IA respondendo)");
  guardarNoBanco(novas);
  return [...doBancoTodas, ...novas];
}

function embaralhar<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Monta uma sessão de questões. `tema`: 8 do tema; `materia`: 10 espalhadas; `mini`: 15; `simulado`: 45; `erros`: até 10 do caderno. */
export async function montarSessao(p: { tipo: TipoSessao; tema?: string; materia?: string; prova?: ProvaId }): Promise<{ sessao: string; tipo: TipoSessao; prova: ProvaId; questoes: Questao[] }> {
  const prova: ProvaId = p.prova ?? "fuvest";
  let questoes: Questao[];
  if (p.tipo === "erros") {
    questoes = embaralhar(ler("erros")).slice(0, 10);
    if (!questoes.length) throw new Error("o caderno de erros está vazio");
  } else if (p.tipo === "tema") {
    if (!p.tema || !temaPorId(p.tema)) throw new Error("tema desconhecido");
    questoes = await questoesDosTemas([{ tema: p.tema, n: 8 }], prova);
  } else if (p.tipo === "materia") {
    const temas = TEMAS.filter((t) => t.materia === p.materia);
    if (!temas.length) throw new Error("matéria desconhecida");
    const fracos = new Set(temasFracos(ler("temas")).map((f) => f.tema));
    const escolha = embaralhar(temas).sort((a, b) => Number(fracos.has(b.id)) - Number(fracos.has(a.id))).slice(0, 5);
    questoes = await questoesDosTemas(escolha.map((t) => ({ tema: t.id, n: 2 })), prova);
  } else {
    const total = p.tipo === "simulado" ? 45 : 15;
    const pedidos = distribuicao(total).flatMap(({ materia, n }) => embaralhar(TEMAS.filter((t) => t.materia === materia)).slice(0, n).map((t) => ({ tema: t.id, n: 1 })));
    questoes = await questoesDosTemas(pedidos, prova);
    // Na ordem da prova: por matéria, como o caderno da Fuvest.
    const ordem = MATERIAS.map((m) => m.id);
    questoes.sort((a, b) => ordem.indexOf(a.materia) - ordem.indexOf(b.materia));
  }
  if (p.tipo !== "simulado" && p.tipo !== "mini") questoes = embaralhar(questoes);
  const sessao = { id: crypto.randomBytes(5).toString("hex"), tipo: p.tipo, prova, questoes, em: Date.now() };
  store.set("sessao", sessao);
  return { sessao: sessao.id, tipo: p.tipo, prova, questoes };
}

/** Corrige a sessão: soma por tema, erro vai para o caderno e vira cartão; acerto tira do caderno. */
export function responderSessao(sessaoId: string, respostas: { id: string; resposta: number | null }[], agora = Date.now()): { ok: number; n: number; porMateria: { materia: string; ok: number; n: number }[]; errados: string[] } {
  const s = ler("sessao");
  if (!s || s.id !== sessaoId) throw new Error("essa sessão já acabou; comece outra");
  const mapa = new Map(respostas.map((r) => [r.id, r.resposta]));
  const vistas = { ...ler("vistas") };
  let erros = [...ler("erros")];
  const resultado: { tema: string; acertou: boolean }[] = [];
  const porMat = new Map<string, { ok: number; n: number }>();
  const errados: string[] = [];
  for (const q of s.questoes) {
    if (!mapa.has(q.id)) continue; // nem chegou a ver: não conta
    const r = mapa.get(q.id);
    const acertou = r === q.certa;
    resultado.push({ tema: q.tema, acertou });
    vistas[q.id] = (vistas[q.id] ?? 0) + 1;
    const m = porMat.get(q.materia) ?? { ok: 0, n: 0 };
    porMat.set(q.materia, { ok: m.ok + (acertou ? 1 : 0), n: m.n + 1 });
    if (acertou) erros = erros.filter((e) => e.id !== q.id);
    else {
      errados.push(q.id);
      if (!erros.some((e) => e.id === q.id)) erros.push(q);
      // O fim do enunciado é onde está a pergunta; o começo costuma ser o texto de apoio.
      const resumo = q.enunciado.replace(/\s+/g, " ");
      criarCartao(resumo.length > 290 ? `…${resumo.slice(-288)}` : resumo, `${q.alternativas[q.certa]}${q.explicacao ? ` — ${q.explicacao}` : ""}`, "quiz");
    }
  }
  store.set("temas", somarRespostas(ler("temas"), resultado, agora));
  store.set("vistas", vistas);
  store.set("erros", erros.slice(-MAX_ERROS));
  const ok = resultado.filter((r) => r.acertou).length;
  if (resultado.length) store.set("historico", [...ler("historico"), { tipo: s.tipo, prova: s.prova, ok, n: resultado.length, em: agora }].slice(-MAX_HIST));
  store.set("sessao", null);
  // Terminou o que o plano pedia: o bloco se marca sozinho.
  if (resultado.length) {
    if (s.tipo === "tema" && s.questoes[0]) { marcarBloco(`fraco:${s.questoes[0].tema}`, true); marcarBloco(`novo:${s.questoes[0].tema}`, true); }
    if (s.tipo === "mini" || s.tipo === "simulado") marcarBloco("simulado", true);
    if (s.tipo === "erros") marcarBloco("erros", true);
  }
  return { ok, n: resultado.length, porMateria: [...porMat].map(([materia, v]) => ({ materia, ...v })), errados };
}

// ---------- apostila e vídeos ----------

export async function apostila(temaId: string, refazer = false): Promise<string> {
  const t = temaPorId(temaId);
  if (!t) throw new Error("tema desconhecido");
  const guardada = ler("apostilas")[temaId];
  if (guardada && !refazer) return guardada.texto;
  const { texto } = await pedirModelo(
    "Você escreve resumos de estudo para vestibular (Fuvest, Enem, Provão Paulista), em português do Brasil, para um aluno que quer Direito na USP. Markdown simples: títulos curtos (##), tópicos, negrito só no essencial. Sem enrolação, sem emoji.",
    `Tema: ${t.nome} (${materiaPorId(t.materia)!.nome}).\nEstrutura: o essencial em tópicos; conceitos e nomes que caem; como costuma cair na Fuvest e no Enem; 3 pegadinhas comuns; um exemplo resolvido ou comentado. Até 700 palavras.`,
    { maxTokens: 3000 },
  );
  const limpo = texto.trim();
  if (!limpo) throw new Error("a apostila veio vazia");
  store.set("apostilas", { ...ler("apostilas"), [temaId]: { texto: limpo, em: Date.now() } });
  return limpo;
}

export interface Video { titulo: string; canal: string; url: string }

/** Confere um vídeo pelo oEmbed do YouTube (existe, é público): devolve título e canal de verdade. */
export async function conferirVideo(url: string, busca: typeof fetch = fetch): Promise<Video | null> {
  const m = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(url);
  if (!m) return null;
  const limpa = `https://www.youtube.com/watch?v=${m[1]}`;
  try {
    const r = await busca(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(limpa)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { title?: string; author_name?: string };
    return j.title ? { titulo: j.title, canal: j.author_name ?? "", url: limpa } : null;
  } catch { return null; }
}

/** Vídeos do tema: a pesquisa acha, o oEmbed confere (só fica o que existe), guarda por 30 dias. */
export async function videosDoTema(temaId: string, refazer = false): Promise<Video[]> {
  const t = temaPorId(temaId);
  if (!t) throw new Error("tema desconhecido");
  const g = ler("videos")[temaId];
  if (g && !refazer && Date.now() - g.em < 30 * DIA_MS && g.videos.length) return g.videos;
  const { texto } = await pedirModelo(
    "Você acha videoaulas no YouTube para vestibular. Pesquise e devolva só links reais de vídeos (youtube.com/watch?v=...) que você encontrou na busca, de canais de cursinho ou professores conhecidos.",
    `Videoaulas sobre "${t.nome}" (${materiaPorId(t.materia)!.nome}) para Fuvest/Enem. Responda só JSON: {"videos":["https://www.youtube.com/watch?v=..."]} com até 6 links.`,
    { buscar: true, maxTokens: 1200 },
  );
  const links = [...new Set([...(texto.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}/g) ?? [])])].slice(0, 8);
  const conferidos = (await Promise.all(links.map((l) => conferirVideo(l)))).filter((v): v is Video => !!v).slice(0, 5);
  store.set("videos", { ...ler("videos"), [temaId]: { videos: conferidos, em: Date.now() } });
  return conferidos;
}

/** A busca no YouTube do tema, para quando a pesquisa não achar (ou sem Gemini). */
export function buscaNoYoutube(temaId: string): string {
  const t = temaPorId(temaId);
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${t?.nome ?? temaId} ${materiaPorId(t?.materia ?? "")?.nome ?? ""} aula vestibular`)}`;
}

// ---------- redação ----------

export interface Correcao { nota: number; max: number; criterios: { nome: string; nota: number; max: number; comentario: string }[]; melhorar: string[]; resumo: string }

const CRITERIOS: Record<"fuvest" | "enem", { nome: string; max: number }[]> = {
  enem: [
    { nome: "Norma culta", max: 200 }, { nome: "Compreensão da proposta", max: 200 }, { nome: "Seleção e organização dos argumentos", max: 200 },
    { nome: "Coesão", max: 200 }, { nome: "Proposta de intervenção", max: 200 },
  ],
  fuvest: [
    { nome: "Tema e tipo de texto", max: 20 }, { nome: "Coerência e argumentação", max: 15 }, { nome: "Coesão e norma culta", max: 15 },
  ],
};

/** Confere a correção do modelo contra os critérios (notas dentro do máximo, soma recalculada). */
export function correcaoValida(bruto: unknown, prova: "fuvest" | "enem"): Correcao | null {
  const j = bruto as { criterios?: { nome?: string; nota?: number; comentario?: string }[]; melhorar?: unknown[]; resumo?: string } | null;
  if (!j || !Array.isArray(j.criterios)) return null;
  const crit = CRITERIOS[prova].map((c, i) => {
    const v = j.criterios![i] ?? {};
    let nota = Math.max(0, Math.min(c.max, Math.round(Number(v.nota) || 0)));
    if (prova === "enem") nota = Math.round(nota / 40) * 40; // o Enem dá 0, 40, 80, 120, 160 ou 200
    return { nome: c.nome, nota, max: c.max, comentario: String(v.comentario ?? "").trim().slice(0, 600) };
  });
  return {
    nota: crit.reduce((s, c) => s + c.nota, 0), max: crit.reduce((s, c) => s + c.max, 0), criterios: crit,
    melhorar: (Array.isArray(j.melhorar) ? j.melhorar : []).map((m) => String(m).trim()).filter(Boolean).slice(0, 5),
    resumo: String(j.resumo ?? "").trim().slice(0, 400),
  };
}

export async function corrigirRedacao(p: { texto?: string; imagem?: { mime: string; base64: string }; prova: "fuvest" | "enem"; tema?: string }): Promise<Correcao> {
  const texto = (p.texto ?? "").trim();
  if (!texto && !p.imagem) throw new Error("mande o texto ou a foto da redação");
  if (texto && texto.length < 300) throw new Error("a redação está curta demais para corrigir");
  const crit = CRITERIOS[p.prova].map((c) => `- ${c.nome} (0 a ${c.max})`).join("\n");
  const sistema = `Você corrige redações de vestibular como um corretor experiente da ${p.prova === "enem" ? "banca do Enem" : "Fuvest"}, com rigor e de forma construtiva, em português do Brasil. É uma estimativa, não a nota oficial.
Critérios:
${crit}
${p.imagem ? "A redação vem em foto de folha manuscrita: leia com cuidado; palavra ilegível não conta como erro." : ""}
Responda só JSON: {"criterios":[{"nome":"...","nota":0,"comentario":"o que está bom e o que falta, citando trechos"}],"melhorar":["ação concreta 1","ação 2","ação 3"],"resumo":"uma frase"} — os critérios na ordem acima.`;
  const { texto: bruto } = await pedirModelo(sistema, `${p.tema ? `Tema proposto: ${p.tema}\n\n` : ""}${texto || "(redação na foto)"}`, { imagem: p.imagem, json: true, maxTokens: 3000 });
  const c = correcaoValida(jsonDaResposta(bruto), p.prova);
  if (!c) throw new Error("não consegui ler a correção; tente de novo");
  store.set("redacoes", [...ler("redacoes"), { em: Date.now(), prova: p.prova, nota: c.nota, max: c.max, resumo: c.resumo }].slice(-30));
  marcarBloco("redacao", true);
  return c;
}

// ---------- pesquisa: leituras e datas ----------

/** Lista de leituras obrigatórias da Fuvest, pesquisada (com fontes). */
export async function atualizarLeituras(hoje = new Date()): Promise<Leituras> {
  const { texto, fontes } = await pedirModelo(
    "Você pesquisa no site oficial da Fuvest e em fontes confiáveis. Nunca invente obras: só o que a pesquisa mostrou.",
    `Hoje é ${hoje.toLocaleDateString("pt-BR")}. Quais são as obras de leitura obrigatória da Fuvest para o próximo vestibular (o que acontece no fim deste ano ou no próximo)? Responda só JSON: {"ano":"<ano do vestibular>","obras":[{"titulo":"...","autor":"..."}]}`,
    { buscar: true, maxTokens: 1500 },
  );
  const j = jsonDaResposta(texto) as { ano?: string; obras?: { titulo?: string; autor?: string }[] } | null;
  const lista = (j?.obras ?? []).map((o) => ({ titulo: String(o.titulo ?? "").trim(), autor: String(o.autor ?? "").trim() })).filter((o) => o.titulo)
    .map((o) => ({ id: o.titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40), ...o }));
  if (!lista.length) throw new Error("a pesquisa não achou a lista agora");
  const l: Leituras = { ano: String(j?.ano ?? "").slice(0, 10), lista, fontes: fontes.slice(0, 4), em: Date.now() };
  store.set("leituras", l);
  return l;
}

export function marcarLeitura(id: string, lida: boolean): string[] {
  const set = new Set(ler("lidas"));
  if (lida) set.add(id); else set.delete(id);
  const lidas = [...set];
  store.set("lidas", lidas);
  return lidas;
}

/** Datas das provas (Fuvest 1ª e 2ª fase, Enem, Provão Paulista), pesquisadas. */
export async function atualizarDatas(hoje = new Date()): Promise<Datas> {
  const { texto, fontes } = await pedirModelo(
    "Você pesquisa calendários oficiais de vestibular (Fuvest, Inep, Seduc-SP). Nunca invente datas: só as que a pesquisa confirmou; se não houver data oficial ainda, deixe de fora.",
    `Hoje é ${hoje.toLocaleDateString("pt-BR")}. Datas das próximas provas: Fuvest (1ª e 2ª fase), Enem (os dois dias) e Provão Paulista. Responda só JSON: {"provas":[{"prova":"Fuvest","fase":"1ª fase","data":"AAAA-MM-DD"}]}`,
    { buscar: true, maxTokens: 1500 },
  );
  const j = jsonDaResposta(texto) as { provas?: { prova?: string; fase?: string; data?: string }[] } | null;
  const lista = (j?.provas ?? []).map((p) => ({ prova: String(p.prova ?? "").trim(), fase: String(p.fase ?? "").trim(), data: String(p.data ?? "").trim() }))
    .filter((p) => p.prova && /^\d{4}-\d{2}-\d{2}$/.test(p.data));
  if (!lista.length) throw new Error("a pesquisa não achou datas oficiais agora");
  const d: Datas = { lista, fontes: fontes.slice(0, 4), em: Date.now() };
  store.set("datas", d);
  return d;
}

// ---------- estado ----------

export function marcarBloco(id: string, feito: boolean, hoje = new Date()): void {
  const dia = diaLocal(hoje);
  const f = ler("feitos");
  const set = new Set(f.dia === dia ? f.blocos : []);
  if (feito) set.add(id); else set.delete(id);
  store.set("feitos", { dia, blocos: [...set] });
}

export function leituraPendente(): string | undefined {
  const l = ler("leituras");
  const lidas = new Set(ler("lidas"));
  return l?.lista.find((o) => !lidas.has(o.id))?.titulo;
}

export function planoDeHoje(cartoesVencidos: number, hoje = new Date()): Bloco[] {
  return planoDoDia({
    temas: ler("temas"), erros: ler("erros").length, historico: ler("historico"), redacoes: ler("redacoes"),
    leituraPendente: leituraPendente(), feitos: ler("feitos"), cartoesVencidos, diasParaProva: diasAte(ler("datas"), hoje)?.dias ?? null,
  }, hoje);
}

export function estadoDoEstudo(cartoesVencidos: number, hoje = new Date()) {
  const temas = ler("temas");
  const leituras = ler("leituras");
  const lidas = new Set(ler("lidas"));
  const hist = ler("historico");
  return {
    plano: planoDeHoje(cartoesVencidos, hoje),
    proxima: diasAte(ler("datas"), hoje),
    datas: ler("datas"),
    materias: porMateria(temas),
    fracos: temasFracos(temas).slice(0, 8).map((f) => ({ ...f, nome: temaPorId(f.tema)!.nome, materia: materiaPorId(temaPorId(f.tema)!.materia)!.nome })),
    erros: ler("erros").length,
    ultimo: [...hist].reverse().find((h) => h.tipo === "mini" || h.tipo === "simulado") ?? null,
    historico: hist.slice(-10),
    redacoes: ler("redacoes").slice(-5),
    leituras: leituras ? { ano: leituras.ano, fontes: leituras.fontes, lista: leituras.lista.map((o) => ({ ...o, lida: lidas.has(o.id) })) } : null,
    cartoesVencidos,
  };
}

export function editalComDesempenho() {
  const temas = ler("temas");
  const apostilas = ler("apostilas");
  return MATERIAS.map((m) => ({
    id: m.id, nome: m.nome,
    temas: TEMAS.filter((t) => t.materia === m.id).map((t) => ({ id: t.id, nome: t.nome, ok: temas[t.id]?.ok ?? 0, n: temas[t.id]?.n ?? 0, apostila: !!apostilas[t.id] })),
  }));
}

/** Para a Ely: o desempenho em texto curto (plano, fracos, último simulado). */
export function fraseDoEstudo(cartoesVencidos: number, hoje = new Date()): string {
  const e = estadoDoEstudo(cartoesVencidos, hoje);
  const linhas: string[] = [];
  const pend = e.plano.filter((b) => !b.feito);
  linhas.push(pend.length ? `Plano de hoje: ${pend.map((b) => `${b.titulo}${b.essencial ? "" : " (extra)"}`).join("; ")}.` : "Plano de hoje: tudo feito.");
  const resp = e.materias.filter((m) => m.n);
  if (resp.length) linhas.push(`Acerto por matéria: ${resp.map((m) => `${m.nome} ${Math.round((m.ok / m.n) * 100)}% (${m.n})`).join(", ")}.`);
  else linhas.push("Ainda não respondeu nenhuma questão na aba Estudo.");
  if (e.fracos.length) linhas.push(`Temas mais fracos: ${e.fracos.slice(0, 4).map((f) => `${f.nome} ${Math.round(f.acc * 100)}%`).join(", ")}.`);
  if (e.ultimo) linhas.push(`Último simulado: ${e.ultimo.ok}/${e.ultimo.n} em ${new Date(e.ultimo.em).toLocaleDateString("pt-BR")}.`);
  if (e.erros) linhas.push(`${e.erros} questões no caderno de erros.`);
  if (e.proxima) linhas.push(`Próxima prova: ${e.proxima.prova} ${e.proxima.fase}, em ${e.proxima.dias} dias.`);
  return linhas.join("\n");
}

/** Para a Ely: N questões em texto (quiz no chat), guardadas no banco. */
export async function questoesEmTexto(p: { tema?: string; materia?: string; n?: number; prova?: ProvaId }): Promise<string> {
  const n = Math.max(1, Math.min(10, p.n ?? 5));
  let temas = p.tema ? [p.tema] : TEMAS.filter((t) => t.materia === p.materia).map((t) => t.id);
  if (!temas.length) temas = temasFracos(ler("temas")).map((f) => f.tema).slice(0, 3);
  if (!temas.length) temas = temasNovos(ler("temas")).slice(0, 3);
  const qs = await gerarQuestoes(embaralhar(temas).slice(0, 4), n, p.prova ?? "fuvest");
  if (!qs.length) throw new Error("não consegui gerar as questões agora");
  guardarNoBanco(qs);
  const L = "ABCDE";
  return `Questões no estilo ${nomeDaProva(p.prova ?? "fuvest")} (geradas, não oficiais). Faça uma por vez com ele e só revele a certa depois que ele responder:\n\n${qs.map((q, i) => `${i + 1}. [${temaPorId(q.tema)!.nome}] ${q.enunciado}\n${q.alternativas.map((a, j) => `${L[j]}) ${a}`).join("\n")}\nCerta: ${L[q.certa]}. ${q.explicacao}`).join("\n\n")}`;
}

/** Para testes: zera (e semeia) o estudo guardado. */
export function _zerarEstudo(semente: Partial<Dados> = {}): void { store.store = { ...VAZIO, ...semente }; }
