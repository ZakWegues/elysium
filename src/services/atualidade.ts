/**
 * Pergunta sobre algo recente (20/12, o dono: "quando eu pergunto algo recente, ele me dá
 * informação antiga"). A Ely respondia de memória — e a memória do modelo para antes de hoje: o
 * "modelo mais recente da Anthropic" saía como Claude 3.7, e Opus 5.5 "só existe na sua cabeça".
 * Quando isto dá sim, a resposta sai SEMPRE com uma pesquisa de agora, não da memória.
 *
 * O texto é comparado sem acento: `\b` do JavaScript não conhece "última" nem "amanhã".
 */

const sem = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const RECENTE = /\b(ultim[oa]s?|mais recentes?|mais nov[oa]s?|recem|recentes?|recentemente|lanc(ad[oa]s?|ou|aram|amentos?|ar|a)|saiu|sairam|vai sair|acabou de|atual|atuais|atualmente|hoje em dia|esta semana|essa semana|este mes|esse mes|este ano|esse ano|ontem|noticias?|aconteceu|acontecendo|quem ganhou|placar|cotacao|estreia|estreou|ainda (e|existe|esta|funciona))\b/;
const ANO = /\b20[2-9]\d\b/;
/** Modelos de IA e as empresas: mudam todo mês, a memória do modelo sempre está atrás. */
const IA = /\b(gpt|chatgpt|openai|claude|anthropic|opus|sonnet|haiku|fable|gemini|llama|grok|deepseek|qwen|mistral|copilot)\b/;
/** 22/12: preço, quanto rende e regra de loja ou de lei — a memória do modelo chuta número e perde a regra nova. */
const VALOR_OU_REGRA = /\b(quanto (custa|ta custando|rende|paga|da pra (ganhar|tirar))|quanto (que )?(\w+ ){0,8}(gera|rende|ganha|fatura)|preco d[aeo]s?|idade minima)\b/;
const LOJA = /\b(play store|google play|app store|steam)\b/;
const BUROCRACIA = /\b(public(ar|o|a)|idade|anos|conta|regras?|taxa|requisitos?|exig\w+|burocracia|precis[ao])\b/;
/** "Não, tô falando do…", "e o X?": continua a pergunta anterior. "Não entendi" não: é para explicar melhor. */
const CONTINUA = /^(nao\b(?! (entendi|sei|quero|precisa|valeu))|e (o|a|os|as)\b|mas\b|(to|estou|tou) falando|quero dizer|digo\b|e sobre)/;

/**
 * A memória do modelo para antes de hoje. Sem isto, "o modelo mais recente" saía de memória e nome
 * novo virava "não existe" ("o Opus 5.5 só existe na sua cabeça"). Vai nos prompts da conversa e do agente.
 */
export const LINHA_DA_MEMORIA_VELHA = "O que você sabe de memória é antigo: modelos de IA, produtos, versões, lançamentos e fatos novos saem o tempo todo depois disso. Nunca diga que algo não existe, é inventado ou \"só existe na cabeça dele\" só porque você não conhece; sem uma pesquisa de agora, diga que não tem a informação atualizada.";

/** Pura. `anterior` é o pedido anterior dele, para a continuação. */
export function pedeAtualidade(texto: string, anterior = ""): boolean {
  const t = sem(texto);
  if (RECENTE.test(t) || ANO.test(t) || IA.test(t) || VALOR_OU_REGRA.test(t) || (LOJA.test(t) && BUROCRACIA.test(t))) return true;
  return !!anterior && CONTINUA.test(t.trim()) && t.length < 160 && pedeAtualidade(anterior);
}

