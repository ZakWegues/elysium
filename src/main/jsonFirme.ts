import * as fs from "node:fs";
import * as path from "node:path";

/**
 * 26/12: arquivo de dados estragado (cortado no meio, vazio, com zeros depois de uma queda de luz).
 *
 * O `electron-store` lança erro ao abrir um JSON torto, e isso acontece na carga dos módulos: o app não
 * abria, sem dizer nada. Aqui, antes do primeiro `new Store()`, cada `.json` da pasta de dados é
 * conferido. O estragado vai inteiro para `estragados/`, e no lugar dele entra a última cópia boa mais o
 * que ainda dava para ler do arquivo; sem nenhum dos dois, o app começa aquele dado do zero e avisa.
 *
 * As cópias boas moram em `copias-boas/`, refeitas a cada abertura. Roda no app e no despertador, sem Electron.
 */

const COPIAS = "copias-boas";
const ESTRAGADOS = "estragados";
const AVISO = path.join(ESTRAGADOS, "avisar.txt");

type Dados = Record<string, unknown>;

function lerObjeto(texto: string): Dados | null {
  try {
    const x: unknown = JSON.parse(texto);
    return x && typeof x === "object" && !Array.isArray(x) ? (x as Dados) : null;
  } catch { return null; }
}

/** As chaves de cima que ficaram inteiras antes do corte (o electron-store grava cada uma numa linha com um tab). */
function trechoInteiro(texto: string): Dados | null {
  const t = texto.split("\0")[0], fim = t.lastIndexOf(',\n\t"');
  return fim > 0 && !t.includes("\uFFFD") ? lerObjeto(`${t.slice(0, fim)}\n}`) : null;
}

/** Troca de uma vez: quem lê ao mesmo tempo vê o velho ou o novo, nunca um arquivo pela metade nem ausente. */
function trocar(destino: string, conteudo: string | Buffer): void {
  const novo = `${destino}.${process.pid}.novo`;
  try { fs.writeFileSync(novo, conteudo, { mode: 0o600, flush: true }); fs.renameSync(novo, destino); }
  catch (e) { fs.rmSync(novo, { force: true }); throw e; }
}

/** Guarda a versão de agora como cópia boa. Chamada também ao tirar um celular: a cópia velha o traria de volta. */
export function renovarCopia(pasta: string, nome: string): void {
  const de = path.join(pasta, nome), para = path.join(pasta, COPIAS, nome);
  const { mtime } = fs.statSync(de), bruto = fs.readFileSync(de);
  if (!lerObjeto(bruto.toString("utf8"))) return;
  fs.mkdirSync(path.dirname(para), { recursive: true });
  trocar(para, bruto);
  fs.utimesSync(para, mtime, mtime);
}

function copiaEmDia(pasta: string, nome: string): boolean {
  try { return Math.abs(fs.statSync(path.join(pasta, COPIAS, nome)).mtimeMs - fs.statSync(path.join(pasta, nome)).mtimeMs) < 2; }
  catch { return false; }
}

function conferir(pasta: string, nome: string): void {
  const arquivo = path.join(pasta, nome);
  const bruto = fs.readFileSync(arquivo);
  // BOM: é o que o `Set-Content -Encoding utf8` do PowerShell 5.1 grava, e o electron-store não aceita.
  const texto = bruto.toString("utf8").replace(/^\uFEFF/, "");
  if (lerObjeto(texto)) {
    if (bruto[0] === 0xef) { trocar(arquivo, texto); console.warn(`[dados] "${nome}" estava com BOM; regravado sem ele.`); }
    if (!copiaEmDia(pasta, nome)) renovarCopia(pasta, nome);
    return;
  }

  fs.mkdirSync(path.join(pasta, ESTRAGADOS), { recursive: true });
  const guardado = `${path.basename(nome, ".json")}-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}.json`;
  fs.writeFileSync(path.join(pasta, ESTRAGADOS, guardado), bruto, { mode: 0o600, flush: true });
  let copia: Dados | null = null;
  try { copia = lerObjeto(fs.readFileSync(path.join(pasta, COPIAS, nome), "utf8")); } catch { /* ainda não havia cópia */ }
  const trecho = trechoInteiro(texto);
  // O despertador e o app sobem juntos no login: se o outro já consertou, o dele fica.
  if (!fs.readFileSync(arquivo).equals(bruto)) return;
  trocar(arquivo, JSON.stringify({ ...copia, ...trecho }, null, "\t"));
  const como = copia ? "copia" : trecho ? "parte" : "zero";
  fs.appendFileSync(path.join(pasta, AVISO), `${nome}|${como}\n`);
  console.error(`[dados] "${nome}" estava estragado (${bruto.length} bytes); guardado em ${ESTRAGADOS}/${guardado}, recomeço: ${como}.`);
}

/** Confere todos os `.json` da pasta de dados. Um que não deu para mexer não impede os outros. */
export function conferirDados(pasta: string): void {
  if (!fs.existsSync(pasta)) return;
  for (const e of fs.readdirSync(pasta, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith(".json")) continue;
    try { conferir(pasta, e.name); } catch (erro) { console.error(`[dados] não consegui conferir "${e.name}":`, erro); }
  }
}

const NOMES: Record<string, string> = {
  "elysium-config": "ajustes e chaves", "aparelhos-tokens": "celulares pareados", "chat-sessions": "conversas", memory: "memória",
  reminders: "lembretes", tarefas: "tarefas", habitos: "hábitos", listas: "listas", corpo: "treinos e corpo", mailbox: "Caixa",
  estudo: "estudo", cartoes: "cartões de revisão", planos: "planos", rotinas: "rotinas", presets: "atalhos de comando",
  episodios: "conversas lembradas", modos: "modos", spotify: "login do Spotify", agenda: "login da Agenda", ponte: "acesso de fora de casa",
  "elysium-tls": "conexão segura com o celular", gostos: "gostos de música", vigias: "vigias", jogos: "jogos",
};

/** O que dizer para a pessoa sobre o que foi consertado na abertura. Pura. */
export function textoDosEstragados(linhas: string): { titulo: string; corpo: string } | null {
  const por: Record<string, Set<string>> = { copia: new Set(), parte: new Set(), zero: new Set() };
  for (const l of linhas.split("\n")) {
    const [nome, como] = l.trim().split("|");
    if (nome && por[como]) por[como].add(NOMES[nome.replace(/\.json$/, "")] ?? "outros dados do app");
  }
  const lista = (s: Set<string>) => [...s].join(", ");
  const frases = [
    por.zero.size && `Sem cópia, começou do zero: ${lista(por.zero)}.`,
    por.parte.size && `Recuperei só uma parte: ${lista(por.parte)}.`,
    por.copia.size && `Voltou da última cópia boa: ${lista(por.copia)}.`,
  ].filter(Boolean);
  if (!frases.length) return null;
  return { titulo: "Achei dados estragados", corpo: `${frases.join(" ")} O arquivo antigo está guardado.` };
}

/** Lê e apaga o recado deixado pelo conserto (deste processo ou do despertador). */
export function avisoDosEstragados(pasta: string): { titulo: string; corpo: string } | null {
  const arquivo = path.join(pasta, AVISO);
  try {
    const linhas = fs.readFileSync(arquivo, "utf8");
    fs.rmSync(arquivo, { force: true });
    return textoDosEstragados(linhas);
  } catch { return null; }
}
