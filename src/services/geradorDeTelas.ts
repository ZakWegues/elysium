import { getConfig, getGeminiKey } from "../main/config";
import { gerarGemini, type Mensagem } from "./gemini";
import { abrirSessaoDeTela, hermesPronto } from "./hermes/cerebro";
import { cabeNoLimite, estimarTokens, naCadeia } from "./cadeia";
import { callChat, type ChatMessage } from "./llm";
import type { Gerador } from "./telaInteligente";

/**
 * Quem escreve a tela (Fase 2, 22/10): o Hermes (sessão oculta e descartável, modelo do fallback
 * dele ou o fixado), senão a Groq. Nunca o local de 7B — sem os dois, `null` (sem tela e sem oferta).
 *
 * Groq: o modelo da conversa (gpt-oss-120b) tem teto de 8 mil tokens/min na conta gratuita e o
 * prompt do gerador livre sozinho passa disso (413 medido em 22/10). 21/12: o Llama 4 Scout saiu da
 * Groq; as telas prontas (prompt curto) têm a cadeia de reserva quando o Gemini falha.
 */
export type Provedor = "gemini" | "hermes" | "groq";
/**
 * Ordem medida na bancada de 22/10 (4 pedidos cada, válida na 1ª / mediana até a tela):
 * nemotron-3-super 100% / 12 s, laguna-s-2.1 100% / 14 s, gemma-4-31b 100% / 19 s,
 * inkling 50% (100% com a 2ª) / 23 s. O padrão do Hermes (nemotron-3-ultra) ficou com 50% / 68 s.
 */
export const MODELOS_HERMES_TELAS = [
  "nvidia/nemotron-3-super-120b-a12b:free",
  "poolside/laguna-s-2.1:free",
  "google/gemma-4-31b-it:free",
  "thinkingmachines/inkling:free",
] as const;
export const MODELO_GROQ_TELAS = "openai/gpt-oss-120b";

/**
 * Medido em 22/10: a conta gratuita da Groq só tem gpt-oss-120b/20b e qwen3.8-27b, com teto de
 * 7–8 mil tokens POR MINUTO — e o prompt das telas pede ~11 mil de entrada (413 nos três). Então,
 * por padrão, só o Hermes gera; a Groq fica para a bancada (`forcar`) e para uma conta com cota maior.
 */
export function provedorDeTelas(): Provedor | null {
  // 24/10: com a chave do Gemini, ele escreve as telas (rápido; o Hermes fica de reserva).
  if (getGeminiKey()) return "gemini";
  if (getConfig().cerebro === "hermes" && hermesPronto()) return "hermes";
  return null;
}

type RespostaDoGerador = NonNullable<Awaited<ReturnType<NonNullable<Awaited<ReturnType<Gerador>>>["enviar"]>>>;

/** O primeiro resultado que não é `null`; `outro` só começa se `um` falhar ou passar de `esperaMs`. */
export function primeiroQueServe<T>(um: Promise<T | null>, outro: () => Promise<T | null>, esperaMs: number): Promise<T | null> {
  return new Promise((ok) => {
    let faltam = 2, comecou = false;
    const chegou = (v: T | null) => { faltam--; if (v !== null) { clearTimeout(relogio); ok(v); } else if (!faltam) ok(null); };
    const comecar = () => { if (comecou) return; comecou = true; clearTimeout(relogio); outro().catch(() => null).then(chegou); };
    const relogio = setTimeout(comecar, esperaMs);
    um.catch(() => null).then((v) => { chegou(v); if (v === null) comecar(); });
  });
}

