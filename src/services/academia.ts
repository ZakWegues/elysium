import { cancelarTimer, criarTimer } from "./timers";
/** O nome do timer do descanso (o aviso sai "Acabou o timer do descanso"). */
export const NOME_DESCANSO = "descanso";
import { acharExercicio, descreverRegistro, descreverSeries, editarFichaSalvando, estadoAcademia, exercicioDe, guardarFichaAnterior, importarTreinos, iniciarSessao, listarRegistros, listarTreinos, recordeDe, registrarSeries, sessaoAtual, terminarSessao, ultimoDoExercicio, ultimoDoTreino, voltarFichaAnterior, type EdicaoDaFicha, type Exercicio, type ResultadoDoRegistro, type ResumoDoTreino, type SerieFalada } from "./corpo";
import { jsonDaResposta, pedirModelo } from "./estudo";
import { acharHabito, diaDe } from "./habitos";

/**
 * Academia (20/12, Fase 4 do plano "app de todo dia"): o lado que fala e o que lê a ficha.
 * As contas e o armazenamento ficam em `corpo.ts` (puras, testáveis); aqui ficam o modelo (ficha por
 * foto ou texto) e as frases da Ely. Dado pessoal: tudo no corpo.json do userData.
 */

export interface TreinoDaFicha { /** 21/12: o da ficha editada na tela (renomear não perde o histórico). */ id?: string; nome: string; exercicios: Exercicio[] }

const PROMPT_FICHA = `Você lê a ficha de treino de academia de uma pessoa (foto ou texto) e devolve os treinos em JSON.
Regras:
- Um treino por divisão da ficha (A, B, C… ou "Peito e tríceps", "Costas e bíceps"…), na ordem em que aparecem.
- Para cada exercício: o nome como está na ficha (corrija só a grafia), séries, repetições (texto, ex. "10", "8–12", "até a falha"), carga se houver (ex. "40 kg") e observação curta se houver (ex. "drop-set", "cadência 3s").
- Aquecimento: só se a ficha disser (número de séries de aquecimento).
- Descanso entre séries, se a ficha disser, em segundos no campo "descanso" (ex. 2 min → 120).
- Não invente exercício nem número que não está na ficha; sem séries escritas, deixe series de fora.
Responda só JSON: {"treinos":[{"nome":"Treino A","exercicios":[{"nome":"...","series":3,"reps":"10","carga":"40 kg","obs":"...","aquecimento":0}]}]}`;

/** O JSON do modelo vira treinos válidos (o que não fecha cai fora). Pura. */
export function fichaValida(bruto: unknown): TreinoDaFicha[] {
  const lista = (bruto as { treinos?: unknown })?.treinos;
  if (!Array.isArray(lista)) return [];
  const int = (v: unknown, ate: number) => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= ate ? n : undefined; };
  const txt = (v: unknown, ate: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, ate) : typeof v === "number" ? String(v) : undefined);
  return lista.slice(0, 14).flatMap((t) => {
    const nome = txt((t as { nome?: unknown }).nome, 40);
    const exs = (t as { exercicios?: unknown }).exercicios;
    if (!nome || !Array.isArray(exs)) return [];
    const exercicios = exs.slice(0, 30).flatMap((e) => {
      const o = e as Record<string, unknown>;
      const n = txt(o.nome, 80);
      const descanso = int(o.descanso, 600);
      return n ? [exercicioDe(n, { tipo: o.tipo === "composto" || o.tipo === "isolador" ? o.tipo : undefined, series: int(o.series, 10), reps: txt(o.reps, 12)?.replace(/-/g, "–"), carga: txt(o.carga, 20), obs: txt(o.obs, 120), aquecimento: int(o.aquecimento, 5), descanso: descanso && descanso >= 15 ? descanso : undefined, dupla: o.dupla === true || undefined })] : [];
    });
    const id = (t as { id?: unknown }).id;
    return exercicios.length ? [{ ...(typeof id === "string" && /^[a-f0-9]{6,20}$/.test(id) ? { id } : {}), nome, exercicios }] : [];
  });
}

