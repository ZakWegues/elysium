import { diferenca, siteConhecido } from "../actions/sites";
import { semAcento } from "./texto";

/**
 * "Abre o X" acha o aplicativo X, no PC e no celular, antes de pensar no site (24/12). O nome dito
 * raramente é igual ao instalado: "gg poker" é o GGPoker, "github" é o GitHub Desktop.
 */
const GENERICO = /\b(desktop|app|aplicativo|launcher|client|player|browser|beta|pc|windows|for|para|microsoft|google|adobe|mozilla|x64|x86|64 bits|32 bits)\b/g;
const junto = (t: string): string => semAcento(t).toLowerCase().replace(/[^a-z0-9]/g, "");
const semGenerico = (t: string): string => junto(semAcento(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(GENERICO, " ")) || junto(t);

/** "O aplicativo do GitHub" → "GitHub". */
const limpo = (x: string) => x.trim().replace(/^(?:o|a|os|as|meu|minha)\s+/i, "").replace(/^(?:app|aplicativo|jogo)\s+(?:d[oae]\s+)?/i, "").replace(/[.!?]+$/, "");

/** O nome da lista que é o aplicativo dito, ou null. Dois possíveis: nenhum, para não abrir o errado. Pura. */
export function acharNome(dito: string, nomes: readonly string[]): string | null {
  dito = limpo(dito); const d = junto(dito); if (d.length < 2) return null;
  const um = (l: string[]): string | null => { const u = [...new Set(l)]; return u.length === 1 ? u[0] : null; };
  const igual = nomes.find((n) => junto(n) === d); if (igual) return igual;
  const g = semGenerico(dito);
  return um(nomes.filter((n) => semGenerico(n) === g))
    // Letra trocada na escrita ou na transcrição.
    ?? (d.length >= 6 ? um(nomes.filter((n) => diferenca(junto(n), d) <= (d.length >= 9 ? 2 : 1))) : null)
    // "Roblox" acha "Roblox Player do Fulano"; "youtube" não vira o YouTube Music, que é outro lugar.
    ?? (d.length >= 4 ? um(nomes.filter((n) => ` ${semAcento(n).toLowerCase()} `.includes(` ${semAcento(dito).toLowerCase().trim()} `) && !(siteConhecido(dito) && siteConhecido(n)))) : null);
}

/** "ggpoker, tenho o app instalado, e começa uma partida" → o nome e o que vem depois. Pura. */
export function nomeEResto(t: string): { nome: string; resto: string } {
  const m = /^(.+?)(?:\s*[,;.]\s+|\s+(?:e|depois|para|pra)\s+(?=(?:começ|comec|inici|jog|faz|faç|mand|escrev|entr|vai|clic|procur|pesquis|mostr|ver\b|v[eê]\b|cri|coloc|bot|abr)))(.+)$/i.exec(t.trim());
  // "tenho o app instalado" é explicação, não pedido.
  const resto = (m?.[2] ?? "").split(/\s*[,;.]\s*/).filter((p) => !/^(?:e\s+)?(?:eu\s+)?(?:j[aá]\s+)?(?:tenho|ele est[aá]|est[aá] instalad)/i.test(p)).join(", ").replace(/^e\s+/i, "").trim();
  return { nome: limpo(m?.[1] ?? t), resto };
}

/** Na página de busca da Play Store, os aplicativos com esse nome mesmo (não os parecidos). Pura. */
export function pacotesDaBusca(html: string, dito: string): string[] {
  const d = junto(dito), g = semGenerico(dito), certos: string[] = [], vistos = new Set<string>();
  for (const m of html.matchAll(/\/store\/apps\/details\?id=([\w.]+)/g)) {
    if (vistos.has(m[1])) continue;
    vistos.add(m[1]);
    const perto = html.slice(m.index, m.index + 3000), nome = /<span class="DdYX5">([^<]+)|<div class="vWM94c">([^<]+)|aria-label="([^"]+)"/.exec(perto);
    const titulo = (nome?.[1] ?? nome?.[2] ?? nome?.[3] ?? "").split(/\s*[:|–—]\s*|\s+-\s+/)[0];
    if (titulo && (junto(titulo) === d || semGenerico(titulo) === g)) certos.push(m[1]);
  }
  return certos.slice(0, 4);
}
export async function pacotesNaLoja(nome: string): Promise<string[]> {
  try {
    const r = await fetch(`https://play.google.com/store/search?q=${encodeURIComponent(nome.slice(0, 60))}&c=apps&hl=pt_BR&gl=BR`, { headers: { "user-agent": "Mozilla/5.0", "accept-language": "pt-BR" }, signal: AbortSignal.timeout(5_000) });
    return r.ok ? pacotesDaBusca(await r.text(), nome) : [];
  } catch { return []; }
}
