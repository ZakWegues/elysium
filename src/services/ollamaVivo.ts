import { shell } from "electron";
import { execFileSync, spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { emJogo } from "./modoJogo";

/**
 * Sobe o Ollama quando ele está instalado mas parado (fase 12).
 *
 * O cérebro é local desde a §18, e tudo depende do servidor do Ollama estar de pé. Nesta
 * máquina ele sobe pelo atalho da pasta Inicializar — mas quando cai (atualização dele,
 * alguém fechou pela bandeja, crash) nada o levanta de novo, e todo pedido passa a cair na
 * Groq, que no plano gratuito bate no teto de tokens por minuto em dois ou três comandos.
 * O sintoma era "Não entendi o que você pediu", sem pista nenhuma da causa.
 *
 * Só age com endereço local (127.0.0.1/localhost): Ollama em outra máquina não é nosso para
 * ligar. No máximo uma tentativa por minuto: se o Ollama não sobe, repetir a cada pedido só
 * atrasaria a resposta da Groq.
 *
 * 08/12: só pelo clique do dono ("Ligar o Ollama" no celular ou na Saúde) — subir sozinho abria a
 * janela do Ollama no meio do jogo. E prefere o `ollama serve` escondido, sem janela; o
 * "ollama app.exe" (o da bandeja, que abre janela nas versões novas) fica de reserva.
 *
 * 15/12 (o dono: "deixa a IA local 100% funcional"): quando a nuvem inteira falha, o pedido sobe o
 * Ollama sozinho — só o `ollama serve` escondido (sem janela, sem foco) e nunca com jogo na frente.
 * O app da bandeja continua só pelo clique. Os modelos moram no D: (`OLLAMA_MODELS` do usuário);
 * o processo do ELYSIUM pode ter nascido antes dessa variável, então ela é lida do registro.
 */

const INTERVALO_TENTATIVAS_MS = 60_000;
const PRAZO_SUBIDA_MS = 15_000;
let ultimaTentativa = 0;
let subindo: Promise<boolean> | null = null;

export function enderecoLocal(base: string): boolean {
  try {
    const h = new URL(base).hostname;
    return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]";
  } catch { return false; }
}

async function responde(base: string, ms: number): Promise<boolean> {
  try { return (await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(ms) })).ok; } catch { return false; }
}

/** A pasta dos modelos gravada nas variáveis do usuário (o processo pode ter a antiga). */
function pastaDosModelos(): string | undefined {
  try {
    const saida = execFileSync("reg", ["query", "HKCU\\Environment", "/v", "OLLAMA_MODELS"], { encoding: "utf8", windowsHide: true, timeout: 3000 });
    return /OLLAMA_MODELS\s+REG_\w+\s+(.+)/.exec(saida)?.[1]?.trim() || undefined;
  } catch { return process.env["OLLAMA_MODELS"]; }
}

function executaveis(): { exe: string; args: string[] }[] {
  const pasta = path.join(process.env["LOCALAPPDATA"] ?? "", "Programs", "Ollama");
  const lista: { exe: string; args: string[] }[] = [];
  if (fs.existsSync(path.join(pasta, "ollama.exe"))) lista.push({ exe: path.join(pasta, "ollama.exe"), args: ["serve"] });
  lista.push({ exe: "ollama", args: ["serve"] });
  if (fs.existsSync(path.join(pasta, "ollama app.exe"))) lista.push({ exe: path.join(pasta, "ollama app.exe"), args: [] });
  return lista;
}

/**
 * `true` se o Ollama estiver respondendo (já estava, ou acabou de subir). `forcar` fura a
 * trava de uma tentativa por minuto: é o clique do dono em "Ligar o Ollama", não um pedido
 * automático repetido.
 */
export function garantirOllama(base: string, forcar = false): Promise<boolean> {
  if (!enderecoLocal(base)) return responde(base, 1500);
  if (subindo) return subindo;
  subindo = (async () => {
    if (await responde(base, 1500)) return true;
    if (!forcar && Date.now() - ultimaTentativa < INTERVALO_TENTATIVAS_MS) return false;
    ultimaTentativa = Date.now();
    // Sozinho (sem o clique): nunca no meio do jogo, e só o servidor escondido.
    if (!forcar && (await emJogo())) return false;
    const modelos = pastaDosModelos();
    for (const { exe, args } of executaveis().filter((x) => forcar || x.args.length)) {
      try {
        let falhou: boolean;
        if (!args.length) {
          // 🔴 Pelo shell do Windows, como um clique duplo — NÃO por spawn. O spawn herda os
          // handles herdáveis do processo do Electron, e o Ollama fica vivo por dias: o que
          // subiu por spawn ficou segurando o socket de depuração (porta 9333) de uma
          // instância que já tinha morrido. O shell cria o processo sem herança.
          falhou = (await shell.openPath(exe)) !== "";
        } else {
          const filho = spawn(exe, args, { detached: true, stdio: "ignore", windowsHide: true, env: { ...process.env, ...(modelos ? { OLLAMA_MODELS: modelos } : {}) } });
          // Sem ouvinte de erro, um ENOENT derrubaria o processo principal.
          falhou = await new Promise<boolean>(res => {
            filho.once("error", () => res(true));
            setTimeout(() => res(false), 300);
          });
          if (!falhou) filho.unref();
        }
        if (falhou) continue;
        console.log(`[ollama] estava parado; subindo por ${path.basename(exe)}.`);
        const limite = Date.now() + PRAZO_SUBIDA_MS;
        while (Date.now() < limite) {
          if (await responde(base, 1000)) { console.log("[ollama] de pé."); return true; }
          await new Promise(r => setTimeout(r, 500));
        }
        console.warn("[ollama] subiu o processo, mas o servidor não respondeu a tempo.");
        return false;
      } catch { /* tenta o próximo */ }
    }
    console.warn("[ollama] não achei o executável para subir.");
    return false;
  })();
  return subindo.finally(() => { subindo = null; });
}