export function geradorDeTelas(forcar?: Provedor, modelo?: string): Gerador | null {
  const provedor = forcar ?? provedorDeTelas();
  if (provedor === "gemini") {
    return async (sistema) => {
      const mensagens: Mensagem[] = [];
      // Gemini não respondeu (cota, rede): o resto da conversa vai pelo Hermes, se estiver de pé.
      let reserva: Awaited<ReturnType<Gerador>> = null;
      return {
        enviar: async (usuario, aoPedaco) => {
          if (reserva) return reserva.enviar(usuario);
          mensagens.push({ papel: "user", texto: usuario });
          // 26/10: os dados de uma tela pronta (prompt curto, JSON pequeno) saem em 2–5 s; uma chamada
          // presa 45 s (medido) vale mais como nova tentativa no próximo modelo. O gerador livre segue com 45 s.
          const curta = sistema.length < 6000, prazoMs = curta ? 15_000 : 45_000;
          const peloGemini = gerarGemini({ sistema, mensagens, temperatura: 0.3, maxTokens: 8192, prazoMs, pensamento: "baixo", ...(aoPedaco ? { aoPedaco } : {}) })
            .then((x): RespostaDoGerador | null => x && { texto: x.texto, provedor: "gemini", modelo: x.modelo });
          const pelaCadeia = async (): Promise<RespostaDoGerador | null> => {
            const messages: ChatMessage[] = [{ role: "system", content: sistema }, ...mensagens.map((m): ChatMessage => ({ role: m.papel === "model" ? "assistant" : "user", content: m.texto }))];
            const tam = estimarTokens(messages) + 3000;
            const c = await naCadeia("conversa", async (elo) => {
              const t = await callChat({ provider: elo.provider, model: elo.model, messages, temperature: 0.3, maxTokens: 3000, timeoutMs: 20_000, esforco: "low" });
              if (!t.trim()) throw new Error("resposta vazia");
              return t;
            }, { pular: (elo) => elo.provider === "gemini" || elo.provider === "ollama" || !cabeNoLimite(elo, tam) }).catch(() => null);
            return c && { texto: c.valor, provedor: c.elo.provider === "groq" ? "groq" : "openrouter", modelo: c.elo.model };
          };
          // 21/12: Gemini engasgado (medido: 38 s até trocar) → em 4 s a cadeia corre junto; vale quem
          // responder primeiro.
          const r = curta ? await primeiroQueServe(peloGemini, pelaCadeia, 4_000) : await peloGemini;
          if (r) { mensagens.push({ papel: "model", texto: r.texto }); return r; }
          const hermes = getConfig().cerebro === "hermes" && hermesPronto() ? geradorDeTelas("hermes") : null;
          if (!hermes) return null;
          console.warn("[UI] Gemini sem resposta; a tela vai pelo Hermes");
          reserva = await hermes(sistema);
          return reserva ? reserva.enviar(usuario) : null;
        },
        fechar: () => reserva?.fechar(),
        trocar: () => reserva?.trocar?.() ?? false,
      };
    };
  }
  if (provedor === "hermes") {
    return async (sistema) => {
      // A troca de modelo é NOSSA: com o modelo fixo na sessão, não dá para contar com o fallback
      // do Hermes. Se o 1º pedido não tiver resposta (sem crédito, 429, caiu), a próxima da lista.
      const fila = modelo ? [modelo] : [...MODELOS_HERMES_TELAS];
      let sessao: Awaited<ReturnType<typeof abrirSessaoDeTela>> = null;
      let primeiro = true;
      return {
        enviar: async (usuario) => {
          while (true) {
            if (!sessao) {
              const m = fila.shift();
              if (!m) return null;
              sessao = await abrirSessaoDeTela({ modelo: m });
              if (!sessao) return null; // Hermes fora do ar: trocar de modelo não ajuda
              primeiro = true;
            }
            // O Hermes não recebe system prompt por turno: as regras do OpenUI vão no 1º texto.
            const r = await sessao.turno(primeiro ? `${sistema}\n\n---\n\n${usuario}` : usuario);
            if (r) { primeiro = false; return { texto: r.texto, provedor: "hermes", modelo: r.modelo }; }
            sessao.fechar();
            sessao = null;
            if (!primeiro) return null; // a correção falhou: a tela já não sai
            console.warn("[UI] modelo sem resposta; tentando o próximo da lista");
          }
        },
        fechar: () => sessao?.fechar(),
        trocar: () => {
          sessao?.fechar();
          sessao = null;
          return fila.length > 0;
        },
      };
    };
  }
  if (provedor === "groq") {
    return async (sistema) => {
      const m = modelo ?? MODELO_GROQ_TELAS;
      const mensagens: ChatMessage[] = [{ role: "system", content: sistema }];
      return {
        enviar: async (usuario) => {
          mensagens.push({ role: "user", content: usuario });
          const texto = await callChat({ provider: "groq", model: m, temperature: 0.3, maxTokens: 6000, timeoutMs: 90_000, messages: mensagens });
          if (!texto) return null;
          mensagens.push({ role: "assistant", content: texto });
          return { texto, provedor: "groq", modelo: m };
        },
        fechar: () => {},
      };
    };
  }
  return null;
}
