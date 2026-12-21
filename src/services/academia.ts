import { acharExercicio, descreverRegistro, descreverSeries, estadoAcademia, exercicioDe, importarTreinos, listarRegistros, listarTreinos, recordeDe, registrarSeries, ultimoDoExercicio, ultimoDoTreino, type Exercicio, type ResultadoDoRegistro, type SerieFalada } from "./corpo";
import { jsonDaResposta, pedirModelo } from "./estudo";
import { acharHabito, diaDe } from "./habitos";

/**
 * Academia (20/12, Fase 4 do plano "app de todo dia"): o lado que fala e o que lê a ficha.
 * As contas e o armazenamento ficam em `corpo.ts` (puras, testáveis); aqui ficam o modelo (ficha por
 * foto ou texto) e as frases da Ely. Dado pessoal: tudo no corpo.json do userData.
 */

export interface TreinoDaFicha { nome: string; exercicios: Exercicio[] }

const PROMPT_FICHA = `Você lê a ficha de treino de academia de uma pessoa (foto ou texto) e devolve os treinos em JSON.
Regras:
- Um treino por divisão da ficha (A, B, C… ou "Peito e tríceps", "Costas e bíceps"…), na ordem em que aparecem.
- Para cada exercício: o nome como está na ficha (corrija só a grafia), séries, repetições (texto, ex. "10", "8–12", "até a falha"), carga se houver (ex. "40 kg") e observação curta se houver (ex. "drop-set", "cadência 3s").
- Aquecimento: só se a ficha disser (número de séries de aquecimento).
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
      return n ? [exercicioDe(n, { series: int(o.series, 10), reps: txt(o.reps, 12)?.replace(/-/g, "–"), carga: txt(o.carga, 20), obs: txt(o.obs, 120), aquecimento: int(o.aquecimento, 5) })] : [];
    });
    return exercicios.length ? [{ nome, exercicios }] : [];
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

/** Troca a ficha pela conferida; o treino de mesmo nome mantém o id (e o histórico ligado a ele). */
export function salvarFicha(treinos: TreinoDaFicha[]): void {
  const antigos = listarTreinos();
  const lista = fichaValida({ treinos });
  if (!lista.length) throw new Error("ficha vazia");
  importarTreinos(lista.map((t) => ({ id: antigos.find((a) => a.nome.toLowerCase() === t.nome.toLowerCase())?.id, nome: t.nome, exercicios: t.exercicios })));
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

export function registrarFalado(series: SerieFalada[]): string {
  if (!listarTreinos().length && !series.length) return "Não entendi as séries. Fala assim: \"supino 4x10 com 40\".";
  return fraseDoRegistro(registrarSeries(series));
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
