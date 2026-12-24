import { clipboard } from "electron";
import { inputHost } from "./inputHost";
import { uiaHost, type FocadoUia } from "./uiaHost";
import { semAcento } from "./texto";

/**
 * Escrever no campo onde o cursor já está, na hora e sem modelo ("escreve bom dia aqui"), e desfazer.
 * O que precisa olhar a tela, clicar e preencher é do Lume (services/lume/).
 */
const norm = (t: string) => semAcento(String(t ?? "")).toLowerCase().replace(/\s+/g, " ").trim();
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
const VK_CTRL = 0x11, VK_V = 0x56;

/**
 * Os pedaços da digitação animada: cada linha em pedaços (no máximo ~70 por texto, para um texto
 * longo não levar mais de ~2,5 s), e `null` onde vai uma quebra de linha. Pura.
 */
export function pedacosDaDigitacao(texto: string): (string | null)[] {
  const t = texto.replace(/\r\n?/g, "\n");
  const tam = Math.max(1, Math.ceil(t.length / 70));
  const out: (string | null)[] = [];
  t.split("\n").forEach((linha, k) => {
    if (k > 0) out.push(null);
    for (let i = 0; i < linha.length; i += tam) out.push(linha.slice(i, i + tam));
  });
  return out;
}

/**
 * Escreve onde o cursor está, aos poucos (14/11, como o Roamies: dá para ver escrevendo). Acentos
 * vão inteiros (SendInput Unicode); a quebra de linha vai colada (Enter mandaria a mensagem num chat).
 */
async function digitarAosPoucos(texto: string): Promise<void> {
  const pedacos = pedacosDaDigitacao(texto);
  const antes = pedacos.includes(null) ? clipboard.readText() : null;
  for (const p of pedacos) {
    if (p === null) {
      clipboard.writeText("\n");
      await dormir(20);
      await inputHost.keys([VK_CTRL, VK_V]);
      await dormir(50);
    } else {
      await inputHost.type(p);
      await dormir(26);
    }
  }
  await dormir(120);
  if (antes !== null) setTimeout(() => { if (clipboard.readText() === "\n") clipboard.writeText(antes); }, 600);
}

/**
 * Pedido de FAZER algo na janela (clicar, preencher, escolher, rolar) — e não uma pergunta ("onde
 * fica", "como faço"), que fica com o guia de tela. Puro.
 */
export function pediuAcaoNaTela(texto: string): boolean {
  const t = norm(texto);
  if (/\b(onde (fica|esta|eu clico|clico|tem|acho)|me mostra|mostra onde|como (eu )?(faco|uso|mudo|ativo|desativo|acho|configuro))\b/.test(t)) return false;
  return /\b(clica|clique|aperta|aperte|pressiona|preenche|preencha|seleciona|selecione|escolhe|escolha|marca a opcao|desmarca|rola|role|desce ate|sobe ate|vai (ate|pro|para o) (fim|final)|ate o final da pagina)\b/.test(t);
}

/** O pedido pede para COMPOR um texto (prompt, mensagem, e-mail)? Puro. */
export function pedeComposicao(pedido: string): boolean {
  return /\b(prompt|mensagem|e-?mail|carta|post|comentario|resposta|melhora|melhore|explicando|pedindo|falando que|dizendo que)\b/.test(norm(pedido));
}

// ── atalho sem modelo: "escreve bom dia aqui" ────────────────────────────────────────────
/**
 * Pedido de escrever um texto LITERAL curto onde o cursor está: "escreve bom dia aqui", "digita
 * oi", "escreve 'teste' aqui". null = não é (vai pelo agente). Puro.
 */
export function literalParaAqui(pedido: string): string | null {
  const t = pedido.trim().replace(/^(ely|eli|ei ely),?\s*/i, "").replace(/[.!]+$/, "");
  const m = /^(?:escreve|escreva|digita|digite|coloca|coloque|bota|bote)\s+(?:a palavra |a frase |o texto )?["“']?(.+?)["”']?(?:\s+(?:aqui|ai|aí|nesse campo|nessa caixa|neste campo|nesta caixa|onde (?:eu )?(?:estou|to|tô)))?$/i.exec(t);
  if (!m) return null;
  const texto = m[1].trim();
  if (!texto || texto.split(/\s+/).length > 8) return null;
  // Destino citado ("no chrome", "na barra"), ou algo para compor: não é o atalho.
  if (/\s(no|na|pro|pra|para o|para a|nos|nas)\s+\S+/i.test(` ${texto}`) && !/["“']/.test(m[0])) return null;
  if (pedeComposicao(texto) || /\b(um|uma) (texto|poema|historia|resumo|lista|codigo)\b/.test(norm(texto))) return null;
  return texto;
}

/** Escreve no campo com o cursor (o "aqui"), sem modelo. `null` = não tem campo de texto com o cursor. */
export async function escreverNoCursor(hwnd: string, texto: string): Promise<FocadoUia | null> {
  if (!(await uiaHost.frente(hwnd).catch(() => false))) return null;
  let f = await uiaHost.focado().catch(() => null);
  // Chrome, WhatsApp, Discord (Chromium): até alguém ler a janela, o foco aparece como
  // "Pane". Uma leitura liga a acessibilidade e o campo de verdade aparece.
  for (let k = 0; k < 3 && (!f || !f.editavel); k++) {
    await uiaHost.ler(hwnd).catch(() => null);
    await dormir(300);
    f = await uiaHost.focado().catch(() => null);
  }
  if (!f || !f.editavel) return null;
  await digitarAosPoucos(texto);
  return await uiaHost.focado().catch(() => f);
}

/** O campo ainda termina com o que foi ditado? Só assim dá para apagar sem levar texto dele. Pura. */
export function terminaComDitado(valor: string, texto: string): boolean {
  const n = (t: string) => t.replace(/\s+/g, " ").trim();
  return !!n(texto) && n(valor).endsWith(n(texto));
}

/** Desfazer do ditado (21/12): volta à janela, confere que nada mudou e apaga letra por letra. */
export async function apagarDitado(hwnd: string, texto: string): Promise<string> {
  const f = (await uiaHost.frente(hwnd).catch(() => false)) ? await uiaHost.focado().catch(() => null) : null;
  if (!f?.editavel || !terminaComDitado(f.v, texto)) return "O texto mudou desde o ditado, então não mexi. Ctrl+Z no programa resolve.";
  await inputHost.key(`{BACKSPACE ${Array.from(texto).length}}`);
  return "Apaguei o que eu tinha digitado.";
}
