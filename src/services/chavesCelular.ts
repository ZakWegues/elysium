import { chaveDoProvedor } from "./llm";

/**
 * Chaves para a Ely do celular funcionar sem o PC (10/12). O celular só recebe depois de um OK no
 * PC: o botão "Mandar chaves ao celular" (Ajustes → Gemini) libera por 10 min, e a 1ª busca do
 * celular consome a liberação. Nada aparece sozinho na tela do PC (nada de diálogo no meio do jogo).
 */
const JANELA_MS = 10 * 60_000;
let liberadoAte = 0;

export function liberarChaves(agora = Date.now()): number {
  liberadoAte = agora + JANELA_MS;
  return liberadoAte;
}

export function chavesLiberadas(agora = Date.now()): boolean { return agora < liberadoAte; }

/** null = não liberado. Só os provedores que têm chave entram. */
export function entregarChaves(agora = Date.now()): Record<string, string> | null {
  if (!chavesLiberadas(agora)) return null;
  liberadoAte = 0;
  const saida: Record<string, string> = {};
  for (const p of ["groq", "gemini", "openrouter", "mistral"] as const) {
    const k = chaveDoProvedor(p);
    if (k) saida[p] = k;
  }
  return saida;
}
