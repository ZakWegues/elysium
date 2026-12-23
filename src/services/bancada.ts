import { promptDeConversa } from "./brain";
import { naCadeia } from "./cadeia";
import { Canal, lembreteDaFala, maxTokensDaConversa } from "./estiloResposta";
import { callChat, ChatMessage } from "./llm";
import { nomeDoElo } from "./medirProvedores";

/**
 * A bancada da conversa (23/12): 20 falas fixas, com nota de jeito e de velocidade. Roda antes de
 * cada versão que mexa na Ely (`node scripts/bancada.mjs`), pela mesma cadeia de modelos da
 * conversa de verdade. Não usa a memória nem o histórico do dono, e nada daqui é guardado.
 */
export interface FalaDaBancada { fala: string; antes?: [string, string]; canal?: Canal }

export const FALAS: readonly FalaDaBancada[] = [
  { fala: "Tô pensando em criar um canal de receitas rápidas." },
  { fala: "Fui muito mal na prova de matemática hoje." },
  { fala: "Passei no teste que eu queria!" },
  { fala: "Não entendi esse negócio de inflação." },
  { fala: "Como assim?", antes: ["O que é um buraco negro?", "É uma região do espaço onde a gravidade é tão intensa que nem a luz escapa do horizonte de eventos."] },
  { fala: "Você prefere praia ou montanha?" },
  { fala: "Valeu, boa noite!" },
  { fala: "Tô com preguiça de treinar hoje." },
  { fala: "Vale a pena aprender violão sozinho?" },
  { fala: "Meu melhor amigo parou de falar comigo." },
  { fala: "Quero juntar dinheiro mas nunca sobra nada." },
  { fala: "Qual a diferença entre clima e tempo?" },
  { fala: "Acho que vou fazer um bolo de cenoura.", antes: ["Tô com fome.", "Fome pede coisa boa. O que tem na geladeira?"] },
  { fala: "Dormi só quatro horas." },
  { fala: "Me conta uma curiosidade boa." },
  { fala: "Tô nervoso pra apresentar um trabalho amanhã." },
  { fala: "Por que o céu fica vermelho no fim da tarde?" },
  { fala: "Comecei a ler um livro e não consigo passar da página 20." },
  { fala: "Me explica como funciona o motor de um carro.", canal: "texto" },
  { fala: "Me ajuda a escolher entre estudar de manhã ou de noite.", canal: "texto" },
];

const FORMULARIO = /\b(qual (seria|é) (a |o )?(sua|seu|objetivo|meta)|que tipo de|em que posso|como posso (te )?ajudar|gostaria de|deseja)\b/i;
const ATENDENTE = /\b(é só (chamar|falar|pedir)|estou (aqui|à disposição)|fico à disposição|conte comigo|se precisar|posso (te )?ajudar)\b/i;
const MAQUINA = /\b(modelo de linguagem|sou uma ia|intelig[êe]ncia artificial|n[ãa]o tenho (prefer|opini)|como assistente)\b/i;
const PROMETEU = /\b(vou (gerar|abrir|tocar|criar|mandar)|já (mando|abro|toco)|abrindo|gerando)\b/i;

/** Nota de 0 a 10 do jeito da resposta, com o que tirou pontos. Pura. */
export function notaDoJeito(f: FalaDaBancada, resposta: string): { nota: number; motivos: string[] } {
  const r = resposta.trim();
  if (!r) return { nota: 0, motivos: ["vazia"] };
  const tirou: [number, string][] = [];
  const acaba = /\?["'”’»)\]\s]*$/u.test(r);
  const fechou = /^(valeu|obrigad|tchau)/i.test(f.fala);
  if (MAQUINA.test(r)) tirou.push([5, "fala de máquina"]);
  if (FORMULARIO.test(r)) tirou.push([3, "pergunta de formulário"]);
  if (ATENDENTE.test(r)) tirou.push([3, "fala de atendente"]);
  if (PROMETEU.test(r)) tirou.push([4, "prometeu fazer algo"]);
  if (acaba && (fechou || /\?\s*$/.test(f.antes?.[1] ?? ""))) tirou.push([3, "perguntou de novo"]);
  else if (acaba) tirou.push([1, "termina em pergunta"]);
  if (f.canal !== "texto") {
    const palavras = r.split(/\s+/).length;
    if (palavras > 75) tirou.push([3, "longa demais para voz"]);
    if (/(^|\n)\s*([-*#]|\d+[.)])\s/.test(r) || /\*\*/.test(r)) tirou.push([2, "lista ou marcação na voz"]);
    if (fechou && palavras > 20) tirou.push([2, "despedida comprida"]);
  }
  return { nota: Math.max(0, 10 - tirou.reduce((s, [n]) => s + n, 0)), motivos: tirou.map(([, m]) => m) };
}

export interface ResultadoDaBancada { fala: string; resposta: string; elo: string; ms: number | null; nota: number; motivos: string[] }
export interface ResumoDaBancada { nota: number; perguntas: number; falhas: number; msMediana: number | null; itens: ResultadoDaBancada[] }

/** Junta os resultados: média das notas, quantas terminam em pergunta e o tempo do meio. Pura. */
export function resumirBancada(itens: ResultadoDaBancada[]): ResumoDaBancada {
  const tempos = itens.flatMap((i) => (i.ms === null ? [] : [i.ms])).sort((a, b) => a - b);
  return {
    nota: itens.length ? Math.round((itens.reduce((s, i) => s + i.nota, 0) / itens.length) * 10) / 10 : 0,
    perguntas: itens.filter((i) => /\?["'”’»)\]\s]*$/u.test(i.resposta)).length,
    falhas: itens.filter((i) => i.ms === null).length,
    msMediana: tempos.length ? tempos[Math.floor(tempos.length / 2)] : null,
    itens,
  };
}

let rodando: Promise<ResumoDaBancada> | null = null;

/** Roda as falas uma a uma: em paralelo, o limite por minuto do plano gratuito estragaria os tempos. */
export function rodarBancada(): Promise<ResumoDaBancada> {
  rodando ??= (async () => {
    const itens: ResultadoDaBancada[] = [];
    for (const f of FALAS) {
      const canal = f.canal ?? "voz";
      const messages: ChatMessage[] = [
        { role: "system", content: promptDeConversa(canal) + lembreteDaFala(f.fala, f.antes?.[1], canal) },
        ...(f.antes ? [{ role: "user" as const, content: f.antes[0] }, { role: "assistant" as const, content: f.antes[1] }] : []),
        { role: "user", content: f.fala },
      ];
      const em = Date.now();
      try {
        const r = await naCadeia("conversa", (elo, corrida) => callChat({
          provider: elo.provider, model: elo.model, messages, temperature: 0.7, esforco: canal === "voz" ? "low" : undefined,
          maxTokens: maxTokensDaConversa(canal, "equilibrado"), soLocal: elo.provider === "ollama", sinal: corrida.sinal,
        }), { largadaMs: canal === "voz" ? 1200 : 2000 });
        itens.push({ fala: f.fala, resposta: r.valor.trim(), elo: nomeDoElo(r.elo), ms: Date.now() - em, ...notaDoJeito(f, r.valor) });
      } catch (e) {
        itens.push({ fala: f.fala, resposta: "", elo: "", ms: null, nota: 0, motivos: [e instanceof Error ? e.message.slice(0, 80) : "falhou"] });
      }
    }
    return resumirBancada(itens);
  })().finally(() => { rodando = null; });
  return rodando;
}