/** Lê a ficha (foto ou texto) e devolve os treinos para ele conferir. Não grava. */
export async function lerFicha(o: { texto?: string; imagem?: { mime: string; base64: string } }): Promise<TreinoDaFicha[]> {
  if (!o.texto?.trim() && !o.imagem) throw new Error("mande a foto ou o texto da ficha");
  const { texto } = await pedirModelo(PROMPT_FICHA, o.texto?.trim() ? `A ficha:\n${o.texto.trim().slice(0, 6000)}` : "A ficha está na foto.", { imagem: o.imagem, json: true, maxTokens: 6000 });
  const treinos = fichaValida(jsonDaResposta(texto));
  if (!treinos.length) throw new Error("não consegui ler treinos nessa ficha");
  return treinos;
}

type Item = { nome: string } & Record<string, unknown>;
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Três listas com nome: o que o celular mudou em relação à `base` entra por cima do que está aqui. Pura. */
function juntarLista<T extends Item>(base: T[], aqui: T[], veio: T[], chave: (x: T) => string, juntar: (b: T, a: T, v: T) => T): T[] {
  // O mesmo nome duas vezes no treino são dois: o segundo ganha um número.
  const de = (xs: T[]) => {
    const m = new Map<string, T>();
    for (const x of xs) { let k = chave(x); while (m.has(k)) k += "+"; m.set(k, x); }
    return m;
  };
  const b = de(base), a = de(aqui), v = de(veio);
  const ordemMudou = !igual([...b.keys()].filter((k) => v.has(k)), [...v.keys()].filter((k) => b.has(k)));
  const ordem = ordemMudou ? [...v.keys(), ...a.keys()] : [...a.keys(), ...v.keys()];
  return [...new Set(ordem)].flatMap((k) => {
    const nb = b.get(k), na = a.get(k), nv = v.get(k);
    if (na && nv) return [nb ? juntar(nb, na, nv) : nv];
    // Só um lado tem: é novo, ou o outro tirou. Tirado de um lado e mexido no outro: fica.
    const sobrou = (na ?? nv)!;
    return nb && igual(nb, sobrou) ? [] : [sobrou];
  });
}

/**
 * 26/12: a ficha mudou no celular sem internet e aqui também. `base` é a que o celular tinha: só o que
 * ele mudou entra, exercício por exercício e campo por campo. Pura.
 */
export function juntarFicha(base: TreinoDaFicha[], aqui: TreinoDaFicha[], veio: TreinoDaFicha[]): TreinoDaFicha[] {
  const campos = <T extends object>(b: T, a: T, v: T): T => {
    const r = { ...a } as Record<string, unknown>, rb = b as Record<string, unknown>, rv = v as Record<string, unknown>;
    for (const k of new Set([...Object.keys(rb), ...Object.keys(rv)])) if (!igual(rb[k], rv[k])) { if (rv[k] === undefined) delete r[k]; else r[k] = rv[k]; }
    return r as T;
  };
  const doExercicio = (e: Item) => e.nome.toLowerCase();
  // Treino novo se acha pelo nome: o de cá já ganhou id e o que chegou ainda não tem.
  const deAntes = new Set(base.map((t) => t.id));
  const doTreino = (t: Item) => (deAntes.has(t.id as string) && t.id ? String(t.id) : t.nome.toLowerCase());
  return juntarLista(base as unknown as Item[], aqui as unknown as Item[], veio as unknown as Item[], doTreino, (b, a, v) => {
    const [bt, at, vt] = [b, a, v] as unknown as TreinoDaFicha[];
    const exercicios = juntarLista(bt!.exercicios as unknown as Item[], at!.exercicios as unknown as Item[], vt!.exercicios as unknown as Item[], doExercicio, campos);
    return { ...a, nome: bt!.nome === vt!.nome ? at!.nome : vt!.nome, exercicios };
  }) as unknown as TreinoDaFicha[];
}

/**
 * Troca a ficha; o treino com o id de antes, ou de mesmo nome, mantém o id (e o histórico ligado a ele).
 * Com `base` (a ficha que quem editou estava vendo), o que mudou aqui enquanto isso fica.
 */
