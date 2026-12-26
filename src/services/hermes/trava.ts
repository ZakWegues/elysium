import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as net from "node:net";
import { aprovacaoPerigosa, MEXE_NA_TRAVA } from "./aprovacoes";

/**
 * A trava dos comandos do Hermes (25/12). O próprio Hermes só pede licença numa parte pequena do que é
 * perigoso; o resto rodava calado. Agora um gancho dele (`src/hermes/trava_hermes.py`) pergunta aqui
 * antes de CADA comando: o comum passa na hora, o sério vira a pergunta de sempre ao dono.
 *
 * O canal é uma porta só deste PC, sorteada a cada partida, com uma chave nova num arquivo ao lado. A
 * chave não viaja: sela o pedido e a resposta, então outro programa que ocupe a porta não consegue
 * dizer "pode". Por aqui só se pergunta; quem responde é o dono, na conversa ou no cartão da tarefa.
 *
 * O que isto NÃO garante: a decisão é pelo texto do comando. Um programa que o agente grave num arquivo
 * e depois rode, ou um comando disfarçado, passa. É uma trava contra engano, não uma cela.
 */

/** O Hermes desiste do gancho em 290 s; antes disso a resposta tem que ser "não". */
const ESPERA_MS = 280_000;
const CORPO_MAX = 1_100_000;

/** Pergunta ao dono. `null` = não há conversa nem tarefa em andamento onde perguntar. */
export type Perguntar = (params: Record<string, unknown>) => Promise<boolean | null>;

/** O que o gancho mandou, do jeito que o Hermes escreve quando ele mesmo pede licença. `null` = não reconheço. Pura. */
export function comandoDoGancho(nome: unknown, dados: Record<string, unknown> | undefined): string | null {
  if (nome === "terminal" && typeof dados?.command === "string") return dados.command;
  if (nome === "execute_code" && typeof dados?.code === "string") return `execute_code <<'PY'\n${dados.code}\nPY`;
  // Conversa com um programa já aberto: só o texto digitado nele pode ser um comando.
  if (nome === "process_manage") return /^(?:write|submit)$/.test(String(dados?.action)) ? String(dados?.data ?? "") : "";
  if (gravaArquivo(nome)) {
    // O remendo de vários arquivos diz quais no próprio texto, com ou sem `path`.
    const arquivos: string[] = nome === "patch" && typeof dados?.patch === "string" ? dados.patch.match(ARQUIVO_DO_REMENDO) ?? [] : [];
    if (typeof dados?.path === "string") arquivos.unshift(dados.path);
    if (arquivos.length) return `${String(nome)} ${arquivos.join("\n")}`;
  }
  return null;
}

const ARQUIVO_DO_REMENDO = /^\*\*\*\s*(?:Update|Add|Delete|Move)\s+File:.+$/gm;
const REMENDO_APAGA = /\*\*\*\s*Delete\s+File:/;

const gravaArquivo = (nome: unknown) => nome === "write_file" || nome === "patch";

/** Comandos que o dono acabou de liberar no gancho: o pedido do próprio Hermes logo atrás não pergunta de novo. */
const liberados = new Map<string, number>();
const VALE_MS = 2 * 60_000;

export function jaLiberado(comando: unknown, agora = Date.now()): boolean {
  if (typeof comando !== "string") return false;
  const ate = liberados.get(comando.trim()) ?? 0;
  liberados.delete(comando.trim());
  return ate > agora;
}

export async function decidirNoGancho(nome: unknown, dados: Record<string, unknown> | undefined, perguntar: Perguntar, esperaMs = ESPERA_MS): Promise<{ passa: boolean; mensagem?: string }> {
  const comando = comandoDoGancho(nome, dados);
  if (comando === null) return { passa: false, mensagem: "O ELYSIUM não reconheceu este comando." };
  // Gravar arquivo é livre, menos em cima da trava (senão o agente se autorizava sozinho) ou para apagar outro.
  if (!(gravaArquivo(nome) ? MEXE_NA_TRAVA.test(comando) || REMENDO_APAGA.test(comando) : aprovacaoPerigosa({ command: comando }))) return { passa: true };
  let prazo: NodeJS.Timeout | undefined;
  const sim = await Promise.race([
    perguntar({ command: comando }).catch(() => false),
    new Promise<boolean>((ok) => { prazo = setTimeout(() => ok(false), esperaMs); }),
  ]);
  clearTimeout(prazo);
  if (sim) {
    for (const [c, ate] of liberados) if (ate < Date.now()) liberados.delete(c);
    liberados.set(comando.trim(), Date.now() + VALE_MS);
    return { passa: true };
  }
  return {
    passa: false,
    mensagem: sim === null
      ? "Este comando precisa do sim do dono, e só dá para perguntar durante um pedido feito pelo ELYSIUM."
      : "O dono não autorizou este comando: disse não ou não respondeu a tempo.",
  };
}

/** Abre a porta e grava onde ela está. Devolve quem fecha. */
export async function abrirTrava(arquivo: string, perguntar: Perguntar, esperaMs = ESPERA_MS): Promise<() => void> {
  const chave = crypto.randomBytes(32);
  const selo = (papel: string, corpo: string) => crypto.createHmac("sha256", chave).update(`${papel}\n${corpo}`).digest("hex");

  const atender = async (linha: string): Promise<string | null> => {
    const { selo: recebido, corpo } = JSON.parse(linha) as { selo: string; corpo: string };
    const certo = Buffer.from(selo("pedido", String(corpo))), veio = Buffer.from(String(recebido));
    if (certo.length !== veio.length || !crypto.timingSafeEqual(certo, veio)) return null;
    const p = JSON.parse(corpo) as { vez: string; tool_name: unknown; tool_input?: Record<string, unknown> };
    const resposta = JSON.stringify({ vez: p.vez, ...await decidirNoGancho(p.tool_name, p.tool_input, perguntar, esperaMs) });
    return `${JSON.stringify({ selo: selo("resposta", resposta), corpo: resposta })}\n`;
  };

  const servidor = net.createServer((s) => {
    let partes = "";
    s.setEncoding("utf8");
    s.setTimeout(10_000, () => s.destroy());
    s.on("error", () => { /* o Hermes desistiu */ });
    s.on("data", (d: string) => {
      partes += d;
      if (partes.length > CORPO_MAX * 2) { s.destroy(); return; }
      if (!d.includes("\n")) return;
      s.setTimeout(0);
      s.removeAllListeners("data");
      s.resume();
      atender(partes).then((r) => { if (r) s.end(r); else s.destroy(); }, () => s.destroy());
    });
  });
  servidor.maxConnections = 20;
  servidor.unref();
  await new Promise<void>((ok, erro) => { servidor.once("error", erro); servidor.listen(0, "127.0.0.1", ok); });
  fs.writeFileSync(arquivo, JSON.stringify({ porta: (servidor.address() as net.AddressInfo).port, chave: chave.toString("hex") }), { mode: 0o600 });
  return () => { servidor.close(); try { fs.rmSync(arquivo, { force: true }); } catch { /* na próxima partida é trocado */ } };
}
