import { adicionarExercicio, adicionarSerie, anteriorDoExercicio, juntarAtivos, norm, semSeVer, versaoDe, type SerieAtiva, type TreinoAtivo, type Versao } from "../compartilhado/treinoAtivo";
import type { CopiaAcademia, SerieFalada, TipoSerie } from "./corpo";

/**
 * 21/12: o treino em andamento é um só para os dois aparelhos. Ele mora no PC (`corpo.json`) e no
 * celular; cada mudança sobe a versão (`rev`) e a mais alta vale. Quem terminou ou descartou deixa o
 * id em `encerrados`, para o outro aparelho largar a cópia dele. Aqui só as contas, puras.
 */

export interface EstadoAndamento { andamento: TreinoAtivo | null; encerrados: string[] }

const TIPOS: TipoSerie[] = ["aquecimento", "normal", "falha", "drop"];
const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);

/** Quantas mudanças foram de cada aparelho, se veio direito. Pura. */
export function limparVersao(x: unknown): Versao | undefined {
  const o = (x ?? {}) as Record<string, unknown>, c = num(o["c"], 0, 1e9), p = num(o["p"], 0, 1e9);
  return c !== null && p !== null ? { c, p } : undefined;
}

/** Confere o treino que veio de fora (a tela do PC ou o celular). Pura. */
export function limparAtivo(x: unknown): TreinoAtivo {
  const o = x as Record<string, unknown> | null;
  if (!o || typeof o !== "object") throw new Error("treino inválido");
  if (typeof o["id"] !== "string" || !/^[\w-]{4,40}$/.test(o["id"])) throw new Error("id inválido");
  const inicio = num(o["inicio"], 1, 8.64e15);
  if (!inicio) throw new Error("horário inválido");
  const vc = limparVersao(o["vc"]);
  const lista = Array.isArray(o["exercicios"]) ? o["exercicios"].slice(0, 30) : [];
  return {
    id: o["id"],
    ...(typeof o["treinoId"] === "string" && o["treinoId"] ? { treinoId: o["treinoId"].slice(0, 40) } : {}),
    nome: String(o["nome"] ?? "").trim().slice(0, 80) || "Treino",
    inicio, ultimaSerieEm: num(o["ultimaSerieEm"], 1, 8.64e15), descansoAte: num(o["descansoAte"], 1, 8.64e15), descansoTotal: num(o["descansoTotal"], 0, 3600) ?? 0,
    rev: num(o["rev"], 0, 1e9) ?? 0, ...(vc ? { vc } : {}),
    exercicios: lista.map((bruto) => {
      const e = bruto as Record<string, unknown>;
      const nome = String(e?.["nome"] ?? "").trim().slice(0, 80);
      if (!nome) throw new Error("exercício sem nome");
      const nota = typeof e["nota"] === "string" ? e["nota"].trim().slice(0, 200) : "";
      return {
        nome, ...(nota ? { nota } : {}), descansoS: num(e["descansoS"], 15, 600) ?? 90, ...(e["dupla"] === true ? { dupla: true } : {}),
        series: (Array.isArray(e["series"]) ? e["series"].slice(0, 20) : []).map((sb): SerieAtiva => {
          const s = sb as Record<string, unknown>;
          const reps = num(s?.["reps"], 0, 100);
          return { tipo: TIPOS.includes(s?.["tipo"] as TipoSerie) ? s["tipo"] as TipoSerie : "normal", kg: num(s?.["kg"], 0, 500), reps: reps === null ? null : Math.round(reps), feita: s?.["feita"] === true && !!reps };
        }),
      };
    }),
  };
}

const temSerie = (a: TreinoAtivo) => a.exercicios.some((e) => e.series.some((s) => s.feita));

/**
 * Junta o que está guardado com o que o outro lado mandou. Mesmo treino: a versão mais alta; se os dois
 * marcaram sem se ver (celular sem internet), as séries dos dois. Treino
 * diferente: fica o guardado (um por vez), a não ser que ele esteja sem nenhuma série e o novo já
 * tenha. Encerrado não volta. Pura.
 */
export function juntarAndamento(e: EstadoAndamento, veio: { treino?: TreinoAtivo | null; encerrou?: string }): EstadoAndamento {
  let { andamento, encerrados } = e;
  if (veio.encerrou) {
    if (!encerrados.includes(veio.encerrou)) encerrados = [...encerrados, veio.encerrou].slice(-20);
    if (andamento?.id === veio.encerrou) andamento = null;
  }
  const t = veio.treino;
  if (t && !encerrados.includes(t.id)) {
    if (!andamento) andamento = t;
    else if (andamento.id === t.id && semSeVer(versaoDe(andamento), versaoDe(t))) andamento = juntarAtivos(andamento, t);
    else if (andamento.id === t.id) { if ((t.rev ?? 0) > (andamento.rev ?? 0)) andamento = t; }
    else if (!temSerie(andamento) && temSerie(t)) andamento = t;
  }
  return { andamento, encerrados };
}

/**
 * "Supino 4x10 com 40" no meio do treino: marca as próximas séries dele (cria as que faltarem). Sem
 * dizer quantas, "peguei 45 no supino" é uma série e "terminei o supino" são todas as que restam. Pura.
 */
export function marcarFalado(a: TreinoAtivo, f: SerieFalada & { nome: string; repsFicha?: number; kgFicha?: number }, copia: CopiaAcademia | null, agora: number): { ativo: TreinoAtivo; series: number; reps: number; kg?: number } {
  let t = a;
  let ex = t.exercicios.findIndex((e) => norm(e.nome) === norm(f.nome));
  if (ex < 0) { t = adicionarExercicio(t, f.nome, copia); ex = t.exercicios.length - 1; }
  const faltam = () => t.exercicios[ex].series.map((s, i) => ({ s, i })).filter((x) => !x.s.feita && x.s.tipo !== "aquecimento");
  const quantas = Math.min(20, f.series ?? (f.reps !== undefined || f.kg !== undefined ? 1 : Math.max(1, faltam().length)));
  while (faltam().length < quantas && t.exercicios[ex].series.length < 20) t = adicionarSerie(t, ex);
  const alvo = faltam().slice(0, quantas).map((x) => x.i);
  const ant = anteriorDoExercicio(copia, f.nome);
  const reps = f.reps ?? ant[alvo[0]]?.reps ?? f.repsFicha ?? 10;
  const kg = f.kg ?? ant[alvo[0]]?.kg ?? f.kgFicha;
  const descansoS = t.exercicios[ex].descansoS;
  t = {
    ...t, ultimaSerieEm: agora, descansoAte: agora + descansoS * 1000, descansoTotal: descansoS,
    exercicios: t.exercicios.map((e, k) => (k !== ex ? e : { ...e, series: e.series.map((s, i) => (alvo.includes(i) ? { ...s, reps, kg: kg ?? null, feita: true } : s)) })),
  };
  return { ativo: t, series: alvo.length, reps, ...(kg !== undefined ? { kg } : {}) };
}