export function salvarFicha(treinos: TreinoDaFicha[], base?: TreinoDaFicha[]): void {
  const antigos = listarTreinos();
  let lista = fichaValida({ treinos });
  const deAntes = base ? fichaValida({ treinos: base }) : [];
  if (lista.length && deAntes.length) lista = juntarFicha(deAntes, fichaValida({ treinos: antigos }), lista).filter((t) => t.exercicios.length);
  if (!lista.length) throw new Error("ficha vazia");
  guardarFichaAnterior();
  const usados = new Set(lista.map((t) => t.id).filter(Boolean));
  importarTreinos(lista.map((t) => ({ id: t.id ?? antigos.find((a) => !usados.has(a.id) && a.nome.toLowerCase() === t.nome.toLowerCase())?.id, nome: t.nome, exercicios: t.exercicios })));
}

// ── falas ──────────────────────────────────────────────────────────────────

/** "Anotado: supino reto 4×10 com 40 kg. Recorde no supino: 42 kg (antes 40). Treino A marcado." Pura. */
export function fraseDoRegistro(r: ResultadoDoRegistro): string {
  const linhas = r.registros.map((x) => `${x.exercicio} ${descreverRegistro(x)}`);
  const partes = [`Anotado: ${linhas.join("; ")}.`];
  for (const rec of r.recordes) partes.push(`Recorde no ${rec.exercicio}: ${String(rec.kg).replace(".", ",")} kg (antes ${String(rec.antes).replace(".", ",")}).`);
  if (r.marcou) partes.push(`${r.marcou} marcado como feito.`);
  return partes.join(" ");
}

/**
 * O descanso da sessão vira um timer de verdade (o mesmo dos timers: avisa no PC e no celular, aparece
 * na ilha). Um só por vez: a série nova, o "pular" e o "+30 s" trocam o que estava correndo.
 */
export function sincronizarDescanso(soCancelar = false): void {
  for (let i = 0; i < 5 && cancelarTimer(NOME_DESCANSO); i++) { /* tira os que sobraram */ }
  if (soCancelar) return;
  const s = sessaoAtual();
  const falta = s?.descansoAte ? s.descansoAte - Date.now() : 0;
  if (falta > 1000) criarTimer(falta, NOME_DESCANSO);
}

export function registrarFalado(series: SerieFalada[]): string {
  if (!series.length) return "Não entendi as séries. Fala assim: \"supino 4x10 com 40\".";
  const r = registrarSeries(series);
  sincronizarDescanso();
  const s = sessaoAtual();
  const descanso = s?.descansoAte ? Math.round((s.descansoAte - Date.now()) / 1000) : 0;
  return `${fraseDoRegistro(r)}${descanso > 0 ? ` Descanso de ${descanso >= 60 ? `${Math.floor(descanso / 60)}:${String(descanso % 60).padStart(2, "0")}` : `${descanso} s`} correndo.` : ""}`;
}

/** "Bora: Treino A — Peito e bíceps, 5 exercícios. Começa pelo Supino Sentado (34 kg)." */
export function iniciarFalado(nome?: string): string {
  const jaAberta = sessaoAtual();
  const s = iniciarSessao(nome);
  const e = estadoAcademia();
  const primeiro = e.exercicios[0];
  if (jaAberta) return `O ${e.sessao?.nome ?? "treino"} já está rolando desde as ${new Date(s.inicio).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`;
  return `Bora: ${e.sessao?.nome ?? "treino"}, ${e.exercicios.length} exercício${e.exercicios.length === 1 ? "" : "s"}. O cronômetro está correndo e o descanso liga sozinho a cada série.${primeiro ? ` Começa pelo ${primeiro.nome} (${primeiro.series}×${primeiro.reps}${primeiro.sugestao ? `, tenta ${String(primeiro.sugestao).replace(".", ",")} kg` : primeiro.carga ? `, ${primeiro.carga}` : ""}).` : ""}`;
}

