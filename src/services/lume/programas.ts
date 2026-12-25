import { acharNome } from "../acharApp";
import { semAcento } from "../texto";
import type { Atalho, Maos } from "./tipos";

/** Uma janela aberta, como aparece no Alt+Tab. */
export interface JanelaAberta { h: number; titulo: string; processo: string; frente?: boolean; bloqueada?: boolean }
export interface Programa { nome: string; appId: string; exe?: string }

/** O nome que se fala e o que está no menu Iniciar. */
const APELIDOS: Record<string, string> = {
  notepad: "Bloco de notas", notas: "Bloco de notas", blocodenota: "Bloco de notas", calculator: "Calculadora", calc: "Calculadora",
  explorer: "Explorador de Arquivos", arquivos: "Explorador de Arquivos", meusarquivos: "Explorador de Arquivos", pastas: "Explorador de Arquivos", gerenciadordearquivos: "Explorador de Arquivos",
  mine: "Minecraft Launcher", vscode: "Visual Studio Code", code: "Visual Studio Code", obs: "OBS Studio", epic: "Epic Games Launcher", configuracoesdopc: "Configurações", configuracoesdocomputador: "Configurações",
  whats: "WhatsApp", zap: "WhatsApp", zapzap: "WhatsApp", wpp: "WhatsApp", insta: "Instagram", face: "Facebook",
  ajustes: "Configurações", settings: "Configurações", configuracaodopc: "Configurações", configuracoesdowindows: "Configurações", loja: "Microsoft Store", lojadowindows: "Microsoft Store",
  taskmanager: "Gerenciador de Tarefas", cmd: "Prompt de Comando", capturadetela: "Ferramenta de Captura", printdatela: "Ferramenta de Captura", gravadordevoz: "Gravador de Som",
};
/** "O navegador", sem dizer qual. */
export const ehNavegador = (t: string): boolean => /^(?:o |a |meu )?(navegador|internet|web|browser)$/.test(semAcento(t).trim());
const junto = (t: string): string => semAcento(t).replace(/[^a-z0-9]/g, "");
export const NAVEGADORES = /^(chrome|msedge|firefox|brave|opera|vivaldi|arc)$/;

/** "Escreve o resultado NAS NOTAS": o programa citado pelo nome certo (nada de parecido), ou null. Pura. */
export function programaCitado(pedido: string, nomes: readonly string[]): string | null {
  const t = semAcento(pedido).replace(/[.!?]+$/, "");
  if (/^(?:clic|apert|sel|marc|fech|minimiz|maximiz|entr|vai|volt|abr)/.test(t)) return null;
  for (const m of [...t.matchAll(/\b(?:no|na|nos|nas|do|da|dos|das) (?=((?:[a-z0-9.+-]+ ?){1,4}))/g)].reverse()) {
    const p = m[1].trim().split(" ");
    for (let n = p.length; n > 0; n--) { const d = junto(p.slice(0, n).join(" ")), alvo = junto(APELIDOS[d] ?? d), achado = d.length > 2 && nomes.find((x) => junto(x) === alvo); if (achado) return achado; }
  }
  return null;
}

/** A janela é deste programa? O título termina com o nome dele, ou o processo é o mesmo. Pura. */
export function ehDoPrograma(p: Programa, j: JanelaAberta): boolean {
  const nome = junto(p.nome), proc = junto(j.processo), titulo = semAcento(j.titulo).trim();
  if (p.exe && junto(p.exe) === proc) return true;
  if (proc && proc.length > 3 && (proc === nome || nome.includes(proc) && NAVEGADORES.test(proc))) return true;
  // Numa página do navegador o título é o do site: "GitHub" ali não é o GitHub Desktop.
  if (NAVEGADORES.test(proc)) return false;
  return junto(titulo) === nome || junto(titulo.split(/\s[-–—|]\s/).pop() ?? "") === nome;
}

/** O programa instalado que ele disse, com apelido e erro de digitação. Pura. */
export function acharPrograma(dito: string, programas: readonly Programa[]): Programa | null {
  if (junto(dito) === "google") return null; // é o site; o navegador ele chama de Chrome
  const nomes = programas.map((p) => p.nome), achado = acharNome(dito, nomes) ?? acharNome(APELIDOS[junto(dito.replace(/^(?:o|a|os|as|meus?|minhas?) /i, ""))] ?? "", nomes);
  return programas.find((x) => x.nome === achado) ?? null;
}

/**
 * Abre um programa e confere (24/12). Já está aberto: traz para a frente. Senão, abre pelo próprio
 * Windows e espera a janela dele aparecer de verdade; antes o "Mandei abrir" valia como aberto.
 */
export async function abrirPrograma(o: {
  nome: string; programas: Programa[]; maos: Maos; pid: number; sinal: AbortSignal;
  lancar(appId: string): Promise<unknown>; esperar(ms: number): Promise<void>; prazo?: number;
  /** Logo depois vem outro programa: não precisa esperar este terminar de se desenhar. */
  comPressa?: boolean;
}): Promise<Atalho | null> {
  const p = acharPrograma(o.nome, o.programas);
  if (!p) return null;
  const janelas = async () => (await o.maos.pedir<{ janelas: JanelaAberta[] }>("janelas", { ignorar: o.pid })).janelas ?? [];
  const antes = await janelas(), aberta = antes.find((j) => ehDoPrograma(p, j) && !j.bloqueada);
  const pronto = (feito: string, fim: string): Atalho => ({ passos: [], fim, feito });
  if (aberta) {
    await o.maos.pedir("trazer", { h: aberta.h });
    if (!o.comPressa) await o.maos.pedir("assentar", { max: 600 });
    return pronto(`trouxe ${p.nome}, que já estava aberto, para a frente`, `Abri ${p.nome}.`);
  }
  await o.lancar(p.appId);
  const jaTinha = new Set(antes.map((j) => j.h)), limite = Date.now() + (o.prazo ?? 15_000);
  let nova: JanelaAberta | undefined;
  while (!nova && Date.now() < limite && !o.sinal.aborted) {
    await o.esperar(120);
    const agora = await janelas(), novas = agora.filter((j) => !jaTinha.has(j.h));
    // Com outro nome no título (um iniciador, um jogo): depois de um tempo, a janela nova da frente é ela.
    nova = agora.find((j) => ehDoPrograma(p, j)) ?? (Date.now() > limite - (o.prazo ?? 15_000) * 0.8 ? novas.find((j) => j.frente && j.titulo) : undefined);
  }
  if (!nova) return { ...pronto(`mandei abrir ${p.nome}, mas nenhuma janela dele apareceu ainda`, `Mandei abrir ${p.nome}, mas a janela dele ainda não apareceu.`) };
  if (!nova.frente) await o.maos.pedir("trazer", { h: nova.h });
  if (!o.comPressa) await o.maos.pedir("assentar", { max: 2000 });
  return pronto(`abri ${p.nome}: a janela dele está na frente`, `Abri ${p.nome}.`);
}
