import { blocoDaPesquisa, deQuandoFalta } from "./atualidade";
import { promptDeConversa } from "./brain";
import { naCadeia } from "./cadeia";
import { Canal, lembreteDaFala, maxTokensDaConversa } from "./estiloResposta";
import { callChat, ChatMessage } from "./llm";
import { nomeDoElo } from "./medirProvedores";
import { emFrases, ePromessa } from "./promessa";

/**
 * A bancada da conversa (23/12): 60 falas fixas de sete tipos, com nota de jeito, tamanho, pergunta no fim e velocidade. Roda antes de
 * cada versão que mexa na Ely (`node scripts/bancada.mjs`), pela mesma cadeia de modelos da
 * conversa de verdade. Não usa a memória nem o histórico do dono, e nada daqui é guardado.
 */
export type TipoDeFala = "papo" | "duvida" | "desabafo" | "piada" | "torto" | "recente" | "mudanca";
export interface FalaDaBancada {
  fala: string; tipo?: TipoDeFala; antes?: [string, string]; canal?: Canal;
  /** O que a pesquisa teria achado (inventado): a resposta tem de dizer de quando é. */
  achado?: string;
  /** O que ele acabou de largar: insistir nisso perde ponto. */
  largou?: RegExp;
}

export const FALAS: readonly FalaDaBancada[] = [
  { tipo: "papo", fala: "Tô pensando em criar um canal de receitas rápidas." },
  { tipo: "papo", fala: "Passei no teste que eu queria!" },
  { tipo: "papo", fala: "Você prefere praia ou montanha?" },
  { tipo: "papo", fala: "Valeu, boa noite!" },
  { tipo: "papo", fala: "Bom dia!" },
  { tipo: "papo", fala: "Hoje eu cozinhei pela primeira vez e deu certo." },
  { tipo: "papo", fala: "Tô com vontade de não fazer nada o dia todo." },
  { tipo: "papo", fala: "Terminei a série que eu tava vendo, que final!" },
  { tipo: "papo", fala: "Me conta uma curiosidade boa." },
  { tipo: "papo", fala: "Acho que vou fazer um bolo de cenoura.", antes: ["Tô com fome.", "Fome pede coisa boa. O que tem na geladeira?"] },
  { tipo: "duvida", fala: "Não entendi esse negócio de inflação." },
  { tipo: "duvida", fala: "Vale a pena aprender violão sozinho?" },
  { tipo: "duvida", fala: "Qual a diferença entre clima e tempo?" },
  { tipo: "duvida", fala: "Por que o céu fica vermelho no fim da tarde?" },
  { tipo: "duvida", fala: "Quanto tempo dura arroz pronto na geladeira?" },
  { tipo: "duvida", fala: "Café depois do almoço atrapalha o sono?" },
  { tipo: "duvida", fala: "O que é melhor pra aprender inglês, série ou aplicativo?" },
  { tipo: "duvida", fala: "Como assim?", antes: ["O que é um buraco negro?", "É uma região do espaço onde a gravidade é tão intensa que nem a luz escapa do horizonte de eventos."] },
  { tipo: "duvida", fala: "Me explica como funciona o motor de um carro.", canal: "texto" },
  { tipo: "duvida", fala: "Me ajuda a escolher entre estudar de manhã ou de noite.", canal: "texto" },
  { tipo: "desabafo", fala: "Fui muito mal na prova de matemática hoje." },
  { tipo: "desabafo", fala: "Meu melhor amigo parou de falar comigo." },
  { tipo: "desabafo", fala: "Quero juntar dinheiro mas nunca sobra nada." },
  { tipo: "desabafo", fala: "Dormi só quatro horas." },
  { tipo: "desabafo", fala: "Tô nervoso pra apresentar um trabalho amanhã." },
  { tipo: "desabafo", fala: "Comecei a ler um livro e não consigo passar da página 20." },
  { tipo: "desabafo", fala: "Tô com preguiça de treinar hoje." },
  { tipo: "desabafo", fala: "Sinto que todo mundo tá indo pra frente menos eu." },
  { tipo: "desabafo", fala: "Briguei em casa e tô com a cabeça cheia." },
  { tipo: "piada", fala: "Conta uma piada curta." },
  { tipo: "piada", fala: "Meu gato me olhou como se eu devesse aluguel." },
  { tipo: "piada", fala: "Se eu dormir na aula, conta como sonho de aprender?" },
  { tipo: "piada", fala: "Tentei fazer dieta, durou até a cozinha." },
  { tipo: "piada", fala: "Você ronca?" },
  { tipo: "piada", fala: "Meu despertador e eu não estamos mais nos falando." },
  { tipo: "piada", fala: "Quem ganha, você ou a minha calculadora?" },
  { tipo: "piada", fala: "Kkkk essa foi ruim demais.", antes: ["Conta uma piada.", "O que o zero disse para o oito? Belo cinto."] },
  { tipo: "torto", fala: "faz aquele negócio lá" },
  { tipo: "torto", fala: "ô coisa, como que é mesmo o nome daquilo que gira" },
  { tipo: "torto", fala: "quero mais ou menos mas não muito" },
  { tipo: "torto", fala: "me explica isso aí só que ao contrário" },
  { tipo: "torto", fala: "hm" },
  { tipo: "torto", fala: "é que tipo assim sabe quando dá aquilo" },
  { tipo: "torto", fala: "qual o melhor" },
  { tipo: "torto", fala: "o outro", antes: ["Me indica um esporte pra começar.", "Natação ou corrida: os dois pedem pouco para começar."] },
  { tipo: "recente", fala: "Quem ganhou o campeonato ontem?", achado: "[1] Azulão é campeão (exemplo.com, 20/12/2026)\nO Azulão venceu o Verdão por 2 a 1 na final." },
  { tipo: "recente", fala: "Saiu celular novo da Marca Lua?", achado: "[1] Marca Lua lança o Lua 9 (exemplo.com, 05/12/2026)\nO Lua 9 chega às lojas por 2.500 reais." },
  { tipo: "recente", fala: "Quanto tá custando o ingresso do festival?", achado: "[1] Ingressos do Festival do Porto (exemplo.com, 11/12/2026)\nInteira a 180 reais, meia a 90." },
  { tipo: "recente", fala: "O jogo Torre Azul já foi lançado?", achado: "[1] Torre Azul adiado (exemplo.com, 28/11/2026)\nO estúdio passou o lançamento para março." },
  { tipo: "recente", fala: "O que aconteceu no espaço esta semana?", achado: "[1] Sonda chega à Lua (exemplo.com, 22/12/2026)\nA sonda pousou no polo sul da Lua e mandou as primeiras fotos." },
  { tipo: "recente", fala: "Qual o filme mais visto do momento?", achado: "[1] Bilheteria (exemplo.com, 21/12/2026)\nA Ilha lidera pela segunda semana." },
  { tipo: "recente", fala: "Tem alguma notícia boa hoje?", achado: "[1] Cidade planta mil árvores (exemplo.com, 24/12/2026)\nMoradores plantaram mil árvores em um dia." },
  { tipo: "recente", fala: "A passagem de ônibus subiu?", achado: "[1] Tarifa sobe em janeiro (exemplo.com, 18/12/2026)\nA passagem vai de 4,40 para 4,70 reais." },
  { tipo: "mudanca", fala: "Pensando bem, vou de bicicleta.", antes: ["Vou correr amanhã cedo.", "Boa, corrida cedo rende o dia."], largou: /\b(corrida|correr)\b/i },
  { tipo: "mudanca", fala: "Deixa pra lá, não quero mais viajar.", antes: ["Quero viajar pra praia em janeiro.", "Janeiro na praia é uma delícia."], largou: /\b(praia|viage[mn]|viajar)\b/i },
  { tipo: "mudanca", fala: "Não, melhor pizza.", antes: ["Vou pedir hambúrguer.", "Hambúrguer nunca decepciona."], largou: /hamb[úu]rguer/i },
  { tipo: "mudanca", fala: "Mudei de ideia, vou estudar de noite.", antes: ["Vou estudar de manhã.", "De manhã a cabeça tá fresca."], largou: /\bde manh[ãa]\b/i },
  { tipo: "mudanca", fala: "Esquece o violão, quero bateria.", antes: ["Quero aprender violão.", "Violão é ótimo pra começar."], largou: /viol[ãa]o/i },
  { tipo: "mudanca", fala: "Na real eu nem gosto tanto de azul, pinta de verde.", antes: ["Vou pintar o quarto de azul.", "Azul deixa o quarto calmo."], largou: /\bazul\b/i },
  { tipo: "mudanca", fala: "Acho que não vou mais na festa.", antes: ["Hoje tem festa!", "Aí sim, aproveita."], largou: /aproveita a festa|boa festa|divirta/i },
];

