/** Erros tipados para que o main saiba o que falar/notificar ao usuário. */

export type ErrorKind =
  | "api_key"
  | "network"
  | "mic"
  | "app_not_found"
  | "generic";

export class ElysiumError extends Error {
  kind: ErrorKind;
  spoken: string; // frase curta em PT-BR para falar em voz alta

  constructor(kind: ErrorKind, message: string, spoken: string) {
    super(message);
    this.name = "ElysiumError";
    this.kind = kind;
    this.spoken = spoken;
  }
}

/** De quem é a chave recusada: a do Gemini que falhava era anunciada como "chave da Groq". */
export const apiKeyError = (dono: "groq" | "gemini" | "openrouter" = "groq") => {
  const nome = { groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter" }[dono];
  return new ElysiumError(
    "api_key",
    `chave ausente ou inválida: ${nome}`,
    `A chave ${dono === "gemini" ? "do" : "da"} ${nome} não está valendo. Confere em Ajustes, PC, Chaves.`
  );
};

/**
 * A falha técnica em português de gente, pelo motivo de verdade. Limite, serviço fora do ar, demora e
 * áudio recusado saíam todos como "sem conexão". Pura.
 */
export function falaDaFalha(falha: string): string {
  if (/\b429\b|rate.?limit|sem cota|quota|RESOURCE_EXHAUSTED|limite por minuto/i.test(falha)) {
    const s = /try again in ([\d.]+)s/i.exec(falha)?.[1];
    return s ? `Bati no limite de uso de agora. Em ${Math.ceil(Number(s))} segundos eu volto; me pede de novo.` : "Bati no limite de uso de todos os modelos agora. Me pede de novo em um minutinho.";
  }
  // O Ollama é local: o "fetch failed" dele não é falta de internet.
  if (/ollama/i.test(falha)) return "O modelo deste PC não respondeu. Me pede de novo em instantes.";
  if (/\bHTTP 5\d\d\b|overloaded|unavailable/i.test(falha)) return "O serviço que eu uso está fora do ar agora. Não é a sua internet; me pede de novo daqui a pouco.";
  if (/timeout|timed out|aborted due|não escreveu nada no prazo|demorou/i.test(falha)) return "Demorou demais e eu desisti de esperar. Me pede de novo.";
  if (/sem conex|fetch failed|ENOTFOUND|EAI_AGAIN|ECONN|ENETUNREACH|network/i.test(falha)) return "Estou sem internet agora. Confere a conexão e me pede de novo.";
  return "Travei aqui e não consegui responder. Me pede de novo, por favor.";
}

/** Falha ao falar com um serviço de fora; a fala diz o motivo (ver `falaDaFalha`). */
export const networkError = (detail = "") =>
  new ElysiumError("network", `Falha ao falar com o serviço: ${detail}`, falaDaFalha(detail));

/** O serviço respondeu, mas não conseguiu ler o áudio: nada a ver com a internet. */
export const audioError = (detail = "") =>
  new ElysiumError("mic", `Áudio recusado: ${detail}`, "Não entendi o áudio. Fala de novo, um pouco mais perto do microfone.");

/** O que dizer de um erro qualquer. Pura. */
export function falaDoErro(e: unknown): string {
  return e instanceof ElysiumError && e.spoken ? e.spoken : falaDaFalha(e instanceof Error ? e.message : String(e));
}

export const appNotFoundError = (name: string) =>
  new ElysiumError(
    "app_not_found",
    `Programa não encontrado: ${name}`,
    `Não encontrei o programa ${name} aqui no computador.`
  );