/** É sobre o PC, as coisas ou a vida dele: "o último lembrete", "o que eu fiz esta semana". A web não sabe. */
const DELE = /\b(pc|computador|notebook|celular|eu|meus?|minhas?|nosso|nossa|arquivos?|pastas?|programas?|janelas?|tela|lembretes?|tarefas?|agenda|compromissos?|treinos?|habitos?|mensage(m|ns)|notificac\w+|e-?mails?|whatsapp|conversas?|falamos|falei|disse|disso|isso|app|elysium|ely|lume|voce (fez|disse|falou|mandou|abriu|sabe de mim)|tocou|tocando|playlist)\b/;

/** Pergunta recente sobre o MUNDO: pesquisa antes de qualquer cérebro responder. Na dúvida, `false` = o caminho de sempre. Pura. */
export function recenteDoMundo(texto: string, anterior = ""): boolean {
  return pedeAtualidade(texto, anterior) && !DELE.test(sem(perguntaParaPesquisa(texto, anterior)));
}

/** Vai em todo prompt que responde com pesquisa. */
export const DIGA_DE_QUANDO = "Diga de quando é a informação, com o dia ou o mês da fonte, dentro de uma frase natural (\"isso é de 12 de dezembro\"); se a fonte não traz data, diga que foi o que achou hoje.";

const MESES = "janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro";
const DIZ_QUANDO = new RegExp(`\\b(hoje(?! em dia)|ontem|anteontem|agora ha pouco|[nd]?(esta|essa) semana|[nd]?(este|esse) (mes|ano)|(semana|mes|ano) passad[oa]|ha (\\d+|um|uma|dois|duas|tres|poucos?|poucas?|alguns|algumas) (minutos?|horas?|dias?|semanas?|mes|meses|anos?)|(de|em) (${MESES})|20[2-9]\\d)\\b|\\b\\d{1,2}/\\d{1,2}\\b`);

/**
 * A resposta de assunto recente que saiu sem dizer de quando é: a frase que falta, com a data da fonte
 * mais nova do material ("(site, 24/12/2026)"). Vazio = já disse. Pura.
 */
export function deQuandoFalta(resposta: string, achado: string, agora = new Date()): string {
  if (!resposta.trim() || DIZ_QUANDO.test(sem(resposta))) return "";
  const datas = [...achado.matchAll(/^\[\d+\].*, (\d{2})\/(\d{2})\/(\d{4})\)$/gm)].map((m) => new Date(+m[3], +m[2] - 1, +m[1]).getTime()).filter((d) => d <= agora.getTime());
  const dia = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(d.getFullYear() === agora.getFullYear() ? {} : { year: "numeric" }) });
  return datas.length ? ` A fonte mais nova que achei é de ${dia(new Date(Math.max(...datas)))}.` : ` Pesquisei isso agora, em ${dia(agora)}.`;
}

/** A pergunta que vai para a pesquisa (com a anterior, se for continuação). Pura. */
export function perguntaParaPesquisa(texto: string, anterior = ""): string {
  const t = sem(texto);
  const continua = !!anterior && !RECENTE.test(t) && !ANO.test(t) && CONTINUA.test(t.trim());
  return continua ? `${anterior}\n(Complemento: ${texto})` : texto;
}

/** O bloco do prompt com a pesquisa de agora — ou o aviso de que ela falhou. Pura. */
export function blocoDaPesquisa(achado: string | null): string {
  if (achado && achado.trim()) {
    return `\n\n[PESQUISA DE AGORA NA WEB — é a informação atual; use isto, não a sua memória, e não invente além disso. Conte com as suas palavras, no seu jeito de conversar: só o que responde o que ele perguntou, em palavras simples, sem recitar a pesquisa. Um caso isolado não é a média. Regra, prazo ou preço vem da fonte oficial; se as páginas não trouxerem a regra com clareza, diga que vale confirmar no site oficial. ${DIGA_DE_QUANDO}]\n${achado.trim().slice(0, 7500)}`;
  }
  return "\n\n[PESQUISA DE AGORA] Tentei pesquisar e não consegui agora. Diga que não conseguiu confirmar o que há de mais recente; não responda de memória como se fosse atual e nunca diga que algo não existe.";
}