/** O resumo do treino que acabou, em uma ou duas frases. Pura. */
export function fraseDoResumo(r: ResumoDoTreino): string {
  const partes = [`${r.treino} fechado: ${r.minutos} min, ${r.series} série${r.series === 1 ? "" : "s"} em ${r.exercicios} exercício${r.exercicios === 1 ? "" : "s"}`];
  if (r.volume) partes[0] += `, ${r.volume.toLocaleString("pt-BR")} kg de volume`;
  partes[0] += ".";
  if (r.volumeAntes && r.volume) {
    const d = Math.round(((r.volume - r.volumeAntes) / r.volumeAntes) * 100);
    partes.push(d > 0 ? `${d}% a mais que da última vez.` : d < 0 ? `${-d}% a menos que da última vez.` : "Igual à última vez.");
  }
  if (r.recordes.length) partes.push(`Recorde${r.recordes.length > 1 ? "s" : ""}: ${r.recordes.map((x) => `${x.exercicio} ${String(x.kg).replace(".", ",")} kg`).join(", ")}.`);
  return partes.join(" ");
}

export function terminarFalado(): string | null {
  const r = terminarSessao();
  sincronizarDescanso();
  return r ? fraseDoResumo(r) : null;
}

export function editarFichaFalado(op: EdicaoDaFicha): string {
  try { return `${editarFichaSalvando(op)} (Se não era isso: "volta a ficha de antes".)`; } catch (e) { return `Não mudei: ${(e as Error).message}.`; }
}

export function voltarFichaFalado(): string {
  const f = voltarFichaAnterior();
  return f ? `Voltei a ficha de antes: ${f.map((t) => t.nome).join(", ")}.` : "Não tenho uma ficha anterior guardada.";
}

/**
 * O histórico pedido: de um exercício (recorde e última vez) ou de um treino (o que fez da última
 * vez). Sem nada: o treino da vez com o que fez da última vez em cada exercício.
 */
export function historicoFalado(o: { exercicio?: string; treino?: string } = {}): string {
  const treinos = listarTreinos();
  const registros = listarRegistros();
  const hoje = diaDe(new Date());
  if (!registros.length) return "Ainda não há nada anotado da academia. Fala o que fez, tipo \"supino 4x10 com 40\", que eu guardo.";
  const quando = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
  if (o.exercicio) {
    const nome = acharExercicio(treinos, o.exercicio)?.exercicio.nome ?? o.exercicio;
    const rec = recordeDe(registros, nome);
    const ult = ultimoDoExercicio(registros, nome, hoje + "~");
    if (!ult) return `Não achei registro de ${o.exercicio}.`;
    return `${nome}: da última vez (${quando(ult.data)}) ${descreverRegistro(ult)}.${rec?.kg !== undefined ? ` Recorde: ${String(rec.kg).replace(".", ",")} kg (${quando(rec.data)}).` : ""}`;
  }
  // "treino A" acha "Treino A — Peito e bíceps"; só a letra ("A") acha pelo começo do nome.
  const letra = o.treino?.trim().replace(/^treino\s+/i, "").toLowerCase();
  const alvo = o.treino ? acharHabito(treinos, o.treino) ?? treinos.find((t) => t.nome.toLowerCase().replace(/^treino\s+/, "").startsWith(`${letra} `) || t.nome.toLowerCase().replace(/^treino\s+/, "") === letra) : estadoAcademia().vez?.treino;
  if (!alvo) return o.treino ? `Não achei o ${o.treino}. Os seus: ${treinos.map((t) => t.nome).join(", ")}.` : "Ainda não tenho seus treinos cadastrados.";
  const ult = ultimoDoTreino(registros, alvo.id, hoje + "~");
  if (!ult) return `Ainda não há registro do ${alvo.nome}. Os exercícios: ${alvo.exercicios.map((e) => `${e.nome} (${descreverSeries(e)}${e.carga ? `, ${e.carga}` : ""})`).join("; ")}.`;
  return `${alvo.nome}, da última vez (${quando(ult.data)}): ${ult.registros.map((r) => `${r.exercicio} ${descreverRegistro(r)}`).join("; ")}.`;
}