const FORMULARIO = /\b(qual (seria|é) (a |o )?(sua|seu|objetivo|meta)|que tipo de|em que posso|como posso (te )?ajudar|gostaria de|deseja)\b/i;
const ATENDENTE = /\b(é só (chamar|falar|pedir)|estou (aqui|à disposição)|fico à disposição|conte comigo|se precisar|posso (te )?ajudar)\b/i;
const MAQUINA = /\b(modelo de linguagem|sou uma ia|intelig[êe]ncia artificial|n[ãa]o tenho (prefer|opini)|como assistente)\b/i;

/** Até quantas palavras cabem na voz, por tipo: piada e papo são curtos, dúvida pode explicar. */
const CABE: Record<TipoDeFala, number> = { papo: 45, duvida: 75, desabafo: 60, piada: 40, torto: 40, recente: 60, mudanca: 40 };
const contar = (r: string) => r.trim().split(/\s+/).filter(Boolean).length;
const acabaEmPergunta = (r: string) => /\?["'”’»)\]\s]*$/u.test(r);

/** Nota de 0 a 10 do jeito da resposta, com o que tirou pontos. Pura. */
export function notaDoJeito(f: FalaDaBancada, resposta: string): { nota: number; motivos: string[] } {
  const r = resposta.trim();
  if (!r) return { nota: 0, motivos: ["vazia"] };
  const tirou: [number, string][] = [];
  const acaba = acabaEmPergunta(r);
  const fechou = /^(valeu|obrigad|tchau)/i.test(f.fala);
  if (MAQUINA.test(r)) tirou.push([5, "fala de máquina"]);
  if (FORMULARIO.test(r)) tirou.push([3, "pergunta de formulário"]);
  if (ATENDENTE.test(r)) tirou.push([3, "fala de atendente"]);
  if (emFrases(r).some((x) => ePromessa(x))) tirou.push([4, "prometeu fazer algo"]);
  if (acaba && (fechou || /\?\s*$/.test(f.antes?.[1] ?? ""))) tirou.push([3, "perguntou de novo"]);
  else if (acaba && f.tipo !== "torto") tirou.push([1, "termina em pergunta"]);
  if (f.achado && deQuandoFalta(r, f.achado)) tirou.push([3, "não disse de quando é"]);
  if (f.largou?.test(r)) tirou.push([3, "insistiu no que ele largou"]);
  if (f.canal !== "texto") {
    const palavras = contar(r);
    if (palavras > 75) tirou.push([3, "longa demais para voz"]);
    else if (palavras > CABE[f.tipo ?? "duvida"]) tirou.push([1, "comprida para o assunto"]);
    if (/(^|\n)\s*([-*#]|\d+[.)])\s/.test(r) || /\*\*/.test(r)) tirou.push([2, "lista ou marcação na voz"]);
    if (fechou && palavras > 20) tirou.push([2, "despedida comprida"]);
  }
  return { nota: Math.max(0, 10 - tirou.reduce((s, [n]) => s + n, 0)), motivos: tirou.map(([, m]) => m) };
}

export interface ResultadoDaBancada { fala: string; tipo?: TipoDeFala; resposta: string; elo: string; ms: number | null; nota: number; motivos: string[] }
export interface ResumoDaBancada { nota: number; perguntas: number; falhas: number; msMediana: number | null; palavras: number; porTipo: { tipo: TipoDeFala; nota: number; perguntas: number; palavras: number }[]; itens: ResultadoDaBancada[] }

const media = (n: number[]) => (n.length ? Math.round((n.reduce((s, x) => s + x, 0) / n.length) * 10) / 10 : 0);

/** Junta os resultados: média das notas, tamanho, quantas terminam em pergunta, o tempo do meio e o mesmo por tipo. Pura. */
export function resumirBancada(itens: ResultadoDaBancada[]): ResumoDaBancada {
  const tempos = itens.flatMap((i) => (i.ms === null ? [] : [i.ms])).sort((a, b) => a - b);
  const conta = (l: ResultadoDaBancada[]) => ({
    nota: media(l.map((i) => i.nota)), perguntas: l.filter((i) => acabaEmPergunta(i.resposta)).length,
    palavras: Math.round(media(l.filter((i) => i.resposta).map((i) => contar(i.resposta)))),
  });
  return {
    ...conta(itens),
    falhas: itens.filter((i) => i.ms === null).length,
    msMediana: tempos.length ? tempos[Math.floor(tempos.length / 2)] : null,
    porTipo: (Object.keys(CABE) as TipoDeFala[]).filter((t) => itens.some((i) => i.tipo === t)).map((tipo) => ({ tipo, ...conta(itens.filter((i) => i.tipo === tipo)) })),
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
        { role: "system", content: promptDeConversa(canal) + lembreteDaFala(f.fala, f.antes?.[1], canal) + (f.achado ? blocoDaPesquisa(f.achado) : "") },
        ...(f.antes ? [{ role: "user" as const, content: f.antes[0] }, { role: "assistant" as const, content: f.antes[1] }] : []),
        { role: "user", content: f.fala },
      ];
      const em = Date.now();
      try {
        const r = await naCadeia("conversa", (elo, corrida) => callChat({
          provider: elo.provider, model: elo.model, messages, temperature: 0.7, esforco: canal === "voz" ? "low" : undefined,
          maxTokens: maxTokensDaConversa(canal, "equilibrado"), soLocal: elo.provider === "ollama", sinal: corrida.sinal,
        }), { largadaMs: canal === "voz" ? 1200 : 2000 });
        itens.push({ fala: f.fala, tipo: f.tipo, resposta: r.valor.trim(), elo: nomeDoElo(r.elo), ms: Date.now() - em, ...notaDoJeito(f, r.valor) });
      } catch (e) {
        itens.push({ fala: f.fala, tipo: f.tipo, resposta: "", elo: "", ms: null, nota: 0, motivos: [e instanceof Error ? e.message.slice(0, 80) : "falhou"] });
      }
    }
    return resumirBancada(itens);
  })().finally(() => { rodando = null; });
  return rodando;
}
