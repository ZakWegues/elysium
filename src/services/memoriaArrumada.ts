import Store from "electron-store";
import { callChat } from "./llm";
import { listFacts, MEMORY_MAX_TEXT_LENGTH, type MemoryFact } from "./memoryStore";
import { semAcento } from "./texto";

/**
 * Memória que se arruma (10/12): uma vez por dia, de madrugada e com o PC parado, a Ely junta
 * lembranças repetidas ou que mudaram ("mora em X" + "mudou para Y" → uma só). Nunca apaga sem
 * juntar, guarda a lista de antes e o "A Ely notou" mostra "Desfazer" por 2 dias.
 */
export interface Juncao { ids: string[]; texto: string }
interface Copia { em: number; facts: MemoryFact[]; juntou: number }

const store = new Store<{ ultimaEm: number; copia: Copia | null }>({ name: "memoria-arrumada", defaults: { ultimaEm: 0, copia: null } });
const DIA_MS = 86_400_000;
export const VALIDADE_DESFAZER_MS = 2 * DIA_MS;

/** De madrugada (2h–6h), 20 min sem mexer, fora de jogo, uma vez a cada ~20 h. Pura. */
export function horaDeArrumar(agora: Date, ociosoMin: number, emJogo: boolean, ultimaEm: number): boolean {
  const h = agora.getHours();
  return h >= 2 && h < 6 && ociosoMin >= 20 && !emJogo && agora.getTime() - ultimaEm > 20 * 3_600_000;
}

export function promptDeArrumar(fatos: MemoryFact[]): string {
  return [
    "Estas são lembranças que uma assistente guarda sobre o dono. Ache só as que dizem a MESMA coisa ou que se atualizam (a mais nova vale).",
    'Responda só JSON: {"juntar":[{"ids":["id1","id2"],"texto":"a lembrança junta, curta, em português"}]}. Nada para juntar: {"juntar":[]}.',
    "Nunca junte coisas diferentes, nunca invente nada que não esteja nelas, nunca descarte informação que só uma delas tem.",
    "",
    ...fatos.map((f) => `${f.id}: ${f.text}`),
  ].join("\n");
}

/** Valida a resposta: ids que existem, cada id numa junção só, ≥ 2 por junção, texto curto. Pura. */
export function lerJuncoes(texto: string, fatos: MemoryFact[]): Juncao[] {
  let j: unknown;
  try { j = JSON.parse(texto.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return []; }
  const lista = (j as { juntar?: unknown })?.juntar;
  if (!Array.isArray(lista)) return [];
  const existem = new Set(fatos.map((f) => f.id)), usados = new Set<string>();
  const saida: Juncao[] = [];
  for (const x of lista as { ids?: unknown; texto?: unknown }[]) {
    const ids = Array.isArray(x?.ids) ? [...new Set(x.ids.filter((i): i is string => typeof i === "string" && existem.has(i) && !usados.has(i)))] : [];
    const t = typeof x?.texto === "string" ? x.texto.trim().slice(0, MEMORY_MAX_TEXT_LENGTH) : "";
    if (ids.length < 2 || t.length < 4) continue;
    ids.forEach((i) => usados.add(i));
    saida.push({ ids, texto: t });
  }
  return saida;
}

/** Aplica: cada junção vira um fato no lugar do mais antigo dela (mesma data). Pura. */
export function aplicarJuncoes(fatos: MemoryFact[], juncoes: Juncao[]): MemoryFact[] {
  const fora = new Set<string>(), troca = new Map<string, string>();
  for (const j of juncoes) {
    const doGrupo = fatos.filter((f) => j.ids.includes(f.id)).sort((a, b) => a.createdAt - b.createdAt);
    troca.set(doGrupo[0].id, j.texto);
    doGrupo.slice(1).forEach((f) => fora.add(f.id));
  }
  return fatos.filter((f) => !fora.has(f.id)).map((f) => (troca.has(f.id) ? { ...f, text: troca.get(f.id)! } : f));
}

/** Roda a arrumação. Devolve quantas lembranças saíram (0 = nada mudou). */
export async function arrumarMemoria(gravar: (fatos: MemoryFact[]) => void, agora = Date.now()): Promise<number> {
  store.set("ultimaEm", agora);
  const fatos = listFacts();
  if (fatos.length < 4) return 0;
  const resposta = await callChat({ provider: "ollama", model: "", fundo: true, json: true, temperature: 0, maxTokens: 1500, messages: [{ role: "user", content: promptDeArrumar(fatos) }] });
  const juncoes = lerJuncoes(resposta, fatos);
  if (!juncoes.length) return 0;
  const novos = aplicarJuncoes(fatos, juncoes);
  const juntou = fatos.length - novos.length;
  store.set("copia", { em: agora, facts: fatos, juntou });
  gravar(novos);
  console.log(`[memoria] arrumei: ${juntou} lembranças juntadas em ${juncoes.length}`);
  return juntou;
}

export function ultimaArrumacaoEm(): number { return store.get("ultimaEm"); }

/** Para o "A Ely notou": a última arrumação, enquanto dá para desfazer. */
export function ultimaArrumacao(agora = Date.now()): { em: number; juntou: number } | null {
  const c = store.get("copia");
  return c && agora - c.em < VALIDADE_DESFAZER_MS ? { em: c.em, juntou: c.juntou } : null;
}

export function ehDesfazerArrumacao(texto: string): boolean {
  return /^desfaz(?:er)? a arrumacao da memoria$/.test(semAcento(texto).trim().replace(/[.!]+$/, ""));
}

/** Volta à lista de antes (o que entrou depois da arrumação fica). */
export function desfazerArrumacao(gravar: (fatos: MemoryFact[]) => void, agora = Date.now()): string {
  const c = store.get("copia");
  if (!c || agora - c.em > VALIDADE_DESFAZER_MS) return "Não tenho arrumação recente para desfazer.";
  const depois = listFacts().filter((f) => f.createdAt > c.em);
  gravar([...c.facts, ...depois]);
  store.set("copia", null);
  return "Pronto, voltei as lembranças como estavam.";
}
